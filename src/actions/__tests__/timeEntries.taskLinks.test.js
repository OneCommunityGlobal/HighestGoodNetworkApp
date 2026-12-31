import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import { GET_TIME_ENTRIES_PERIOD } from '../../constants/timeEntries';
import { getTimeEntriesForPeriod } from '../timeEntries';

vi.mock('axios');

describe('getTimeEntriesForPeriod submitted links', () => {
  const url = ENDPOINTS.TIME_ENTRIES_PERIOD('123', '2025-01-01', '2025-01-10T23:59:59');

  it('requests task links and retains them when filtering the period', async () => {
    const dispatch = vi.fn();
    const entry = { dateOfWork: '2025-01-03', relatedWorkLinks: ['https://example.com/work'] };
    axios.get.mockResolvedValueOnce({ data: [entry, { dateOfWork: '2025-01-11' }] });

    await getTimeEntriesForPeriod('123', '2025-01-01', '2025-01-10', { includeTaskLinks: true })(
      dispatch,
    );

    expect(axios.get).toHaveBeenCalledWith(url, { params: { includeTaskLinks: true } });
    expect(dispatch).toHaveBeenCalledWith({ type: GET_TIME_ENTRIES_PERIOD, payload: [entry] });
  });

  it.each([undefined, false])('uses the original request when includeTaskLinks is %s', async flag => {
    axios.get.mockResolvedValueOnce({ data: [] });
    const options = flag === undefined ? undefined : { includeTaskLinks: flag };
    await getTimeEntriesForPeriod('123', '2025-01-01', '2025-01-10', options)(vi.fn());
    expect(axios.get).toHaveBeenLastCalledWith(url);
  });
});
