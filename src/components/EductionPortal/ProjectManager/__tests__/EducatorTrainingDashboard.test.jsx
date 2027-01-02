import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import axios from 'axios';
import { ENDPOINTS } from '../../../../utils/URL';
import EducatorTrainingDashboard from '../EducatorTrainingDashboard';

vi.mock('axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

const certification = { _id: 'cert', name: 'First Aid', description: 'Basics' };
const assignment = {
  _id: 'assignment',
  educatorId: { _id: 'educator', email: 'teacher@example.org' },
  certificationId: certification,
  status: 'in-progress',
  expiryDate: '2027-05-01',
};

beforeEach(async () => {
  localStorage.setItem('token', 'test-token');
  axios.get
    .mockResolvedValueOnce({ data: [assignment] })
    .mockResolvedValueOnce({ data: [certification] })
    .mockResolvedValueOnce({ data: [{ ...assignment, status: 'active' }] });
  axios.post.mockResolvedValue({ data: {} });
  render(<EducatorTrainingDashboard />);
  fireEvent.click(await screen.findByText('Manage'));
  await screen.findByRole('option', { name: 'First Aid' });
  fireEvent.click(screen.getByText('Edit'));
});

afterEach(() => {
  localStorage.removeItem('token');
  vi.resetAllMocks();
});

it('updates the selected assignment and refreshes the dashboard', async () => {
  fireEvent.change(screen.getByLabelText('Status'), { target: { value: 'active' } });
  fireEvent.change(screen.getByLabelText('Expiry Date'), { target: { value: '' } });
  fireEvent.click(screen.getByText('Update'));
  expect(axios.post).toHaveBeenCalledWith(
    ENDPOINTS.PM_ASSIGN_CERTIFICATIONS('educator'),
    { assignmentId: 'assignment', certificationId: 'cert', status: 'active', expiryDate: null },
    expect.any(Object),
  );
  await screen.findByText('active');
});

it('drops the assignment ID when switching from Edit to Add', async () => {
  fireEvent.click(screen.getByText('+ Add Certification'));
  fireEvent.change(screen.getByLabelText('New Certification Name'), { target: { value: 'CPR' } });
  fireEvent.click(screen.getByText('Add'));
  await waitFor(() => expect(axios.post).toHaveBeenCalled());
  expect(axios.post.mock.calls[0][1]).toEqual({ certificationName: 'CPR', status: 'in-progress' });
});
