import axios from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ENDPOINTS } from '../../../utils/URL';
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
  fetchInjuries,
  fetchInjuriesOverTime,
  fetchInjuryData,
  fetchInjuryProjects,
  fetchInjurySeverity,
  fetchInjuryTrend,
  fetchInjuryTypes,
  fetchSeverities,
  getInjuryData,
  resetInjuryData,
  setErrors,
  setInjurySeverity,
} from '../injuryActions';
import { FETCH_INJURIES_FAILURE, FETCH_INJURIES_REQUEST, FETCH_INJURIES_SUCCESS } from '../types';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

const startDate = '2026-01-01';
const endDate = '2026-01-31';
const injuries = [{ _id: 'injury-1', projectId: 'proj1', severity: 'serious' }];
const breakdown = [{ category: 'Cuts', count: 1 }];
const trend = { months: ['2026-01'], serious: [1], medium: [0], low: [2] };
const emptyTrend = { months: [], serious: [], medium: [], low: [] };
const injuryDataRequest = { type: FETCH_BM_INJURY_DATA_REQUEST };
const injuriesRequest = { type: FETCH_INJURIES_REQUEST };

const serverError = {
  message: 'Request failed with status code 422',
  response: {
    status: 422,
    data: { error: 'Invalid injury filters', message: 'Invalid date range' },
  },
};
const bodylessError = {
  message: 'Request failed with status code 503',
  response: { status: 503 },
};
const networkError = new Error('Network Error');
const unexpectedRejection = 'Request interrupted';
const requestFailures = [
  ['an HTTP error with response data', serverError],
  ['an HTTP error without response data', bodylessError],
  ['a network error', networkError],
  ['an unexpected rejection value', unexpectedRejection],
];

function expectFilteredGet(url, params, query = '') {
  expect(axios.get.mock.calls).toStrictEqual([
    [url, { params, paramsSerializer: expect.any(Function) }],
  ]);
  const [, config] = axios.get.mock.calls[0];
  expect(
    config
      .paramsSerializer(config.params)
      .split('&')
      .sort(),
  ).toStrictEqual(query.split('&').sort());
}

describe('synchronous injury actions', () => {
  it('creates a type-only reset action', () => {
    expect(resetInjuryData()).toStrictEqual({ type: 'RESET_BM_INJURY_DATA' });
  });

  it.each([
    ['valid severity data', breakdown],
    ['an empty list', []],
    ['null', null],
    ['undefined', undefined],
  ])('sets injury severity with %s', (_label, payload) => {
    expect(setInjurySeverity(payload)).toStrictEqual({ type: 'GET_INJURY_SEVERITY', payload });
  });

  it.each([
    ['a server error body', serverError.response.data],
    ['an error message', networkError.message],
    ['an empty message', ''],
    ['null', null],
    ['undefined', undefined],
  ])('sets errors with %s', (_label, payload) => {
    expect(setErrors(payload)).toStrictEqual({ type: 'GET_ERRORS', payload });
  });
});

describe('fetchInjuryData', () => {
  it('cleans and serializes filters and dispatches REQUEST then SUCCESS', async () => {
    const filters = Object.freeze({
      projectIds: ['proj1', 'proj2'],
      startDate,
      types: ['Cuts & scrapes', 'Burns'],
      severities: [],
      endDate: '',
      departments: null,
      project: undefined,
    });
    const dispatch = vi.fn();
    axios.get.mockResolvedValueOnce({ status: 200, data: breakdown });

    const pending = fetchInjuryData(filters)(dispatch);

    expect(dispatch.mock.calls).toStrictEqual([[injuryDataRequest]]);
    expect(dispatch).toHaveBeenCalledBefore(axios.get);
    await pending;

    expectFilteredGet(
      ENDPOINTS.BM_INJURY_CATEGORY_BREAKDOWN,
      { projectIds: ['proj1', 'proj2'], startDate, types: ['Cuts & scrapes', 'Burns'] },
      'projectIds=proj1%2Cproj2&startDate=2026-01-01&types=Cuts+%26+scrapes%2CBurns',
    );
    expect(dispatch.mock.calls).toStrictEqual([
      [injuryDataRequest],
      [{ type: FETCH_BM_INJURY_DATA_SUCCESS, payload: breakdown }],
    ]);
  });

  it.each([
    ['a wrapped array', { data: { data: breakdown } }, breakdown],
    ['an empty array', { data: [] }, []],
    ['a missing response body', { status: 204 }, []],
    ['a null wrapped body', { data: { data: null } }, []],
  ])('extracts data from %s with no filters', async (_label, response, payload) => {
    const dispatch = vi.fn();
    axios.get.mockResolvedValueOnce(response);

    await fetchInjuryData()(dispatch);

    expectFilteredGet(ENDPOINTS.BM_INJURY_CATEGORY_BREAKDOWN, {});
    expect(dispatch.mock.calls).toStrictEqual([
      [injuryDataRequest],
      [{ type: FETCH_BM_INJURY_DATA_SUCCESS, payload }],
    ]);
  });
});

describe('fetchInjuryTrend', () => {
  it('sends trend filters and dispatches REQUEST then SUCCESS with the response body', async () => {
    const filters = { projectId: 'proj1,proj2', endDate };
    const dispatch = vi.fn();
    axios.get.mockResolvedValueOnce({ status: 200, data: trend });

    const pending = fetchInjuryTrend(filters)(dispatch);

    expect(dispatch.mock.calls).toStrictEqual([[injuryDataRequest]]);
    expect(dispatch).toHaveBeenCalledBefore(axios.get);
    await pending;

    expectFilteredGet(
      ENDPOINTS.BM_INJURY_TREND,
      filters,
      'projectId=proj1%2Cproj2&endDate=2026-01-31',
    );
    expect(dispatch.mock.calls).toStrictEqual([
      [injuryDataRequest],
      [{ type: FETCH_BM_INJURY_TREND_SUCCESS, payload: trend }],
    ]);
  });

  it.each([
    ['a missing response body', { status: 204 }],
    ['a primitive body', { data: 'no trend data' }],
  ])('uses an empty trend for %s', async (_label, response) => {
    const dispatch = vi.fn();
    axios.get.mockResolvedValueOnce(response);

    await fetchInjuryTrend()(dispatch);

    expectFilteredGet(ENDPOINTS.BM_INJURY_TREND, {});
    expect(dispatch.mock.calls).toStrictEqual([
      [injuryDataRequest],
      [{ type: FETCH_BM_INJURY_TREND_SUCCESS, payload: emptyTrend }],
    ]);
  });
});

describe.each([
  [
    'fetchInjuryData',
    fetchInjuryData,
    ENDPOINTS.BM_INJURY_CATEGORY_BREAKDOWN,
    'Failed to fetch injury data',
  ],
  ['fetchInjuryTrend', fetchInjuryTrend, ENDPOINTS.BM_INJURY_TREND, 'Failed to fetch injury trend'],
])('%s failure handling', (_name, fetch, url, fallback) => {
  it.each([
    ['an HTTP error with response data', serverError, 'Invalid injury filters'],
    ['an HTTP error without response data', bodylessError, bodylessError.message],
    ['a network error', networkError, networkError.message],
    ['an unexpected rejection value', unexpectedRejection],
    ['a null rejection', null],
  ])('dispatches REQUEST then FAILURE for %s', async (_label, error, message) => {
    const dispatch = vi.fn();
    axios.get.mockRejectedValueOnce(error);

    await fetch()(dispatch);

    expectFilteredGet(url, {});
    expect(dispatch.mock.calls).toStrictEqual([
      [injuryDataRequest],
      [{ type: FETCH_BM_INJURY_DATA_FAILURE, payload: message ?? fallback }],
    ]);
  });
});

describe.each([
  [
    'fetchSeverities',
    fetchSeverities,
    [ENDPOINTS.BM_INJURY_SEVERITIES],
    FETCH_BM_INJURY_SEVERITIES,
    ['serious', 'low'],
  ],
  [
    'fetchInjuryTypes',
    fetchInjuryTypes,
    [ENDPOINTS.BM_INJURY_TYPES],
    FETCH_BM_INJURY_TYPES,
    ['Cuts', 'Burns'],
  ],
  [
    'fetchInjuryProjects',
    fetchInjuryProjects,
    [ENDPOINTS.BM_INJURY_PROJECTS, { params: {}, paramsSerializer: expect.any(Function) }],
    FETCH_BM_INJURY_PROJECTS,
    [{ _id: 'proj1', name: 'Workshop' }],
  ],
])('%s', (_name, fetch, requestArgs, type, data) => {
  it.each([
    ['a populated array', data, data],
    ['an empty array', [], []],
    ['a non-array body', { unavailable: true }, []],
  ])('dispatches options for %s', async (_label, body, payload) => {
    const dispatch = vi.fn();
    axios.get.mockResolvedValueOnce({ status: 200, data: body });

    await fetch()(dispatch);

    expect(axios.get.mock.calls).toStrictEqual([requestArgs]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type, payload }]]);
  });

  it.each(requestFailures)('dispatches empty options for %s', async (_label, error) => {
    const dispatch = vi.fn();
    axios.get.mockRejectedValueOnce(error);

    await fetch()(dispatch);

    expect(axios.get.mock.calls).toStrictEqual([requestArgs]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type, payload: [] }]]);
  });
});

describe('fetchInjuryProjects filters', () => {
  it('sends cleaned and serialized project filters', async () => {
    const projects = [{ _id: 'proj1', name: 'Workshop' }];
    const dispatch = vi.fn();
    axios.get.mockResolvedValueOnce({ status: 200, data: projects });

    await fetchInjuryProjects({ startDate, severities: ['serious', 'low'], types: [] })(dispatch);

    expectFilteredGet(
      ENDPOINTS.BM_INJURY_PROJECTS,
      { startDate, severities: ['serious', 'low'] },
      'startDate=2026-01-01&severities=serious%2Clow',
    );
    expect(dispatch.mock.calls).toStrictEqual([
      [{ type: FETCH_BM_INJURY_PROJECTS, payload: projects }],
    ]);
  });
});

const legacyFilters = {
  projectIds: ['proj1', 'proj2'],
  types: ['Cuts', 'Burns'],
  departments: ['Shop', 'Field'],
  startDate,
  endDate,
};
const legacyParams = {
  projectIds: 'proj1,proj2',
  types: 'Cuts,Burns',
  departments: 'Shop,Field',
  startDate,
  endDate,
};

describe.each([
  {
    name: 'fetchInjurySeverity',
    fetch: fetchInjurySeverity,
    url: ENDPOINTS.BM_INJURY_SEVERITY,
    type: GET_INJURY_SEVERITY,
    data: [{ projectId: 'proj1', serious: 1 }],
    filters: legacyFilters,
    params: legacyParams,
    serverPayload: serverError.response.data,
  },
  {
    name: 'fetchInjuriesOverTime',
    fetch: fetchInjuriesOverTime,
    url: ENDPOINTS.BM_INJURY_OVER_TIME,
    type: FETCH_BM_INJURY_OVER_TIME,
    data: [{ month: '2026-01', count: 2 }],
    filters: { ...legacyFilters, severities: ['serious', 'low'] },
    params: { ...legacyParams, severities: 'serious,low' },
    serverPayload: 'Invalid injury filters',
  },
])('$name', ({ fetch, url, type, data, filters, params, serverPayload }) => {
  it('sends comma-separated list filters and a complete date range', async () => {
    const dispatch = vi.fn();
    axios.get.mockResolvedValueOnce({ status: 200, data });

    await fetch(filters)(dispatch);

    expect(axios.get.mock.calls).toStrictEqual([[url, { params }]]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type, payload: data }]]);
  });

  it.each([
    ['omitted filters', undefined],
    ['empty filter lists', { projectIds: [], types: [], departments: [], severities: [] }],
    ['an incomplete date range', { startDate }],
  ])('sends an empty query for %s', async (_label, input) => {
    const dispatch = vi.fn();
    axios.get.mockResolvedValueOnce({ data: [] });

    await fetch(input)(dispatch);

    expect(axios.get.mock.calls).toStrictEqual([[url, { params: {} }]]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type, payload: [] }]]);
  });

  it.each([
    ['an HTTP error with response data', serverError, serverPayload],
    ['an HTTP error without response data', bodylessError, bodylessError.message],
    ['a network error', networkError, networkError.message],
    [
      'an unexpected client error',
      new TypeError('Unexpected client failure'),
      'Unexpected client failure',
    ],
  ])('dispatches GET_ERRORS for %s', async (_label, error, payload) => {
    const dispatch = vi.fn();
    axios.get.mockRejectedValueOnce(error);

    await fetch()(dispatch);

    expect(axios.get.mock.calls).toStrictEqual([[url, { params: {} }]]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type: GET_ERRORS, payload }]]);
  });
});

describe('fetchInjuries', () => {
  it.each([
    [
      'a project and date range',
      ['proj1', startDate, endDate],
      { projectId: 'proj1', startDate, endDate },
      injuries,
    ],
    ['a start date across all projects', ['all', startDate], { startDate }, injuries],
    ['an end date without a project', [undefined, undefined, endDate], { endDate }, injuries],
    ['no filters and an empty response', [], {}, []],
  ])(
    'dispatches REQUEST then SUCCESS for %s and returns the Axios response',
    async (_label, args, params, data) => {
      const dispatch = vi.fn();
      const response = { status: 200, data };
      axios.get.mockResolvedValueOnce(response);

      const pending = fetchInjuries(...args)(dispatch);

      expect(dispatch.mock.calls).toStrictEqual([[injuriesRequest]]);
      expect(dispatch).toHaveBeenCalledBefore(axios.get);
      const result = await pending;

      expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.INJURIES, { params }]]);
      expect(dispatch.mock.calls).toStrictEqual([
        [injuriesRequest],
        [{ type: FETCH_INJURIES_SUCCESS, payload: data }],
      ]);
      expect(Object.is(result, response)).toBe(true);
    },
  );

  it.each([
    ['an HTTP error with response data', serverError, 'Invalid date range', 422],
    ['an HTTP error without response data', bodylessError, 'Failed to fetch injury data', 503],
    ['a network error', networkError, 'Failed to fetch injury data', undefined],
    [
      'an unexpected rejection value',
      unexpectedRejection,
      'Failed to fetch injury data',
      undefined,
    ],
  ])('dispatches REQUEST then FAILURE and rethrows %s', async (_label, error, message, status) => {
    const dispatch = vi.fn();
    axios.get.mockRejectedValueOnce(error);

    await expect(fetchInjuries()(dispatch)).rejects.toSatisfy(reason => Object.is(reason, error));

    expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.INJURIES, { params: {} }]]);
    expect(dispatch.mock.calls).toStrictEqual([
      [injuriesRequest],
      [{ type: FETCH_INJURIES_FAILURE, payload: { message, status } }],
    ]);
  });
});

describe('getInjuryData', () => {
  it.each([
    [
      'multiple projects across a date range',
      ['all', startDate, endDate, ['proj1', 'proj2']],
      { projectId: 'proj1,proj2', startDate, endDate },
    ],
    [
      'multiple project IDs ahead of a single ID',
      ['ignored', undefined, undefined, ['proj1', 'proj2']],
      { projectId: 'proj1,proj2' },
    ],
    [
      'a single project with only a start date',
      ['proj1', startDate, null],
      { projectId: 'proj1', startDate },
    ],
    ['all projects with only an end date', ['all', null, endDate], { endDate }],
    [
      'an empty project list with a single ID',
      ['proj1', undefined, undefined, []],
      { projectId: 'proj1' },
    ],
    [
      'a non-array project list with a single ID',
      ['proj1', undefined, undefined, null],
      { projectId: 'proj1' },
    ],
    ['no filters', [], {}],
  ])('returns trend data for %s', async (_label, args, params) => {
    axios.get.mockResolvedValueOnce({ status: 200, data: trend });

    const result = await getInjuryData(...args);

    expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.BM_INJURY_TREND, { params }]]);
    expect(result).toStrictEqual(trend);
  });

  it.each(requestFailures)('propagates %s to the caller', async (_label, error) => {
    axios.get.mockRejectedValueOnce(error);

    await expect(getInjuryData()).rejects.toSatisfy(reason => Object.is(reason, error));

    expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.BM_INJURY_TREND, { params: {} }]]);
  });
});
