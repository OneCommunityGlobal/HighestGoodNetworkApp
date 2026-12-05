import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Provider } from 'react-redux';
import createMockStore from 'redux-mock-store';
import axios from 'axios';
import ExpenditureLineGraph, { getProjectLabel } from '../ExpenditureLineGraph';

vi.mock('axios');
vi.mock('chart.js/auto', () => ({
  default: vi.fn().mockImplementation(() => ({ destroy: vi.fn(), update: vi.fn() })),
}));

const mockStore = createMockStore([]);

const NAMED_ID = '5a849085592ca46b43db272a';
const UNKNOWN_A = '5a849085592ca46b43db9999';
const UNKNOWN_B = '6628f8b2c25e4a69f3d3f001';

describe('getProjectLabel', () => {
  it('uses the resolved project name when there is one', () => {
    expect(getProjectLabel(NAMED_ID, { [NAMED_ID]: 'Duplicable City Center' })).toBe(
      'Duplicable City Center',
    );
  });

  it('falls back to a label with the last 4 characters of the id', () => {
    expect(getProjectLabel(UNKNOWN_A, {})).toBe('Unknown project (…9999)');
    expect(getProjectLabel(UNKNOWN_B)).toBe('Unknown project (…f001)');
  });
});

describe('ExpenditureLineGraph project filter', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockImplementation(url => {
      if (url.includes('with-expenditure')) {
        return Promise.resolve({
          data: {
            success: true,
            data: [NAMED_ID, UNKNOWN_A, UNKNOWN_B],
            projectNames: { [NAMED_ID]: 'Duplicable City Center' },
          },
        });
      }
      return Promise.resolve({ data: { success: true, data: [] } });
    });
  });

  it('lists named projects by name and unnamed ones distinguishably', async () => {
    render(
      <Provider store={mockStore({ theme: { darkMode: false } })}>
        <ExpenditureLineGraph />
      </Provider>,
    );

    expect(
      await screen.findByRole('option', { name: 'Duplicable City Center' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Unknown project (…9999)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Unknown project (…f001)' })).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/projects/with-expenditure'), {
      params: { includeNames: true },
    });
  });
});
