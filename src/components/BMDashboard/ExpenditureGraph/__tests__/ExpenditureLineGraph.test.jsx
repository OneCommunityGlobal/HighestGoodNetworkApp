import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

  it.each(['From:', 'To:'])('requires both dates when only %s is set', async label => {
    render(
      <Provider store={mockStore({ theme: { darkMode: false } })}>
        <ExpenditureLineGraph />
      </Provider>,
    );
    await screen.findByRole('option', { name: 'Duplicable City Center' });
    axios.get.mockClear();

    fireEvent.change(screen.getByLabelText(label), { target: { value: '03/01/2024' } });
    expect(screen.getByRole('alert')).toHaveTextContent('Please select both start and end dates.');
    expect(axios.get).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(label), { target: { value: '' } });
    await screen.findByText(/No data available/);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledTimes(1);
  });

  it('ignores an empty response that arrives after a newer From date has loaded', async () => {
    render(
      <Provider store={mockStore({ theme: { darkMode: false } })}>
        <ExpenditureLineGraph />
      </Provider>,
    );
    await screen.findByRole('option', { name: 'Duplicable City Center' });

    let resolveEarlier;
    const earlier = new Promise(resolve => {
      resolveEarlier = resolve;
    });
    axios.get.mockReturnValueOnce(earlier).mockResolvedValueOnce({
      data: { actual: [{ month: 'Mar 2024', plumbing: 100 }] },
    });

    fireEvent.change(screen.getByLabelText(/To:/i), { target: { value: '04/30/2024' } });
    const from = screen.getByLabelText(/From/i);
    fireEvent.change(from, { target: { value: '03/01/2023' } });
    expect(screen.getByText(/Loading data/)).toBeInTheDocument();
    fireEvent.change(from, { target: { value: '03/01/2024' } });
    await waitFor(() => expect(screen.queryByText(/Loading data/)).not.toBeInTheDocument());

    await act(async () => {
      resolveEarlier({ data: { actual: [] } });
    });
    expect(screen.queryByText(/No data available/)).not.toBeInTheDocument();
  });
});
