import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchListingById } from '../listOverviewAction';
import {
  LISTING_FETCH_REQUEST,
  LISTING_FETCH_SUCCESS,
  LISTING_FETCH_FAIL,
} from '../../../constants/lbDashboard/listOverviewConstants';
import { ENDPOINTS } from '../../../utils/URL';

describe('fetchListingById', () => {
  let dispatch;

  beforeEach(() => {
    dispatch = vi.fn();
    localStorage.setItem('token', 'test-token');
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    localStorage.removeItem('token');
    vi.restoreAllMocks();
  });

  it('calls GET /lb/listings/id with the id in the query and no body', async () => {
    const listing = { _id: 'abc 1', createdBy: { _id: 'host-1' } };
    globalThis.fetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ status: 200, data: listing }),
    });

    await fetchListingById('abc 1')(dispatch);

    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    const [url, options] = globalThis.fetch.mock.calls[0];
    expect(url).toBe(`${ENDPOINTS.LB_LISTINGS_BASE}/listings/id?id=abc%201`);
    expect(options.method).toBe('GET');
    expect(options).not.toHaveProperty('body');
    expect(options.headers).toEqual({ Authorization: 'test-token' });
    expect(dispatch).toHaveBeenNthCalledWith(1, { type: LISTING_FETCH_REQUEST });
    expect(dispatch).toHaveBeenNthCalledWith(2, { type: LISTING_FETCH_SUCCESS, payload: listing });
  });

  it('dispatches the server error when the request fails', async () => {
    globalThis.fetch.mockResolvedValue({
      ok: false,
      json: () => Promise.resolve({ error: 'Listing not found' }),
    });

    await fetchListingById('missing')(dispatch);

    expect(dispatch).toHaveBeenLastCalledWith({
      type: LISTING_FETCH_FAIL,
      payload: 'Listing not found',
    });
  });
});
