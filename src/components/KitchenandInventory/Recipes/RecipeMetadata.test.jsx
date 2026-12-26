import { render, screen, fireEvent } from '@testing-library/react';
import axios from 'axios';
import RecipeCard from './RecipeCard';
import ViewRecipe from './ViewRecipe';
import RecipesLandingPage from './RecipesLandingPage';
import { mockRecipes } from './mockRecipes';

vi.mock('axios');

const baseRecipe = {
  id: 'recipe-1',
  name: 'Test recipe',
  type: 'Soup',
  description: 'Recipe description',
  servings: 4,
  difficulty: 'Easy',
  tags: [],
  ingredients: [],
  instructions: [],
};

const invalidValues = [
  undefined,
  null,
  '',
  '45',
  'invalid',
  NaN,
  Infinity,
  -Infinity,
  -1,
  false,
  {},
  [],
];

beforeEach(() => {
  vi.clearAllMocks();
});

describe.each([
  ['card', RecipeCard],
  ['detail', ViewRecipe],
])('%s metadata', (name, Component) => {
  it.each([0, 35, 45])('renders cook time %s', timeToCook => {
    render(
      <Component
        recipe={{ ...baseRecipe, timeToCook }}
        onViewDetails={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText(new RegExp(`${timeToCook} min$`))).toBeInTheDocument();
    if (name === 'detail') expect(screen.getByText('Cook Time')).toBeInTheDocument();
    expect(screen.queryByText('Prep Time')).not.toBeInTheDocument();
  });

  it.each([0, 50, 100])('renders onsite percentage %s', onsitePercentage => {
    render(
      <Component
        recipe={{ ...baseRecipe, onsitePercentage }}
        onViewDetails={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText(new RegExp(`${onsitePercentage}% Onsite$`))).toBeInTheDocument();
  });

  it.each(invalidValues)('handles invalid or missing metadata %j', value => {
    // Malformed API values intentionally exercise the runtime guards despite PropTypes warnings.
    const warning = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      render(
        <Component
          recipe={{ ...baseRecipe, timeToCook: value, onsitePercentage: value }}
          onViewDetails={vi.fn()}
          onClose={vi.fn()}
        />,
      );
      expect(screen.getByText(/Time unavailable$/)).toBeInTheDocument();
      expect(screen.getByText(/Onsite data unavailable$/)).toBeInTheDocument();
    } finally {
      warning.mockRestore();
    }
  });

  it('rejects percentages over 100', () => {
    render(
      <Component
        recipe={{ ...baseRecipe, onsitePercentage: 101 }}
        onViewDetails={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText(/Onsite data unavailable$/)).toBeInTheDocument();
  });
});

it('shows live-contract times, preserves filtering, and opens and closes matching details', async () => {
  axios.get.mockResolvedValue({
    data: [45, 45, 35].map((timeToCook, index) => ({
      ...baseRecipe,
      id: `recipe-${index}`,
      name: `Recipe ${index}`,
      timeToCook,
    })),
  });
  render(<RecipesLandingPage />);
  expect(await screen.findAllByText(/45 min$/)).toHaveLength(2);
  expect(screen.getByText(/35 min$/)).toBeInTheDocument();
  expect(screen.getAllByText(/Onsite data unavailable$/)).toHaveLength(3);
  fireEvent.change(screen.getByPlaceholderText('Search recipes by name, type, or tags...'), {
    target: { value: 'Recipe 2' },
  });
  expect(screen.queryByText(/45 min$/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View Recipe' }));
  expect(screen.getAllByText(/35 min$/)).toHaveLength(2);
  expect(screen.getAllByText(/Onsite data unavailable$/)).toHaveLength(2);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(screen.queryByText('Cook Time')).not.toBeInTheDocument();
});

it.each(['empty', 'error'])(
  'keeps mock fallback metadata compatible after an API %s',
  async mode => {
    if (mode === 'empty') axios.get.mockResolvedValue({ data: [] });
    else axios.get.mockRejectedValue(new Error('Unavailable'));
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      render(<RecipesLandingPage />);
      await screen.findByText(mockRecipes[0].name);
      mockRecipes.forEach(recipe => {
        expect(screen.getByText(new RegExp(`${recipe.timeToCook} min$`))).toBeInTheDocument();
        expect(
          screen.getByText(new RegExp(`${recipe.onsitePercentage}% Onsite$`)),
        ).toBeInTheDocument();
      });
      fireEvent.click(screen.getAllByRole('button', { name: 'View Recipe' })[0]);
      expect(screen.getAllByText(new RegExp(`${mockRecipes[0].timeToCook} min$`))).toHaveLength(2);
      expect(
        screen.getAllByText(new RegExp(`${mockRecipes[0].onsitePercentage}% Onsite$`)),
      ).toHaveLength(2);
    } finally {
      warning.mockRestore();
    }
  },
);
