import { cloneElement } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import ExpenditureChart from '../ExpenditureChart';

vi.mock('axios');

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));

// jsdom has no layout: give the real chart a fixed size so its legend renders.
vi.mock('recharts', async importOriginal => {
  const actual = await importOriginal();
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => cloneElement(children, { width: 400, height: 300 }),
  };
});

const PROJECT_ID = '507f1f77bcf86cd799439011';

describe('ExpenditureChart currency', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({
      data: {
        actual: [
          { category: 'Labor', amount: 2500 },
          { category: 'Equipment', amount: 1200.4 },
          { category: 'Materials', amount: 127636 },
        ],
        planned: [{ category: 'Materials', amount: 100000 }],
      },
    });
  });

  it('shows each actual category with its amount in US dollars', async () => {
    render(<ExpenditureChart projectId={PROJECT_ID} pieType="actual" />);

    expect(await screen.findByText('Materials: $127,636')).toBeInTheDocument();
    expect(screen.getByText('Labor: $2,500')).toBeInTheDocument();
    expect(screen.getByText('Equipment: $1,200')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(
      expect.stringContaining(`/bm/expenditure/${PROJECT_ID}/pie`),
    );
  });

  it('shows planned categories in US dollars, with $0 for missing ones', async () => {
    render(<ExpenditureChart projectId={PROJECT_ID} pieType="planned" />);

    expect(await screen.findByText('Materials: $100,000')).toBeInTheDocument();
    expect(screen.getByText('Labor: $0')).toBeInTheDocument();
  });
});
