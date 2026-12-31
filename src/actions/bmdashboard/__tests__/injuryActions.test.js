import axios from 'axios';
import { getInjuryData } from '../injuryActions';
import { ENDPOINTS } from '../../../utils/URL';

vi.mock('axios');

describe('injuryActions getInjuryData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('uses ENDPOINTS.BM_INJURY_TREND and sends comma-joined projectIds for multi-project queries', async () => {
    const mockPayload = { months: ['2026-01'], serious: [1], medium: [2], low: [3] };
    axios.get.mockResolvedValueOnce({ data: mockPayload });

    const result = await getInjuryData('all', '2026-01-01', '2026-01-31', ['proj1', 'proj2']);

    expect(result).toEqual(mockPayload);
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.BM_INJURY_TREND, {
      params: {
        projectId: 'proj1,proj2',
        startDate: '2026-01-01',
        endDate: '2026-01-31',
      },
    });
  });

  it('supports single-bound startDate or endDate filtering independently', async () => {
    axios.get
      .mockResolvedValueOnce({ data: { months: ['2026-02'] } })
      .mockResolvedValueOnce({ data: { months: ['2026-03'] } });

    await getInjuryData('proj1', '2026-02-01', null);
    expect(axios.get).toHaveBeenNthCalledWith(1, ENDPOINTS.BM_INJURY_TREND, {
      params: {
        projectId: 'proj1',
        startDate: '2026-02-01',
      },
    });

    await getInjuryData('all', null, '2026-03-31');
    expect(axios.get).toHaveBeenNthCalledWith(2, ENDPOINTS.BM_INJURY_TREND, {
      params: {
        endDate: '2026-03-31',
      },
    });
  });
});
