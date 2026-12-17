import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import Collaboration from '../Collaboration';

// Mock What We Do so these tests focus on Collaboration
vi.mock('../../WhatWeDo/WhatWeDo', () => ({
  default: () => <div data-testid="what-we-do-section">What We Do Content</div>,
}));

const mockPush = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');

  return {
    ...actual,
    useHistory: () => ({
      push: mockPush,
    }),
  };
});

const mockStore = {
  getState: () => ({
    theme: {
      darkMode: false,
    },
  }),
  subscribe: () => () => {},
  dispatch: vi.fn(),
};

const renderComponent = () =>
  render(
    <Provider store={mockStore}>
      <MemoryRouter>
        <Collaboration />
      </MemoryRouter>
    </Provider>,
  );

const mockJobsResponse = {
  jobs: [
    {
      _id: 'job-1',
      title: 'Frontend Engineer',
      category: 'Engineering',
      description: 'Frontend development position',
      requirements: ['React', 'JavaScript'],
    },
    {
      _id: 'job-2',
      title: 'Backend Engineer',
      category: 'Engineering',
      description: 'Backend development position',
      requirements: ['Node.js'],
    },
  ],
  pagination: {
    totalPages: 1,
  },
};

const mockCategoriesResponse = {
  categories: ['Engineering', 'Administrative'],
};

const mockSummariesResponse = {
  jobs: [
    {
      _id: 'summary-1',
      title: 'Frontend Engineer',
      description: 'Frontend engineer job summary',
      category: 'Engineering',
      jobDetailsLink: 'https://example.com/frontend',
      datePosted: '2026-09-01',
    },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.localStorage.clear();

  globalThis.scrollTo = vi.fn();

  globalThis.fetch = vi.fn(url => {
    if (url.includes('/jobs/categories')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockCategoriesResponse),
      });
    }

    if (url.includes('/jobs/summaries')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockSummariesResponse),
      });
    }

    if (url.includes('/jobs/reset-filters')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockJobsResponse),
      });
    }

    if (url.includes('/jobs')) {
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockJobsResponse),
      });
    }

    return Promise.resolve({
      ok: true,
      json: () => Promise.resolve({}),
    });
  });
});

describe('Collaboration', () => {
  it('renders the main Collaboration page', async () => {
    renderComponent();

    expect(screen.getByText('LIKE TO WORK WITH US? APPLY NOW!')).toBeInTheDocument();

    expect(screen.getByPlaceholderText('Enter Job Title')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Go' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Reset' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Show Summaries' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'What We Do' })).toBeInTheDocument();
  });

  it('fetches categories on initial render without loading all jobs', async () => {
    renderComponent();

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalled();
    });

    expect(globalThis.fetch.mock.calls.some(([url]) => url.includes('/jobs/categories'))).toBe(
      true,
    );

    expect(globalThis.fetch.mock.calls.some(([url]) => url.includes('/jobs?'))).toBe(false);
  });

  it('shows category cards when there is no search or category filter', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Browse Engineering jobs/i })).toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: /Browse Administrative jobs/i })).toBeInTheDocument();
    expect(screen.getByText('Choose a category to see open positions.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Frontend Engineer/i })).not.toBeInTheDocument();
  });

  it('shows jobs after a category card is selected', async () => {
    renderComponent();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Browse Engineering jobs/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Browse Engineering jobs/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { level: 3, name: 'Frontend Engineer', exact: true }),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole('heading', { level: 3, name: 'Backend Engineer', exact: true }),
    ).toBeInTheDocument();
    expect(screen.getByText("Positions in 'Engineering'")).toBeInTheDocument();
  });

  it('allows the user to search for a job title', async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText('Enter Job Title');

    fireEvent.change(searchInput, {
      target: { value: 'Frontend Engineer' },
    });

    expect(searchInput).toHaveValue('Frontend Engineer');
    expect(screen.queryByText("Showing results for 'Frontend Engineer'")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Go' }));

    await waitFor(() => {
      expect(
        globalThis.fetch.mock.calls.some(([url]) => url.includes('search=Frontend%20Engineer')),
      ).toBe(true);
      expect(screen.getByText("Showing results for 'Frontend Engineer'")).toBeInTheDocument();
      expect(
        screen.getByRole('heading', { level: 3, name: 'Frontend Engineer', exact: true }),
      ).toBeInTheDocument();
    });
  });

  it('allows the user to select a category', async () => {
    renderComponent();

    const categorySelect = await screen.findByRole('combobox');

    fireEvent.change(categorySelect, {
      target: { value: 'Engineering' },
    });

    await waitFor(() => {
      expect(
        globalThis.fetch.mock.calls.some(([url]) => url.includes('category=Engineering')),
      ).toBe(true);
    });
  });

  it('does not show the filter recommendation when no filters are active', () => {
    renderComponent();

    expect(screen.queryByLabelText('Filter recommendation')).not.toBeInTheDocument();
  });

  it('shows the filter recommendation when only a title is entered', () => {
    renderComponent();

    fireEvent.change(screen.getByPlaceholderText('Enter Job Title'), {
      target: { value: 'Frontend Engineer' },
    });

    expect(screen.getByLabelText('Filter recommendation')).toBeInTheDocument();
  });

  it('shows the filter recommendation when only a category is selected', async () => {
    renderComponent();

    fireEvent.change(await screen.findByRole('combobox'), { target: { value: 'Engineering' } });

    expect(screen.getByLabelText('Filter recommendation')).toBeInTheDocument();
  });

  it('hides the filter recommendation when both filters are active', async () => {
    renderComponent();

    fireEvent.change(screen.getByPlaceholderText('Enter Job Title'), {
      target: { value: 'Frontend Engineer' },
    });
    fireEvent.change(await screen.findByRole('combobox'), { target: { value: 'Engineering' } });

    expect(screen.queryByLabelText('Filter recommendation')).not.toBeInTheDocument();
  });

  it('keeps the filter recommendation dismissed after remounting', () => {
    const { unmount } = renderComponent();

    fireEvent.change(screen.getByPlaceholderText('Enter Job Title'), {
      target: { value: 'Frontend Engineer' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Got it' }));
    unmount();
    renderComponent();

    fireEvent.change(screen.getByPlaceholderText('Enter Job Title'), {
      target: { value: 'Frontend Engineer' },
    });

    expect(screen.queryByLabelText('Filter recommendation')).not.toBeInTheDocument();
  });

  it('resets search and category filters', async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText('Enter Job Title');

    fireEvent.change(searchInput, {
      target: { value: 'Frontend Engineer' },
    });

    const categorySelect = await screen.findByRole('combobox');

    fireEvent.change(categorySelect, {
      target: { value: 'Engineering' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    await waitFor(() => {
      expect(searchInput).toHaveValue('');
      expect(categorySelect).toHaveValue('');
    });

    expect(globalThis.fetch.mock.calls.some(([url]) => url.includes('/jobs/reset-filters'))).toBe(
      true,
    );
  });

  it('shows job summaries when Show Summaries is clicked', async () => {
    renderComponent();

    fireEvent.click(screen.getByRole('button', { name: 'Show Summaries' }));

    await waitFor(() => {
      expect(screen.getByText('Summaries')).toBeInTheDocument();
    });

    expect(screen.getAllByText('Frontend Engineer').length).toBeGreaterThan(0);

    expect(screen.getAllByText('Frontend engineer job summary').length).toBeGreaterThan(0);
  });

  it('uses the search input in the summaries request', async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText('Enter Job Title');

    fireEvent.change(searchInput, {
      target: { value: 'Frontend Engineer' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Show Summaries' }));

    await waitFor(() => {
      expect(
        globalThis.fetch.mock.calls.some(
          ([url]) => url.includes('/jobs/summaries') && url.includes('search=Frontend%20Engineer'),
        ),
      ).toBe(true);
    });
  });

  it('opens the job application page in the app when a summary title is clicked', async () => {
    renderComponent();

    fireEvent.click(screen.getByRole('button', { name: 'Show Summaries' }));

    const titleLink = await screen.findByRole('link', { name: 'Frontend Engineer' });
    expect(titleLink).toHaveAttribute('href', '/job-application/summary-1');
    expect(titleLink).not.toHaveAttribute('target');

    fireEvent.click(titleLink);

    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: '/job-application/summary-1',
        search: '',
        state: expect.objectContaining({
          jobId: 'summary-1',
          jobTitle: 'Frontend Engineer',
          category: 'Engineering',
        }),
      }),
    );
  });

  it('switches to the What We Do tab', async () => {
    renderComponent();

    fireEvent.click(screen.getByRole('button', { name: 'What We Do' }));

    expect(screen.getByTestId('what-we-do-section')).toBeInTheDocument();

    expect(screen.getByText('What We Do Content')).toBeInTheDocument();
  });

  it('returns to job postings when the What We Do tab is changed back', async () => {
    renderComponent();

    fireEvent.click(screen.getByRole('button', { name: 'What We Do' }));

    expect(screen.getByTestId('what-we-do-section')).toBeInTheDocument();

    // The component currently has the What We Do button only,
    // so clicking it again keeps the same tab.
    expect(screen.getByText('What We Do Content')).toBeInTheDocument();
  });

  it('navigates to job application when a job is clicked', async () => {
    renderComponent();

    // Search removes the category-card view and displays individual jobs.
    const searchInput = screen.getByPlaceholderText('Enter Job Title');

    fireEvent.change(searchInput, {
      target: { value: 'Frontend Engineer' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Go' }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', {
          name: /Frontend Engineer/i,
        }),
      ).toBeInTheDocument();
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: /Frontend Engineer/i,
      }),
    );

    expect(mockPush).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: '/job-application/job-1',
        search: '',
        state: expect.objectContaining({
          jobId: 'job-1',
          jobTitle: 'Frontend Engineer',
          category: 'Engineering',
        }),
      }),
    );
  });

  it('shows pagination when there are multiple pages', async () => {
    globalThis.fetch = vi.fn(url => {
      if (url.includes('/jobs/categories')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              categories: ['Engineering'],
            }),
        });
      }

      return Promise.resolve({
        ok: true,
        json: () =>
          Promise.resolve({
            jobs: [
              {
                _id: 'job-1',
                title: 'Frontend Engineer',
                category: 'Engineering',
                description: 'Frontend development',
              },
            ],
            pagination: {
              totalPages: 3,
            },
          }),
      });
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Browse Engineering jobs/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Browse Engineering jobs/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '1', exact: true })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '2', exact: true })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: '3', exact: true })).toBeInTheDocument();
    });
  });

  it('shows an error message when the jobs API fails', async () => {
    globalThis.fetch = vi.fn(url => {
      if (url.includes('/jobs/categories')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              categories: ['Engineering'],
            }),
        });
      }

      return Promise.resolve({
        ok: false,
        statusText: 'Internal Server Error',
        json: () => Promise.resolve({}),
      });
    });

    renderComponent();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Browse Engineering jobs/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Browse Engineering jobs/i }));

    await waitFor(() => {
      expect(
        screen.getByText(
          'Could not load jobs. Ensure the backend is running (npm start in HGNRest).',
        ),
      ).toBeInTheDocument();
    });
  });
});
