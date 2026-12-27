import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { vi } from 'vitest';
import EducatorTrainingDashboard from '../EducatorTrainingDashboard';

vi.mock('axios');
vi.mock('react-redux', () => ({ useSelector: () => false }));

const records = [
  {
    _id: 'assignment1',
    educatorId: { _id: 'educator1', firstName: 'Test', email: 'edu@example.com' },
    certificationId: { _id: 'cert1', name: 'First Aid' },
    status: 'active',
  },
];

const click = name => fireEvent.click(screen.getByRole('button', { name }));

describe('EducatorTrainingDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('token', 'token');
    axios.get.mockResolvedValue({ data: records });
    axios.post.mockResolvedValue({});
  });

  afterEach(() => localStorage.clear());

  it('opens and closes the certification modal for an educator', async () => {
    render(<EducatorTrainingDashboard />);
    fireEvent.click(await screen.findByRole('button', { name: 'Manage' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    click('Cancel');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('reloads the table after a certification is saved', async () => {
    render(<EducatorTrainingDashboard />);
    fireEvent.click(await screen.findByRole('button', { name: 'Manage' }));
    click('Edit');
    click('Update');

    const listCalls = () =>
      axios.get.mock.calls.filter(([url]) => url.endsWith('/pm/educators/certifications'));
    await waitFor(() => expect(listCalls()).toHaveLength(2));
  });

  it('shows an error when educators cannot be loaded', async () => {
    axios.get.mockRejectedValue(new Error('offline'));
    render(<EducatorTrainingDashboard />);
    expect(
      await screen.findByText('Failed to load educator certification data.'),
    ).toBeInTheDocument();
  });
});
