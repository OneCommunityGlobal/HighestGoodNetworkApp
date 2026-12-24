import axios from 'axios';
import moment from 'moment-timezone';
import {
  describe,
  it,
  expect,
  vi,
  afterEach,
} from 'vitest';
import { ENDPOINTS } from '../URL';
import { fetchServerTime, getServerMoment } from '../serverTime';

describe('serverTime utils', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns null when server time has not been fetched', () => {
    expect(getServerMoment()).toBeNull();
  });

  it('fetches server time and returns response data', async () => {
    const mockServerTime = '2026-12-22T18:00:00.000Z';

    vi.spyOn(axios, 'get').mockResolvedValue({
      data: { serverTime: mockServerTime },
    });

    const result = await fetchServerTime();

    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.SERVER_TIME);
    expect(result).toEqual({ serverTime: mockServerTime });
    expect(getServerMoment().toISOString()).toBe(
      moment.utc(mockServerTime).toISOString(),
    );
  });

  it('converts server time to America/Los_Angeles time zone', async () => {
    const mockServerTime = '2026-12-22T18:00:00.000Z';

    vi.spyOn(axios, 'get').mockResolvedValue({
      data: { serverTime: mockServerTime },
    });

    await fetchServerTime();

    const result = getServerMoment();

    expect(result).not.toBeNull();
    expect(result.tz()).toBe('America/Los_Angeles');
    expect(result.format()).toBe(
      moment.utc(mockServerTime).tz('America/Los_Angeles').format(),
    );
  });
});