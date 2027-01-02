import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import axios from 'axios';
import ReportDownloadButton from '../ReportDownloadButton';

vi.mock('axios');
vi.mock('react-toastify', () => ({ toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() } }));
vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({
      theme: { darkMode: false },
      auth: { user: { userid: 'me' } },
      userProfile: { firstName: 'Test', lastName: 'Educator' },
    }),
}));

beforeEach(() => {
  axios.get.mockReset();
  axios.get.mockResolvedValue({ data: new Blob(['x']), headers: {} });
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:x');
  globalThis.URL.revokeObjectURL = vi.fn();
});

const clickDownload = () => fireEvent.click(screen.getByRole('button', { name: /download/i }));

describe('ReportDownloadButton', () => {
  it('exports the selected student', async () => {
    render(<ReportDownloadButton reportType="student" studentId="s42" />);
    clickDownload();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(axios.get.mock.calls[0][0]).toContain('studentId=s42');
  });

  it("falls back to the logged-in user's own report", async () => {
    render(<ReportDownloadButton reportType="student" />);
    clickDownload();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(axios.get.mock.calls[0][0]).toContain('studentId=me');
  });

  it('exports the selected class', async () => {
    render(<ReportDownloadButton reportType="class" classId="c7" />);
    clickDownload();
    await waitFor(() => expect(axios.get).toHaveBeenCalled());
    expect(axios.get.mock.calls[0][0]).toContain('classId=c7');
  });
});
