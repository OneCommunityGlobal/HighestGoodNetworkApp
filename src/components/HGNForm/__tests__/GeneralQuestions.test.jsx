import { render, screen, fireEvent, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import { createStore, combineReducers } from 'redux';
import axios from 'axios';
import hgnForm from '~/reducers/hgnFormReducers';
import GeneralQuestions from '../questionpages/GeneralQuestions';

vi.mock('axios');

vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const questions = Array.from({ length: 11 }, (_, index) => ({
  _id: `q${index + 1}`,
  page: 2,
  qno: index + 1,
  text:
    index === 10
      ? 'Confirm your availability in PACIFIC TIMEZONE (PT)'
      : `General question ${index + 1}`,
}));

const setup = () => {
  const store = createStore(
    combineReducers({
      hgnForm,
      theme: (state = { darkMode: false }) => state,
    }),
    {
      hgnForm: {
        ...hgnForm(undefined, { type: '@@INIT' }),
        preferences: [],
        availability: {
          Monday: {},
          Tuesday: {},
          Wednesday: {},
        },
      },
    },
  );

  const history = createMemoryHistory({
    initialEntries: ['/hgnform/page2'],
  });

  render(
    <Provider store={store}>
      <Router history={history}>
        <GeneralQuestions />
      </Router>
    </Provider>,
  );
};

describe('GeneralQuestions availability', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: questions });
  });

  it('displays the updated instruction and all availability options', async () => {
    setup();

    expect(await screen.findByText('Choose ALL that apply.')).toBeInTheDocument();

    for (const day of ['Monday', 'Tuesday', 'Wednesday']) {
      const group = screen.getByRole('group', { name: day });
      expect(within(group).getAllByRole('checkbox')).toHaveLength(16);
    }
  });

  it('supports multiple availability selections', async () => {
    setup();

    await screen.findByText('Choose ALL that apply.');

    const first = screen.getByRole('checkbox', { name: /Monday 5AM-\s*6AM/ });
    const second = screen.getByRole('checkbox', { name: /Monday 6AM-\s*7AM/ });

    fireEvent.click(first);
    fireEvent.click(second);

    expect(first).toBeChecked();
    expect(second).toBeChecked();
  });

  it('clears other time slots when N/A is selected', async () => {
    setup();

    await screen.findByText('Choose ALL that apply.');

    const slot = screen.getByRole('checkbox', { name: /Monday 5AM-\s*6AM/ });
    const unavailable = screen.getByRole('checkbox', { name: /Monday N\/A/ });

    fireEvent.click(slot);
    fireEvent.click(unavailable);

    expect(slot).not.toBeChecked();
    expect(unavailable).toBeChecked();
  });
});
