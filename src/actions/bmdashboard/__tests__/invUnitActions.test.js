import axios from 'axios';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DELETE_INVENTORY_UNIT_ERROR,
  DELETE_INVENTORY_UNIT_SUCCESS,
  FETCH_BUILDING_MATERIAL_INVENTORY_UNITS,
  POST_BUILDING_MATERIAL_INVENTORY_UNIT,
  RESET_POST_BUILDING_MATERIAL_INVENTORY_UNIT,
} from '~/constants/bmdashboard/inventoryTypeConstants';
import { GET_ERRORS } from '~/constants/errors';
import { ENDPOINTS } from '~/utils/URL';
import {
  addInventoryUnit,
  deleteInvUnit,
  deleteInventoryUnit,
  fetchInvUnits,
  postBuildingInventoryUnit,
  resetPostInvUnitResult,
  setErrors,
  setInvUnits,
  setPostInvUnitResult,
} from '../invUnitActions';

vi.mock('axios', () => ({
  default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() },
}));

vi.mock('react-toastify', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

const unitName = 'm² per sheet';
const unitId = 'unit-42';
const payload = Object.freeze({ unit: unitName });
const savedUnit = { _id: unitId, unit: unitName };
const populatedUnits = [savedUnit];
const timestamp = 1700000000000;

const serverError = {
  response: {
    status: 409,
    data: { error: 'Duplicate unit', message: 'The unit is already in use' },
  },
};
const messageOnlyError = { response: { status: 422, data: { message: 'Invalid unit' } } };
const textBodyError = { response: { status: 409, data: 'The unit is still in use' } };
const bodylessError = { response: { status: 503 } };
const networkError = new Error('Network Error');
const unexpectedRejection = 'Request interrupted';

const requestsWithoutErrorData = [
  ['an HTTP error without response data', bodylessError],
  ['a network error', networkError],
  ['an unexpected rejection value', unexpectedRejection],
];

let dispatch;

beforeEach(() => {
  dispatch = vi.fn(action => (typeof action === 'function' ? action(dispatch) : action));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

async function runThunk(thunk) {
  const result = await thunk(dispatch);
  // fetchInvUnits starts an Axios promise chain without returning it.
  await new Promise(resolve => setTimeout(resolve, 0));
  return result;
}

function expectRefresh(units, precedingActions = []) {
  expect(dispatch).toHaveBeenCalledBefore(axios.get);
  expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.BM_INVENTORY_UNITS]]);
  expect(dispatch.mock.calls).toStrictEqual([
    ...precedingActions.map(action => [action]),
    [expect.any(Function)],
    [{ type: FETCH_BUILDING_MATERIAL_INVENTORY_UNITS, payload: units }],
  ]);
}

describe('inventory unit action creators', () => {
  it('resetPostInvUnitResult returns a type-only action', () => {
    expect(resetPostInvUnitResult()).toStrictEqual({
      type: RESET_POST_BUILDING_MATERIAL_INVENTORY_UNIT,
    });
  });

  const cases = [
    {
      name: 'setPostInvUnitResult',
      create: setPostInvUnitResult,
      type: POST_BUILDING_MATERIAL_INVENTORY_UNIT,
      sample: savedUnit,
      empty: {},
    },
    {
      name: 'setInvUnits',
      create: setInvUnits,
      type: FETCH_BUILDING_MATERIAL_INVENTORY_UNITS,
      sample: populatedUnits,
      empty: [],
    },
    {
      name: 'setErrors',
      create: setErrors,
      type: GET_ERRORS,
      sample: serverError.response.data,
      empty: '',
    },
  ];

  it.each(cases)(
    '$name preserves populated, empty, and nullish inputs',
    ({ create, type, sample, empty }) => {
      for (const value of [sample, empty, null, undefined]) {
        expect(create(value)).toStrictEqual({ type, payload: value });
      }
    },
  );
});

describe('fetchInvUnits', () => {
  it.each([
    ['populated', populatedUnits],
    ['empty', []],
  ])('dispatches the %s response body', async (_label, units) => {
    axios.get.mockResolvedValueOnce({ status: 200, data: units });

    await runThunk(fetchInvUnits());

    expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.BM_INVENTORY_UNITS]]);
    expect(dispatch.mock.calls).toStrictEqual([
      [{ type: FETCH_BUILDING_MATERIAL_INVENTORY_UNITS, payload: units }],
    ]);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it.each([['an HTTP error with response data', serverError], ...requestsWithoutErrorData])(
    'handles %s without publishing a list or showing a toast',
    async (_label, error) => {
      axios.get.mockRejectedValueOnce(error);

      await runThunk(fetchInvUnits());

      expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.BM_INVENTORY_UNITS]]);
      expect(dispatch).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: FETCH_BUILDING_MATERIAL_INVENTORY_UNITS }),
      );
      expect(toast.error).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
    },
  );
});

describe.each([
  {
    name: 'postBuildingInventoryUnit',
    makeThunk: () => postBuildingInventoryUnit(payload),
    method: 'post',
    requestArgs: [ENDPOINTS.BM_INVENTORY_UNITS, payload],
    mutationResponse: { status: 201, data: savedUnit },
    units: populatedUnits,
    successMessage: 'Unit added successfully!',
    successId: `add-unit-${timestamp}`,
    errorId: `add-unit-error-${timestamp}`,
    fallback: 'Failed to add unit. Please try again.',
  },
  {
    name: 'deleteInvUnit',
    makeThunk: () => deleteInvUnit(unitName),
    method: 'delete',
    requestArgs: [ENDPOINTS.BM_INVENTORY_UNITS, { data: { unit: unitName } }],
    mutationResponse: { status: 204 },
    units: [],
    successMessage: 'Unit deleted successfully!',
    successId: `delete-unit-${timestamp}`,
    errorId: `delete-unit-error-${timestamp}`,
    fallback: 'Failed to delete unit. Please try again.',
  },
])(
  '$name',
  ({
    makeThunk,
    method,
    requestArgs,
    mutationResponse,
    units,
    successMessage,
    successId,
    errorId,
    fallback,
  }) => {
    beforeEach(() => {
      vi.spyOn(Date, 'now').mockReturnValue(timestamp);
    });

    it('refreshes the units and shows a success toast after the mutation succeeds', async () => {
      axios[method].mockResolvedValueOnce(mutationResponse);
      axios.get.mockResolvedValueOnce({ status: 200, data: units });

      const pending = runThunk(makeThunk());

      expect(dispatch).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
      await pending;

      expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
      expect(axios[method]).toHaveBeenCalledBefore(dispatch);
      expectRefresh(units);
      expect(axios.get).toHaveBeenCalledBefore(toast.success);
      expect(toast.success.mock.calls).toStrictEqual([[successMessage, { toastId: successId }]]);
      expect(toast.error).not.toHaveBeenCalled();
    });

    it.each([
      ['the server error ahead of its message', serverError, 'Duplicate unit'],
      ['the server message when there is no error field', messageOnlyError, 'Invalid unit'],
      ...requestsWithoutErrorData.map(([label, error]) => [label, error, fallback]),
    ])('shows an error toast for %s', async (_label, error, message) => {
      axios[method].mockRejectedValueOnce(error);

      await runThunk(makeThunk());

      expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
      expect(toast.error.mock.calls).toStrictEqual([[message, { toastId: errorId }]]);
      expect(toast.success).not.toHaveBeenCalled();
      expect(dispatch).not.toHaveBeenCalled();
      expect(axios.get).not.toHaveBeenCalled();
    });
  },
);

describe.each([
  {
    name: 'addInventoryUnit',
    makeThunk: () => addInventoryUnit(payload),
    method: 'post',
    requestArgs: [ENDPOINTS.BM_INVENTORY_UNITS, payload],
    mutationResponse: { status: 201, data: savedUnit },
    units: populatedUnits,
    successAction: { type: POST_BUILDING_MATERIAL_INVENTORY_UNIT, payload: savedUnit },
    successResult: { success: true, data: savedUnit },
    failureAction: error => ({ type: GET_ERRORS, payload: error }),
    fallback: 'Failed to add unit',
  },
  {
    name: 'deleteInventoryUnit',
    makeThunk: () => deleteInventoryUnit(unitId),
    method: 'delete',
    requestArgs: [ENDPOINTS.BM_INVENTORY_UNIT_BY_ID(unitId)],
    mutationResponse: { status: 204 },
    units: [],
    successAction: { type: DELETE_INVENTORY_UNIT_SUCCESS, payload: unitId },
    successResult: { success: true },
    failureAction: (_error, message) => ({ type: DELETE_INVENTORY_UNIT_ERROR, payload: message }),
    fallback: 'Failed to delete unit',
  },
])(
  '$name',
  ({
    makeThunk,
    method,
    requestArgs,
    mutationResponse,
    units,
    successAction,
    successResult,
    failureAction,
    fallback,
  }) => {
    it('dispatches success, refreshes the list, and returns the success result', async () => {
      axios[method].mockResolvedValueOnce(mutationResponse);
      axios.get.mockResolvedValueOnce({ status: 200, data: units });

      const pending = runThunk(makeThunk());

      expect(dispatch).not.toHaveBeenCalled();
      const result = await pending;

      expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
      expect(axios[method]).toHaveBeenCalledBefore(dispatch);
      expectRefresh(units, [successAction]);
      expect(result).toStrictEqual(successResult);
      expect(toast.success).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('keeps the successful mutation result when refreshing the list fails', async () => {
      axios[method].mockResolvedValueOnce(mutationResponse);
      axios.get.mockRejectedValueOnce(networkError);

      const result = await runThunk(makeThunk());

      expect(result).toStrictEqual(successResult);
      expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.BM_INVENTORY_UNITS]]);
      expect(dispatch).toHaveBeenNthCalledWith(1, successAction);
      expect(dispatch).toHaveBeenNthCalledWith(2, expect.any(Function));
      expect(dispatch).not.toHaveBeenCalledWith(
        expect.objectContaining({ type: FETCH_BUILDING_MATERIAL_INVENTORY_UNITS }),
      );
      expect(toast.error).not.toHaveBeenCalled();
    });

    it.each([
      ['an HTTP error with a server message', serverError, 'The unit is already in use'],
      ['an HTTP error with a plain-text response', textBodyError, 'The unit is still in use'],
      ...requestsWithoutErrorData.map(([label, error]) => [label, error, fallback]),
    ])('dispatches and returns a failure for %s', async (_label, error, message) => {
      axios[method].mockRejectedValueOnce(error);

      const result = await runThunk(makeThunk());

      expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
      expect(dispatch.mock.calls).toStrictEqual([[failureAction(error, message)]]);
      expect(result).toStrictEqual({ success: false, error: message });
      expect(axios.get).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
      expect(toast.success).not.toHaveBeenCalled();
    });
  },
);
