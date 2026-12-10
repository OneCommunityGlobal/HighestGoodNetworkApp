import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { useClassReport } from '../useClassReport';
import { fetchClassReport } from '../reportsApi';

vi.mock('../reportsApi', () => ({ fetchClassReport: vi.fn() }));

// Renders the hook's state so the test can read it
// eslint-disable-next-line react/prop-types
const Probe = ({ classId }) => (
  <pre data-testid="state">{JSON.stringify(useClassReport(classId))}</pre>
);
const readState = () => JSON.parse(screen.getByTestId('state').textContent);

describe('useClassReport', () => {
  it('loads the report for a class', async () => {
    fetchClassReport.mockResolvedValue({ class: { name: 'Math' } });
    render(<Probe classId="c1" />);
    await waitFor(() => expect(readState().loading).toBe(false));
    expect(readState()).toEqual({ loading: false, data: { class: { name: 'Math' } }, error: null });
  });

  it('reports an error', async () => {
    fetchClassReport.mockRejectedValue(new Error('down'));
    render(<Probe classId="c1" />);
    await waitFor(() => expect(readState().error).toBe('Failed to load the class report.'));
  });

  it('does nothing without a class', () => {
    render(<Probe classId={null} />);
    expect(readState()).toEqual({ loading: false, data: null, error: null });
  });
});
