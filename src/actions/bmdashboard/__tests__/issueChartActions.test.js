import axios from 'axios';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import {
  fetchMostExpensiveIssues,
  fetchLongestOpenIssues,
  formatDateValue,
} from '../issueChartActions';
import issueReducer from '../../../reducers/bmdashboard/issueReducer';
import {
  FETCH_LONGEST_OPEN_ISSUES_REQUEST,
  FETCH_LONGEST_OPEN_ISSUES_SUCCESS,
  FETCH_LONGEST_OPEN_ISSUES_FAILURE,
  FETCH_MOST_EXPENSIVE_ISSUES_REQUEST,
  FETCH_MOST_EXPENSIVE_ISSUES_SUCCESS,
  FETCH_MOST_EXPENSIVE_ISSUES_FAILURE,
} from '../../../constants/bmdashboard/issueConstants';

vi.mock('axios');

const mockStore = configureMockStore([thunk]);

describe('issueChartActions & issueReducer', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('formatDateValue', () => {
    it('formats ISO strings and Date objects to YYYY-MM-DD and ignores invalid dates', () => {
      expect(formatDateValue('2025-03-15T12:30:00.000Z')).toBe('2025-03-15');
      expect(formatDateValue(new Date(2025, 0, 9))).toBe('2025-01-09');
      expect(formatDateValue(null)).toBeUndefined();
      expect(formatDateValue('not-a-date')).toBe('not-a-date');
      expect(formatDateValue(new Date('invalid'))).toBeUndefined();
    });
  });

  describe('fetchLongestOpenIssues', () => {
    it('unwraps { data: [...] } response payload and sends only projectIds, startDate, and endDate', async () => {
      const mockIssues = [
        { issueId: '1', title: 'Leaky Pipe', daysOpen: 45 },
        { issueId: '2', title: 'Broken Window', daysOpen: 30 },
      ];
      axios.get.mockResolvedValueOnce({ data: { data: mockIssues } });

      const store = mockStore({});
      await store.dispatch(
        fetchLongestOpenIssues({
          projectIds: ['proj1', 'proj2'],
          startDate: '2025-01-01',
          endDate: '2025-06-01',
        }),
      );

      const actions = store.getActions();
      expect(actions[0]).toEqual({ type: FETCH_LONGEST_OPEN_ISSUES_REQUEST });
      expect(actions[1]).toEqual({
        type: FETCH_LONGEST_OPEN_ISSUES_SUCCESS,
        payload: mockIssues,
      });

      expect(axios.get).toHaveBeenCalledWith(expect.any(String), {
        params: {
          projectIds: 'proj1,proj2',
          startDate: '2025-01-01',
          endDate: '2025-06-01',
        },
      });
    });

    it('dispatches FAILURE when longest-open API call fails', async () => {
      axios.get.mockRejectedValueOnce(new Error('Server unavailable'));

      const store = mockStore({});
      await store.dispatch(fetchLongestOpenIssues({}));

      const actions = store.getActions();
      expect(actions[0]).toEqual({ type: FETCH_LONGEST_OPEN_ISSUES_REQUEST });
      expect(actions[1]).toEqual({
        type: FETCH_LONGEST_OPEN_ISSUES_FAILURE,
        payload: 'Server unavailable',
      });
    });
  });

  describe('fetchMostExpensiveIssues', () => {
    it('dispatches REQUEST and SUCCESS with only projectIds, startDate, and endDate params', async () => {
      const mockData = [
        { issueName: 'Foundation Crack', cost: 25000 },
        { issueName: 'Roof Leak', cost: 8000 },
      ];
      axios.get.mockResolvedValueOnce({ data: { data: mockData } });

      const store = mockStore({});
      await store.dispatch(
        fetchMostExpensiveIssues({
          projects: ['proj1', 'proj2'],
          startDate: '2025-01-01',
          endDate: '2025-06-01',
        }),
      );

      const actions = store.getActions();
      expect(actions[0]).toEqual({ type: FETCH_MOST_EXPENSIVE_ISSUES_REQUEST });
      expect(actions[1]).toEqual({
        type: FETCH_MOST_EXPENSIVE_ISSUES_SUCCESS,
        payload: mockData,
      });

      expect(axios.get).toHaveBeenCalledWith(expect.any(String), {
        params: {
          projectIds: 'proj1,proj2',
          startDate: '2025-01-01',
          endDate: '2025-06-01',
        },
      });
    });

    it('dispatches FAILURE when API call fails', async () => {
      axios.get.mockRejectedValueOnce(new Error('Network error'));

      const store = mockStore({});
      await store.dispatch(fetchMostExpensiveIssues({}));

      const actions = store.getActions();
      expect(actions[0]).toEqual({ type: FETCH_MOST_EXPENSIVE_ISSUES_REQUEST });
      expect(actions[1]).toEqual({
        type: FETCH_MOST_EXPENSIVE_ISSUES_FAILURE,
        payload: 'Network error',
      });
    });
  });

  describe('issueReducer normalization for longestOpenIssues and mostExpensiveIssues', () => {
    it('normalizes bare array and { data: [...] } payloads for longestOpenIssues', () => {
      const issues = [{ issueId: '1', title: 'Leaky Pipe', daysOpen: 45 }];

      const fromArray = issueReducer(undefined, {
        type: FETCH_LONGEST_OPEN_ISSUES_SUCCESS,
        payload: issues,
      });
      expect(fromArray.loading).toBe(false);
      expect(fromArray.longestOpenIssues).toEqual(issues);

      const fromWrapped = issueReducer(undefined, {
        type: FETCH_LONGEST_OPEN_ISSUES_SUCCESS,
        payload: { data: issues },
      });
      expect(fromWrapped.loading).toBe(false);
      expect(fromWrapped.longestOpenIssues).toEqual(issues);
    });

    it('normalizes bare array and { data: [...] } payloads for mostExpensiveIssues', () => {
      const issues = [{ issueName: 'Foundation Crack', cost: 25000 }];

      const fromArray = issueReducer(undefined, {
        type: FETCH_MOST_EXPENSIVE_ISSUES_SUCCESS,
        payload: issues,
      });
      expect(fromArray.loading).toBe(false);
      expect(fromArray.mostExpensiveIssues).toEqual(issues);

      const fromWrapped = issueReducer(undefined, {
        type: FETCH_MOST_EXPENSIVE_ISSUES_SUCCESS,
        payload: { data: issues },
      });
      expect(fromWrapped.loading).toBe(false);
      expect(fromWrapped.mostExpensiveIssues).toEqual(issues);
    });
  });
});
