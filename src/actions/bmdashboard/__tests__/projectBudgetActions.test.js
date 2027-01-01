import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import { fetchProjectBudget, saveProjectBudget } from '../projectBudgetActions';

vi.mock('axios');

const PROJECT_ID = 'project-1';
const URL = ENDPOINTS.BM_PROJECT_BUDGET(PROJECT_ID);
const BODY = { plannedBudget: 5000 };

describe('projectBudgetActions', () => {
  beforeEach(() => vi.resetAllMocks());

  const actions = [
    ['fetchProjectBudget', 'get', () => fetchProjectBudget(PROJECT_ID), [URL]],
    ['saveProjectBudget', 'put', () => saveProjectBudget(PROJECT_ID, BODY), [URL, BODY]],
  ];

  describe.each(actions)('%s', (_name, method, run, expectedArgs) => {
    it('calls the project budget endpoint and returns the response', async () => {
      const response = { status: 200, data: BODY };
      axios[method].mockResolvedValue(response);

      await expect(run()).resolves.toBe(response);
      expect(axios[method]).toHaveBeenCalledTimes(1);
      expect(axios[method]).toHaveBeenCalledWith(...expectedArgs);
    });

    it('returns the error response instead of throwing', async () => {
      const response = { status: 403, data: { message: 'Not allowed' } };
      axios[method].mockRejectedValue({ response });

      await expect(run()).resolves.toBe(response);
    });

    it('returns status 0 with the message when the server never answered', async () => {
      axios[method].mockRejectedValue(new Error('Network Error'));

      await expect(run()).resolves.toEqual({ status: 0, data: { message: 'Network Error' } });
    });
  });
});
