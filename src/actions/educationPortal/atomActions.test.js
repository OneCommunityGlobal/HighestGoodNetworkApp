import { describe, expect, it, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { assignAtoms } from './atomActions';
import { ASSIGN_ATOMS_ERROR, ASSIGN_ATOMS_SUCCESS } from '~/constants/educationPortal/atom';

vi.mock('axios');
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe('assignAtoms error handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('dispatches the backend-provided error message, not the raw axios status text', async () => {
    axios.post.mockRejectedValue({
      message: 'Request failed with status code 400',
      response: { data: { error: 'All atoms are already assigned to this student' } },
    });
    const dispatch = vi.fn();

    await expect(assignAtoms('student-1', ['atom-1'], '')(dispatch)).rejects.toBeTruthy();

    expect(dispatch).toHaveBeenCalledWith({
      type: ASSIGN_ATOMS_ERROR,
      payload: 'All atoms are already assigned to this student',
    });
  });

  it('falls back to the generic axios message when the server sends no error body', async () => {
    axios.post.mockRejectedValue({ message: 'Network Error' });
    const dispatch = vi.fn();

    await expect(assignAtoms('student-1', ['atom-1'], '')(dispatch)).rejects.toBeTruthy();

    expect(dispatch).toHaveBeenCalledWith({
      type: ASSIGN_ATOMS_ERROR,
      payload: 'Network Error',
    });
  });

  it('dispatches success with the server response on a successful assignment', async () => {
    axios.post.mockResolvedValue({ data: { assigned: true } });
    const dispatch = vi.fn();

    await assignAtoms('student-1', ['atom-1'], '')(dispatch);

    expect(dispatch).toHaveBeenCalledWith({
      type: ASSIGN_ATOMS_SUCCESS,
      payload: { assigned: true },
    });
  });
});
