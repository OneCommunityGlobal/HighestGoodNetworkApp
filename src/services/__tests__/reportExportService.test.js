import httpService from '../httpService';
import { ENDPOINTS } from '../../utils/URL';
import { getExportClasses } from '../reportExportService';

vi.mock('../httpService', () => ({ default: { get: vi.fn() } }));

const first = { _id: '65f0000000000000000000c1', title: 'Math' };
const second = { _id: '65f0000000000000000000c2', title: 'Science' };

describe('getExportClasses', () => {
  beforeEach(() => {
    httpService.get.mockReset();
  });

  it('retrieves every page using LessonPlan IDs and the returned cursor', async () => {
    httpService.get
      .mockResolvedValueOnce({ data: { items: [first], nextCursor: first._id } })
      .mockResolvedValueOnce({ data: { items: [second], nextCursor: second._id } })
      .mockResolvedValueOnce({ data: { items: [], nextCursor: null } });
    await expect(getExportClasses()).resolves.toEqual([
      { id: first._id, displayName: 'Math' },
      { id: second._id, displayName: 'Science' },
    ]);
    expect(ENDPOINTS.EDUCATOR_LESSON_PLANS()).toMatch(/\/educator\/lesson-plans$/);
    expect(httpService.get.mock.calls).toEqual([
      [ENDPOINTS.EDUCATOR_LESSON_PLANS(), { params: { limit: 50 } }],
      [ENDPOINTS.EDUCATOR_LESSON_PLANS(), { params: { limit: 50, cursor: first._id } }],
      [ENDPOINTS.EDUCATOR_LESSON_PLANS(), { params: { limit: 50, cursor: second._id } }],
    ]);
  });

  it('preserves empty results', async () => {
    httpService.get.mockResolvedValue({ data: { items: [], nextCursor: null } });
    await expect(getExportClasses()).resolves.toEqual([]);
    expect(httpService.get).toHaveBeenCalledTimes(1);
  });

  it('uses a fallback for an untitled plan', async () => {
    httpService.get.mockResolvedValue({ data: { items: [{ _id: first._id }], nextCursor: null } });
    await expect(getExportClasses()).resolves.toEqual([
      { id: first._id, displayName: 'Unnamed class' },
    ]);
  });

  it('propagates initial API failures', async () => {
    httpService.get.mockRejectedValue(new Error('network'));
    await expect(getExportClasses()).rejects.toThrow('network');
  });

  it('rejects instead of returning partial results when a later page fails', async () => {
    httpService.get
      .mockResolvedValueOnce({ data: { items: [first], nextCursor: first._id } })
      .mockRejectedValueOnce(new Error('network'));
    await expect(getExportClasses()).rejects.toThrow('network');
  });

  it('rejects repeated cursors', async () => {
    httpService.get.mockResolvedValue({ data: { items: [first], nextCursor: first._id } });
    await expect(getExportClasses()).rejects.toThrow('Repeated lesson plan cursor');
    expect(httpService.get).toHaveBeenCalledTimes(2);
  });

  it.each([
    { items: [] },
    { items: [], nextCursor: 'invalid' },
    { items: null, nextCursor: null },
    { items: [{ _id: 'invalid' }], nextCursor: null },
  ])('rejects malformed responses without returning partial options: %j', async data => {
    httpService.get.mockResolvedValue({ data });
    await expect(getExportClasses()).rejects.toThrow();
  });
});
