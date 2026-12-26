import axios from 'axios';
import { deleteProject } from '../projects';
import { DELETE_PROJECT } from '../../constants/projects';
import { ENDPOINTS } from '~/utils/URL';

vi.mock('axios');

describe('deleteProject action creator', () => {
  const dispatch = vi.fn();
  const projectId = 'project123';

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('removes the project from the store after the delete', async () => {
    axios.delete.mockResolvedValueOnce({
      status: 200,
      data: { message: 'Project successfully deleted and user profiles updated.' },
    });

    const result = await deleteProject(projectId)(dispatch);

    expect(axios.delete).toHaveBeenCalledWith(`${ENDPOINTS.PROJECT}${projectId}`);
    expect(dispatch).toHaveBeenCalledWith({ type: DELETE_PROJECT, projectId, status: 200 });
    expect(result).toBeNull();
  });

  it.each([
    [
      'the backend error',
      { response: { status: 400, data: { error: 'Only archived projects can be deleted.' } } },
      'Only archived projects can be deleted.',
    ],
    [
      'a general error when there is no reply',
      new Error('Network Error'),
      'Error deleting project. Please try again.',
    ],
  ])('returns %s and leaves the store alone', async (_, failure, message) => {
    axios.delete.mockRejectedValueOnce(failure);

    const result = await deleteProject(projectId)(dispatch);

    expect(result).toBe(message);
    expect(dispatch).not.toHaveBeenCalled();
  });
});
