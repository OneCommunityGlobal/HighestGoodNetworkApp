import { ENDPOINTS } from '../../utils/URL';

const testRunner = typeof jest === 'undefined' ? vi : jest;
const http = {
  get: testRunner.fn(),
  post: testRunner.fn(),
  put: testRunner.fn(),
  delete: testRunner.fn(),
  patch: testRunner.fn(),
};
const toast = { success: testRunner.fn(), error: testRunner.fn() };
const collectionUrl = `${ENDPOINTS.APIEndpoint()}/savedFilters`;
const filterId = 'filter-42';
const permissions = Object.freeze(['viewReports', 'manageSavedFilters']);
const requestor = { requestorId: 'user-7', role: 'Owner', permissions };
const signedInState = {
  auth: {
    user: { userid: 'user-7', requestorId: 'legacy-7', role: 'Owner', permissions },
  },
};
const filter = Object.freeze({ _id: filterId, name: 'Blue team', teamCodes: ['BLU'] });
const formData = Object.freeze({
  name: 'Blue team',
  teamCodes: filter.teamCodes,
  requestor: { requestorId: 'from-form' },
});
const input = { id: filterId, data: formData };

const crudRequests = [
  {
    name: 'getSavedFilters',
    creator: 'fetchSavedFilters',
    type: 'FETCH_SAVED_FILTERS',
    method: 'get',
    args: () => [],
    request: () => [collectionUrl],
    response: { status: 200, data: [filter] },
    payloadKey: 'savedFiltersData',
    emptyValue: [],
  },
  {
    name: 'createSavedFilter',
    creator: 'createSavedFilter',
    type: 'CREATE_SAVED_FILTER',
    method: 'post',
    args: ({ data }) => [data],
    request: ({ data }, actor) => [collectionUrl, { ...data, requestor: actor }],
    response: { status: 201, data: filter },
    payloadKey: 'savedFilterData',
    emptyValue: {},
    successMessage: 'Filter saved successfully!',
    fallback: 'Failed to save filter',
  },
  {
    name: 'deleteSavedFilter',
    creator: 'deleteSavedFilter',
    type: 'DELETE_SAVED_FILTER',
    method: 'delete',
    args: ({ id }) => [id],
    request: ({ id }, actor) => [`${collectionUrl}/${id}`, { data: { requestor: actor } }],
    response: { status: 204, data: '' },
    payloadKey: 'filterId',
    emptyValue: '',
    successMessage: 'Filter deleted successfully!',
    fallback: 'Failed to delete filter',
  },
  {
    name: 'updateSavedFilter',
    creator: 'updateSavedFilter',
    type: 'UPDATE_SAVED_FILTER',
    method: 'put',
    args: ({ id, data }) => [id, data],
    request: ({ id, data }, actor) => [`${collectionUrl}/${id}`, { ...data, requestor: actor }],
    response: { status: 200, data: { ...filter, teamCodes: ['GRN'] } },
    payloadKey: 'savedFilterData',
    emptyValue: {},
    successMessage: 'Filter updated successfully!',
    fallback: 'Failed to update filter',
  },
];

const teamCodeRequests = [
  {
    name: 'updateSavedFiltersForTeamCodeChange',
    url: `${collectionUrl}/updateTeamCodes`,
    args: [['BLU', 'BLUE'], 'GRN'],
    payload: { oldTeamCodes: ['BLU', 'BLUE'], newTeamCode: 'GRN' },
    emptyArgs: [[], null],
    emptyPayload: { oldTeamCodes: [], newTeamCode: null },
    fallback: 'Failed to update saved filters for team code change',
  },
  {
    name: 'updateSavedFiltersForIndividualTeamCodeChange',
    url: `${collectionUrl}/updateIndividualTeamCode`,
    args: ['BLU', 'GRN', 'user-9'],
    payload: { oldTeamCode: 'BLU', newTeamCode: 'GRN', userId: 'user-9' },
    emptyArgs: [null, undefined, undefined],
    emptyPayload: { oldTeamCode: null, newTeamCode: undefined, userId: undefined },
    fallback: 'Failed to update saved filters for individual team code change',
  },
];

let actions;
let dispatch;

beforeAll(async () => {
  testRunner.doMock('axios', () => ({ __esModule: true, default: http }));
  testRunner.doMock('react-toastify', () => ({ toast }));
  actions = await import('../savedFilterActions');
});

beforeEach(() => {
  dispatch = testRunner.fn(action => {
    if (typeof action === 'function') return action(dispatch);
    return action;
  });
});

afterEach(() => {
  dispatch.mockReset();
  [...Object.values(http), ...Object.values(toast)].forEach(mock => mock.mockReset());
});

afterAll(() => {
  testRunner.unmock('axios');
  testRunner.unmock('react-toastify');
});

function run(name, args, state = signedInState) {
  return actions[name](...args)(dispatch, () => state);
}

function expectRequest(method, args) {
  expect(http[method].mock.calls).toStrictEqual([args]);
}

function expectLifecycle(type, outcome, payload) {
  expect(dispatch.mock.calls).toStrictEqual([
    [{ type: `${type}_BEGIN` }],
    [{ type: `${type}_${outcome}`, payload }],
  ]);
}

const invalidFilterBody = { message: 'Invalid filter' };
const rejectionCases = [
  [
    'an HTTP rejection with a response body',
    { response: { status: 422, data: invalidFilterBody } },
    422,
    invalidFilterBody,
  ],
  ['an HTTP rejection without a response body', { response: { status: 503 } }, 503, undefined],
  [
    'an HTTP rejection without a status',
    { response: { data: 'Missing status' } },
    undefined,
    'Missing status',
  ],
  ['a network error', new Error('Network unavailable'), 500, undefined],
  ['a string rejection', 'Request aborted', 500, undefined],
];

describe.each(crudRequests)('$creator action creators', spec => {
  const { creator, type, method, response, payloadKey, emptyValue } = spec;
  const value = method === 'delete' ? filterId : response.data;

  it('returns the exact BEGIN action', () => {
    expect(actions[`${creator}Begin`]()).toStrictEqual({ type: `${type}_BEGIN` });
  });

  it.each([[value], [emptyValue], [null], [undefined]])(
    'wraps the success value %j under the expected payload key',
    successValue => {
      expect(actions[`${creator}Success`](successValue)).toStrictEqual({
        type: `${type}_SUCCESS`,
        payload: { [payloadKey]: successValue },
      });
    },
  );

  it.each([new Error('Request failed'), {}, null, undefined])(
    'wraps the error value %j under payload.error',
    error => {
      expect(actions[`${creator}Error`](error)).toStrictEqual({
        type: `${type}_ERROR`,
        payload: { error },
      });
    },
  );
});

describe.each(crudRequests)('$name', spec => {
  const { name, type, method, response, successMessage, fallback, payloadKey } = spec;

  it('dispatches BEGIN, calls Axios, and dispatches SUCCESS with the expected payload', async () => {
    http[method].mockResolvedValueOnce({ ...response, headers: { 'x-request-id': 'example' } });

    await expect(run(name, spec.args(input))).resolves.toStrictEqual(response);
    expectRequest(method, spec.request(input, requestor));
    const value = method === 'delete' ? filterId : response.data;
    expectLifecycle(type, 'SUCCESS', { [payloadKey]: value });
    expect(dispatch.mock.invocationCallOrder[0]).toBeLessThan(http[method].mock.invocationCallOrder[0]);
    expect(http[method].mock.invocationCallOrder[0]).toBeLessThan(dispatch.mock.invocationCallOrder[1]);
    expect(toast.success.mock.calls).toStrictEqual(successMessage ? [[successMessage]] : []);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it.each(rejectionCases)('handles %s', async (_, error, expectedStatus, responseMessage) => {
    http[method].mockRejectedValueOnce(error);

    await expect(run(name, spec.args(input))).resolves.toStrictEqual(expectedStatus);
    expectRequest(method, spec.request(input, requestor));
    expectLifecycle(type, 'ERROR', { error });
    expect(toast.error.mock.calls).toStrictEqual(fallback ? [[responseMessage ?? fallback]] : []);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it.each([null, undefined])('dispatches ERROR and then throws on a %j rejection', async error => {
    http[method].mockRejectedValueOnce(error);

    await expect(run(name, spec.args(input))).rejects.toThrow(TypeError);
    expectLifecycle(type, 'ERROR', { error });
    expect(toast.error).not.toHaveBeenCalled();
  });
});

describe('additional saved-filter responses', () => {
  it.each([[[]], [undefined]])('returns and dispatches the fetched data %j', async data => {
    http.get.mockResolvedValueOnce({ status: 200, data });

    await expect(run('getSavedFilters', [])).resolves.toStrictEqual({ status: 200, data });
    expectLifecycle('FETCH_SAVED_FILTERS', 'SUCCESS', { savedFiltersData: data });
  });
});

describe.each(crudRequests.filter(spec => spec.method !== 'get'))('$name requestor and input handling', spec => {
  const { name, method, response } = spec;

  it('uses the legacy requestorId when userid is empty', async () => {
    const user = { userid: '', requestorId: 'legacy-7', role: 'Manager', permissions: [] };
    http[method].mockResolvedValueOnce(response);

    await expect(run(name, spec.args(input), { auth: { user } })).resolves.toStrictEqual(response);
    expectRequest(
      method,
      spec.request(input, { requestorId: 'legacy-7', role: 'Manager', permissions: [] }),
    );
  });

  it.each([
    ['no auth state and null inputs', {}, { id: null, data: null }],
    [
      'no current user and undefined inputs',
      { auth: { user: null } },
      { id: undefined, data: undefined },
    ],
  ])('forwards the request with %s', async (_, state, missingInput) => {
    http[method].mockResolvedValueOnce(response);

    await expect(run(name, spec.args(missingInput), state)).resolves.toStrictEqual(response);
    expectRequest(
      method,
      spec.request(missingInput, { requestorId: undefined, role: undefined, permissions: undefined }),
    );
    const value = method === 'delete' ? missingInput.id : response.data;
    expectLifecycle(spec.type, 'SUCCESS', { [spec.payloadKey]: value });
  });
});

describe.each(teamCodeRequests)('$name', spec => {
  const { name, url, args, payload, emptyArgs, emptyPayload, fallback } = spec;

  it('refreshes the saved filters after a 200 PATCH response and reports the count', async () => {
    const response = { status: 200, data: { updatedFilters: 2 } };
    const refreshedFilters = [{ ...filter, teamCodes: ['GRN'] }];
    http.patch.mockResolvedValueOnce(response);
    http.get.mockResolvedValueOnce({ status: 200, data: refreshedFilters });

    await expect(run(name, args)).resolves.toStrictEqual(response);
    expectRequest('patch', [url, payload]);
    expectRequest('get', [collectionUrl]);
    await dispatch.mock.results[0].value;
    expect(http.patch.mock.invocationCallOrder[0]).toBeLessThan(http.get.mock.invocationCallOrder[0]);
    expect(dispatch.mock.calls).toStrictEqual([
      [expect.any(Function)],
      [{ type: 'FETCH_SAVED_FILTERS_BEGIN' }],
      [{ type: 'FETCH_SAVED_FILTERS_SUCCESS', payload: { savedFiltersData: refreshedFilters } }],
    ]);
    expect(toast.success.mock.calls).toStrictEqual([
      ['Updated 2 saved filters with new team code.'],
    ]);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('returns a 204 response without a refresh or notification', async () => {
    const response = { status: 204, data: undefined };
    http.patch.mockResolvedValueOnce(response);

    await expect(run(name, emptyArgs)).resolves.toStrictEqual(response);
    expectRequest('patch', [url, emptyPayload]);
    expect(http.get).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('returns a successful PATCH response when the follow-up refresh fails', async () => {
    const response = { status: 200, data: { updatedFilters: 0 } };
    const error = new Error('Refresh failed');
    http.patch.mockResolvedValueOnce(response);
    http.get.mockRejectedValueOnce(error);

    await expect(run(name, args)).resolves.toStrictEqual(response);
    expectRequest('get', [collectionUrl]);
    await dispatch.mock.results[0].value;
    expect(dispatch.mock.calls).toStrictEqual([
      [expect.any(Function)],
      [{ type: 'FETCH_SAVED_FILTERS_BEGIN' }],
      [{ type: 'FETCH_SAVED_FILTERS_ERROR', payload: { error } }],
    ]);
    expect(toast.success.mock.calls).toStrictEqual([
      ['Updated 0 saved filters with new team code.'],
    ]);
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('includes undefined in the success toast when the update count is missing', async () => {
    const response = { status: 200, data: {} };
    http.patch.mockResolvedValueOnce(response);
    http.get.mockResolvedValueOnce({ status: 200, data: [] });

    await expect(run(name, args)).resolves.toStrictEqual(response);
    expect(toast.success.mock.calls).toStrictEqual([
      ['Updated undefined saved filters with new team code.'],
    ]);
  });

  it.each(rejectionCases)(
    'handles %s without starting a refresh',
    async (_, error, expectedStatus, responseMessage) => {
      http.patch.mockRejectedValueOnce(error);

      await expect(run(name, args)).resolves.toStrictEqual(expectedStatus);
      expectRequest('patch', [url, payload]);
      expect(http.get).not.toHaveBeenCalled();
      expect(dispatch).not.toHaveBeenCalled();
      expect(toast.error.mock.calls).toStrictEqual([[responseMessage ?? fallback]]);
      expect(toast.success).not.toHaveBeenCalled();
    },
  );

  it.each([null, undefined])('throws without showing a toast on a %j rejection', async error => {
    http.patch.mockRejectedValueOnce(error);

    await expect(run(name, args)).rejects.toThrow(TypeError);
    expect(dispatch).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
