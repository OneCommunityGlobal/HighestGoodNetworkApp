import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import {
  getEducatorResourceRequests,
  createResourceRequest,
  getPMResourceRequests,
  updatePMResourceRequestStatus,
} from './resourceRequestService';

vi.mock('axios');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('getEducatorResourceRequests', () => {
  it('GETs with no manual body - the backend derives requestor from the JWT header, and a GET body would never reach the server anyway', async () => {
    axios.get.mockResolvedValue({ data: [{ _id: '1', request_title: 'Laptop' }] });

    const result = await getEducatorResourceRequests();

    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/educator/resource-requests'));
    expect(result).toEqual([{ _id: '1', request_title: 'Laptop' }]);
  });

  it('throws a readable error when the request fails', async () => {
    axios.get.mockRejectedValue(new Error('network error'));
    await expect(getEducatorResourceRequests()).rejects.toThrow(
      'Failed to fetch resource requests',
    );
  });
});

describe('createResourceRequest', () => {
  it('posts request_title/request_details only and returns the created request', async () => {
    axios.post.mockResolvedValue({ data: { _id: '1', status: 'pending' } });

    const result = await createResourceRequest('Need projectors', 'For outdoor use');

    expect(axios.post).toHaveBeenCalledWith(
      expect.stringContaining('/educator/resource-requests'),
      {
        request_title: 'Need projectors',
        request_details: 'For outdoor use',
      },
    );
    expect(result).toEqual({ _id: '1', status: 'pending' });
  });

  it('surfaces the server validation message when present', async () => {
    axios.post.mockRejectedValue({
      response: { data: { errors: [{ field: 'request_title', message: 'Title is required' }] } },
    });
    await expect(createResourceRequest('', '')).rejects.toThrow('Title is required');
  });
});

describe('getPMResourceRequests', () => {
  it('GETs with no manual body and returns the data', async () => {
    axios.get.mockResolvedValue({ data: [{ _id: '1' }, { _id: '2' }] });

    const result = await getPMResourceRequests();

    expect(axios.get).toHaveBeenCalledWith(expect.stringContaining('/pm/resource-requests'));
    expect(result).toHaveLength(2);
  });
});

describe('updatePMResourceRequestStatus', () => {
  it('puts only the new status to the specific request URL', async () => {
    axios.put.mockResolvedValue({ data: { _id: 'req-1', status: 'approved' } });

    const result = await updatePMResourceRequestStatus('req-1', 'approved');

    expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/pm/resource-requests/req-1'), {
      status: 'approved',
    });
    expect(result).toEqual({ _id: 'req-1', status: 'approved' });
  });
});
