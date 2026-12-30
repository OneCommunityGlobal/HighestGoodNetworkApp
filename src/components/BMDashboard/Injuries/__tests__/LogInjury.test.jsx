import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import { toast } from 'react-toastify';
import LogInjury, { getTodayYMD, validateInjuryForm } from '../LogInjury';

vi.mock('axios', () => ({ default: { post: vi.fn() } }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('react-redux', () => ({
  useDispatch: () => vi.fn(),
  useSelector: selector =>
    selector({ theme: { darkMode: false }, bmProjects: [{ _id: 'p1', name: 'Building 1' }] }),
}));
vi.mock('react-router-dom', () => ({
  useParams: () => ({ projectId: 'p1' }),
  useHistory: () => ({ goBack: vi.fn() }),
}));
vi.mock('../../../../actions/bmdashboard/projectActions', () => ({ fetchBMProjects: vi.fn() }));
vi.mock('../../../../utils/URL', () => ({
  ENDPOINTS: { BM_INJURY_LOG: '/api/bm/injuries' },
}));

const fillForm = () => {
  fireEvent.change(screen.getByLabelText('Injury type'), { target: { value: 'Burn' } });
  fireEvent.change(screen.getByLabelText('Severity'), { target: { value: 'Major' } });
  fireEvent.change(screen.getByLabelText('Work category'), { target: { value: 'Electrical' } });
  fireEvent.change(screen.getByLabelText('Number of injuries'), { target: { value: '3' } });
};

describe('LogInjury', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows the project name and defaults the date to today', () => {
    render(<LogInjury />);

    expect(screen.getByText('Building 1')).toBeTruthy();
    expect(screen.getByLabelText('Injury date').value).toBe(getTodayYMD());
  });

  it('shows errors and does not submit when required fields are missing', () => {
    render(<LogInjury />);

    fireEvent.click(screen.getByRole('button', { name: 'Log Injury' }));

    expect(screen.getByText('Select the injury type')).toBeTruthy();
    expect(screen.getByText('Select the severity')).toBeTruthy();
    expect(screen.getByText('Select the work category')).toBeTruthy();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('logs the injury for the project and confirms it', async () => {
    axios.post.mockResolvedValue({ data: {} });
    render(<LogInjury />);
    fillForm();

    fireEvent.click(screen.getByRole('button', { name: 'Log Injury' }));

    await waitFor(() =>
      expect(axios.post).toHaveBeenCalledWith('/api/bm/injuries', {
        projectId: 'p1',
        date: getTodayYMD(),
        injuryType: 'Burn',
        severity: 'Major',
        department: 'Electrical',
        count: 3,
      }),
    );
    expect(toast.success).toHaveBeenCalled();
  });

  it('shows the server error when saving fails', async () => {
    axios.post.mockRejectedValue({ response: { data: { error: 'Project not found' } } });
    render(<LogInjury />);
    fillForm();

    fireEvent.click(screen.getByRole('button', { name: 'Log Injury' }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Project not found'));
  });
});

describe('validateInjuryForm', () => {
  const validForm = {
    date: '2026-01-15',
    injuryType: 'Cut',
    severity: 'Minor',
    department: 'Welding',
    count: '1',
  };

  it('accepts a valid form', () => {
    expect(validateInjuryForm(validForm)).toEqual({});
  });

  it('rejects a future date and an invalid count', () => {
    const errors = validateInjuryForm({ ...validForm, date: '2999-01-01', count: '0' });

    expect(errors.date).toBe('The injury date cannot be in the future');
    expect(errors.count).toBe('Enter a whole number of at least 1');
  });

  it('requires a date', () => {
    expect(validateInjuryForm({ ...validForm, date: '' }).date).toBe('Select the injury date');
  });
});
