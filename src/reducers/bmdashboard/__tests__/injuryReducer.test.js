import {
  FETCH_BM_INJURY_DATA_FAILURE,
  FETCH_BM_INJURY_DATA_REQUEST,
  FETCH_BM_INJURY_DATA_SUCCESS,
  FETCH_BM_INJURY_OVER_TIME,
  FETCH_BM_INJURY_PROJECTS,
  FETCH_BM_INJURY_SEVERITIES,
  FETCH_BM_INJURY_TREND_SUCCESS,
  FETCH_BM_INJURY_TYPES,
  GET_ERRORS,
  GET_INJURY_SEVERITY,
  RESET_BM_INJURY_DATA,
} from '../../../actions/bmdashboard/injuryActions';
import {
  FETCH_INJURIES_FAILURE,
  FETCH_INJURIES_REQUEST,
  FETCH_INJURIES_SUCCESS,
} from '../../../actions/bmdashboard/types';
import bmInjuryReducer, { bmInjurySeverityReducer } from '../injuryReducer';

const emptyTrend = { months: [], serious: [], medium: [], low: [] };

const initialState = {
  loading: false,
  data: [],
  trend: emptyTrend,
  error: null,
  severities: [],
  injuryTypes: [],
  projects: [],
  injuryOverTimeData: [],
  severityData: [],
};

const state = Object.freeze({
  loading: false,
  data: Object.freeze([Object.freeze({ _id: 'injury-1', type: 'Sprain', count: 2 })]),
  trend: Object.freeze({
    months: Object.freeze(['2026-10']),
    serious: Object.freeze([1]),
    medium: Object.freeze([2]),
    low: Object.freeze([3]),
  }),
  error: 'Previous error',
  severities: Object.freeze(['Medium']),
  injuryTypes: Object.freeze(['Sprain']),
  projects: Object.freeze([
    Object.freeze({
      _id: 'old-project',
      name: 'Previous project',
      projectIds: Object.freeze(['old-project']),
    }),
  ]),
  injuryOverTimeData: Object.freeze([Object.freeze({ month: '2026-10', count: 6 })]),
  severityData: Object.freeze([Object.freeze({ severity: 'Medium', count: 2 })]),
});

const loadingState = Object.freeze({ ...state, loading: true });
const unknownActions = [
  { type: 'UNKNOWN_ACTION' },
  {},
  { type: null },
  { type: GET_ERRORS, payload: 'Legacy error' },
];

function expectStateUpdate(previous, action, changes) {
  const result = bmInjuryReducer(previous, Object.freeze(action));
  const replacedUntouchedFields = Object.keys(previous).filter(
    field => !Object.hasOwn(changes, field) && !Object.is(result[field], previous[field]),
  );

  expect(result).not.toBe(previous);
  expect(result).toStrictEqual({ ...previous, ...changes });
  expect(replacedUntouchedFields).toStrictEqual([]);
  return result;
}

describe('bmInjuryReducer', () => {
  it.each(unknownActions)('uses the initial state for %j when state is undefined', action => {
    expect(bmInjuryReducer(undefined, action)).toStrictEqual(initialState);
  });

  it.each(unknownActions)('returns the original state for %j', action => {
    expect(bmInjuryReducer(state, action)).toBe(state);
  });

  it.each([null, undefined])('throws a TypeError for a %j action', action => {
    expect(() => bmInjuryReducer(state, action)).toThrow(TypeError);
  });

  it.each([FETCH_INJURIES_REQUEST, FETCH_BM_INJURY_DATA_REQUEST])(
    'starts loading and clears the previous error for %s',
    type => {
      expectStateUpdate(state, { type }, { loading: true, error: null });
    },
  );

  describe.each([FETCH_INJURIES_SUCCESS, FETCH_BM_INJURY_DATA_SUCCESS])('%s', type => {
    it('replaces the previous data with the response and clears request status', () => {
      const payload = Object.freeze([Object.freeze({ _id: 'injury-2', type: 'Cut', count: 1 })]);
      const result = expectStateUpdate(
        loadingState,
        { type, payload },
        { data: payload, loading: false, error: null },
      );

      expect(result.data).toBe(payload);
    });

    it('accepts an empty array', () => {
      const payload = Object.freeze([]);
      const result = expectStateUpdate(
        loadingState,
        { type, payload },
        { data: [], loading: false, error: null },
      );

      expect(result.data).toBe(payload);
    });
  });

  describe('non-array fetch responses', () => {
    const payloads = [
      ['a partial object', Object.freeze({ count: 1 })],
      ['null', null],
      ['undefined', undefined],
    ];

    it.each(payloads)('stores %s as-is for FETCH_INJURIES_SUCCESS', (_, payload) => {
      expectStateUpdate(
        loadingState,
        { type: FETCH_INJURIES_SUCCESS, payload },
        { data: payload, loading: false, error: null },
      );
    });

    it.each(payloads)(
      'uses an empty array for %s on FETCH_BM_INJURY_DATA_SUCCESS',
      (_, payload) => {
        expectStateUpdate(
          loadingState,
          { type: FETCH_BM_INJURY_DATA_SUCCESS, payload },
          { data: [], loading: false, error: null },
        );
      },
    );
  });

  describe('FETCH_INJURIES_FAILURE', () => {
    it.each([
      ['an error object', Object.freeze({ message: 'Service unavailable', status: 503 })],
      ['null', null],
      ['undefined', undefined],
    ])('clears loading and stores %s as the error', (_, payload) => {
      expectStateUpdate(
        loadingState,
        { type: FETCH_INJURIES_FAILURE, payload },
        {
          loading: false,
          error: payload,
        },
      );
    });
  });

  describe('FETCH_BM_INJURY_DATA_FAILURE', () => {
    it('clears loading and stores the supplied error', () => {
      const payload = 'Request timed out';
      expectStateUpdate(
        loadingState,
        { type: FETCH_BM_INJURY_DATA_FAILURE, payload },
        {
          loading: false,
          error: payload,
        },
      );
    });

    it.each([null, undefined, '', false, 0])('defaults the error message for %j', payload => {
      expectStateUpdate(
        loadingState,
        { type: FETCH_BM_INJURY_DATA_FAILURE, payload },
        {
          loading: false,
          error: 'Failed to fetch injury data',
        },
      );
    });
  });

  it.each([
    [
      FETCH_BM_INJURY_SEVERITIES,
      'severities',
      ['Medium', 'High', 'Low', 'High'],
      ['High', 'Low', 'Medium'],
    ],
    [
      FETCH_BM_INJURY_TYPES,
      'injuryTypes',
      ['Sprain', 'Cut', 'Abrasion', 'Cut'],
      ['Abrasion', 'Cut', 'Sprain'],
    ],
  ])('%s sorts values and removes duplicates', (type, field, values, expected) => {
    const payload = Object.freeze(values);
    const result = expectStateUpdate(loadingState, { type, payload }, { [field]: expected });

    expect(result[field]).not.toBe(payload);
  });

  it('sorts severity values as text and retains distinct values of different types', () => {
    const payload = Object.freeze([2, 10, '2', 2]);

    expectStateUpdate(
      loadingState,
      { type: FETCH_BM_INJURY_SEVERITIES, payload },
      {
        severities: [10, 2, '2'],
      },
    );
  });

  describe('FETCH_BM_INJURY_PROJECTS', () => {
    it('replaces unmatched old projects and sorts normalized options by name', () => {
      const payload = Object.freeze([
        Object.freeze({ _id: 'legacy-z', name: 'Zeta Yard', projectIds: Object.freeze(['z-id']) }),
        Object.freeze({ id: 301, title: 'Bravo Shop', projectIds: Object.freeze([]) }),
        Object.freeze({
          _id: 'legacy-a',
          name: 'Alpha Depot',
          projectIds: Object.freeze([101, 102]),
        }),
        Object.freeze({ id: 201, title: ' alpha depot ', projectIds: Object.freeze([102, 103]) }),
        Object.freeze({
          _id: 401,
          id: 499,
          name: 'Delta Lot',
          title: 'Other name',
          projectIds: null,
        }),
      ]);

      expectStateUpdate(
        loadingState,
        { type: FETCH_BM_INJURY_PROJECTS, payload },
        {
          projects: [
            { _id: '101', name: ' alpha depot ', projectIds: ['101', '102', '103'] },
            { _id: '301', name: 'Bravo Shop', projectIds: ['301'] },
            { _id: '401', name: 'Delta Lot', projectIds: ['401'] },
            { _id: 'z-id', name: 'Zeta Yard', projectIds: ['z-id'] },
          ],
        },
      );
    });

    it('discards incomplete entries and keeps valid projects with distinct names', () => {
      const projectIds = Object.freeze(['shared-id']);
      const payload = Object.freeze([
        null,
        undefined,
        Object.freeze({}),
        Object.freeze({ name: 'Missing legacy id', projectIds }),
        Object.freeze({ id: 0, name: 'Falsy id' }),
        Object.freeze({ _id: 'no-name', name: '' }),
        Object.freeze({ _id: 'legacy-b', name: 'Bravo', projectIds }),
        Object.freeze({ _id: 'legacy-a', name: 'Alpha', projectIds }),
      ]);

      expectStateUpdate(
        loadingState,
        { type: FETCH_BM_INJURY_PROJECTS, payload },
        {
          projects: [
            { _id: 'shared-id', name: 'Alpha', projectIds: ['shared-id'] },
            { _id: 'shared-id', name: 'Bravo', projectIds: ['shared-id'] },
          ],
        },
      );
    });
  });

  it('stores the time series for FETCH_BM_INJURY_OVER_TIME', () => {
    const payload = Object.freeze([Object.freeze({ month: '2026-11', count: 4 })]);
    const result = expectStateUpdate(
      loadingState,
      { type: FETCH_BM_INJURY_OVER_TIME, payload },
      {
        injuryOverTimeData: payload,
      },
    );

    expect(result.injuryOverTimeData).toBe(payload);
  });

  describe.each([
    [FETCH_BM_INJURY_SEVERITIES, 'severities'],
    [FETCH_BM_INJURY_TYPES, 'injuryTypes'],
    [FETCH_BM_INJURY_PROJECTS, 'projects'],
    [FETCH_BM_INJURY_OVER_TIME, 'injuryOverTimeData'],
  ])('%s', (type, field) => {
    it.each([
      ['an empty array', Object.freeze([])],
      ['a non-array response', Object.freeze({})],
      ['null', null],
      ['undefined', undefined],
    ])('replaces the previous list with an empty array for %s', (_, payload) => {
      expectStateUpdate(loadingState, { type, payload }, { [field]: [] });
    });
  });

  describe('FETCH_BM_INJURY_TREND_SUCCESS', () => {
    it('replaces all trend series, reuses the supplied arrays, and clears request status', () => {
      const payload = Object.freeze({
        months: Object.freeze(['2026-11', '2026-12']),
        serious: Object.freeze([1, 0]),
        medium: Object.freeze([0, 3]),
        low: Object.freeze([2, 4]),
      });
      const result = expectStateUpdate(
        loadingState,
        { type: FETCH_BM_INJURY_TREND_SUCCESS, payload },
        {
          trend: payload,
          loading: false,
          error: null,
        },
      );

      expect(result.trend.months).toBe(payload.months);
      expect(result.trend.serious).toBe(payload.serious);
      expect(result.trend.medium).toBe(payload.medium);
      expect(result.trend.low).toBe(payload.low);
    });

    it('preserves valid arrays and substitutes empty arrays for malformed or missing series', () => {
      const months = Object.freeze(['2026-11']);
      const payload = Object.freeze({ months, serious: null, medium: 2 });
      const result = expectStateUpdate(
        loadingState,
        { type: FETCH_BM_INJURY_TREND_SUCCESS, payload },
        {
          trend: { months, serious: [], medium: [], low: [] },
          loading: false,
          error: null,
        },
      );

      expect(result.trend.months).toBe(months);
    });

    it.each([null, undefined])('clears the trend series for a %j payload', payload => {
      expectStateUpdate(
        loadingState,
        { type: FETCH_BM_INJURY_TREND_SUCCESS, payload },
        {
          trend: emptyTrend,
          loading: false,
          error: null,
        },
      );
    });
  });

  it('clears data, trend, error, and loading for RESET_BM_INJURY_DATA', () => {
    expectStateUpdate(
      loadingState,
      { type: RESET_BM_INJURY_DATA },
      {
        data: [],
        trend: emptyTrend,
        loading: false,
        error: null,
      },
    );
  });
});

describe('legacy injury severity', () => {
  it('initializes the standalone severity reducer with an empty array', () => {
    expect(bmInjurySeverityReducer(undefined, {})).toStrictEqual([]);
  });

  it.each(unknownActions)('preserves severity data for %j', action => {
    expect(bmInjurySeverityReducer(state.severityData, action)).toBe(state.severityData);
  });

  it.each([null, undefined])('throws a TypeError for a %j action', action => {
    expect(() => bmInjurySeverityReducer(state.severityData, action)).toThrow(TypeError);
  });

  it.each([
    ['an array', Object.freeze([Object.freeze({ severity: 'High', count: 1 })])],
    ['a partial object', Object.freeze({ severity: 'High' })],
    ['null', null],
    ['undefined', undefined],
  ])('stores %s as-is for GET_INJURY_SEVERITY in both reducers', (_, payload) => {
    const action = { type: GET_INJURY_SEVERITY, payload };
    const result = expectStateUpdate(loadingState, action, { severityData: payload });

    expect(Object.is(result.severityData, payload)).toBe(true);
    expect(Object.is(bmInjurySeverityReducer(state.severityData, action), payload)).toBe(true);
  });
});
