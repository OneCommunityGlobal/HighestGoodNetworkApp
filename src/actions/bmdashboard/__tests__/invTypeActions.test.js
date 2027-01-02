import axios from 'axios';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import GET_MATERIAL_TYPES, {
  GET_CONSUMABLE_TYPES,
  GET_EQUIPMENT_TYPES,
  GET_INV_BY_TYPE,
  GET_ITEM_UPDATE_HISTORY,
  GET_REUSABLE_TYPES,
  GET_TOOL_TYPES,
  POST_BUILDING_CONSUMABLE_INVENTORY_TYPE,
  POST_BUILDING_MATERIAL_INVENTORY_TYPE,
  POST_BUILDING_TOOL_INVENTORY_TYPE,
  POST_ERROR_BUILDING_CONSUMABLE_INVENTORY_TYPE,
  POST_ERROR_BUILDING_MATERIAL_INVENTORY_TYPE,
  POST_ERROR_BUILDING_TOOL_INVENTORY_TYPE,
  POST_UPDATE_NAME_AND_UNIT_FAILURE,
  POST_UPDATE_NAME_AND_UNIT_SUCCESS,
  RESET_POST_BUILDING_CONSUMABLE_INVENTORY_TYPE,
  RESET_POST_BUILDING_MATERIAL_INVENTORY_TYPE,
  RESET_POST_BUILDING_TOOL_INVENTORY_TYPE,
} from '~/constants/bmdashboard/inventoryTypeConstants';
import {
  POST_ERROR_TOOLS_LOG,
  POST_TOOLS_LOG,
  RESET_POST_TOOLS_LOG,
} from '~/constants/bmdashboard/toolsConstants';
import { GET_ERRORS } from '~/constants/errors';
import { ENDPOINTS } from '~/utils/URL';
import * as actions from '../invTypeActions';

vi.mock('axios', () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const itemId = 'invtype-17';
const userId = 'user-23';
const timestamp = 1700000000000;
const item = { _id: itemId, name: 'Plywood', unit: 'sheet' };
const inventory = [item];
const history = [{ previousName: 'Wood panel', name: item.name }];
const toolLog = { _id: 'log-12', quantity: 2 };
const serverError = {
  response: { status: 422, data: { error: 'Inventory conflict', message: 'Invalid input' } },
};
const messageOnlyError = { response: { status: 409, data: { message: 'Item already exists' } } };
const bodylessError = { response: { status: 503 } };
const otherRequestFailures = [
  ['a network error', new Error('Network Error')],
  ['an HTTP error without response data', bodylessError],
  ['an unexpected rejection value', 'Unexpected rejection'],
];
const requestFailures = [
  ['an HTTP error with response data', serverError],
  ...otherRequestFailures,
];
const messageFailures = [
  ['the server error ahead of its message', serverError, 'Inventory conflict'],
  ['the server message when there is no error field', messageOnlyError, 'Item already exists'],
  ...otherRequestFailures.map(([label, error]) => [`the fallback for ${label}`, error]),
];

let dispatch;

beforeEach(() => {
  dispatch = vi.fn(action => (typeof action === 'function' ? action(dispatch) : action));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

async function runThunk(thunk, getState = () => ({ auth: { user: { userid: userId } } })) {
  const result = await thunk(dispatch, getState);
  // Some thunks start an Axios promise chain without returning it.
  await new Promise(resolve => setTimeout(resolve, 0));
  return result;
}

function expectRefresh(category, mutationRequest) {
  expect(mutationRequest).toHaveBeenCalledBefore(axios.get);
  expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.BM_INVTYPE_TYPE(category)]]);
  expect(dispatch.mock.calls).toStrictEqual([
    [expect.any(Function)],
    [{ type: GET_INV_BY_TYPE, payload: { type: category, data: inventory } }],
  ]);
}

describe('inventory type action creators', () => {
  const categorizedInventory = { type: 'Materials', data: inventory };
  const emptyCategory = { type: 'Materials', data: [] };
  const serverData = serverError.response.data;
  const payloadCreators = [
    [actions.setConsumableTypes, GET_CONSUMABLE_TYPES, inventory, []],
    [
      actions.setPostErrorBuildingConsumableTypeResult,
      POST_ERROR_BUILDING_CONSUMABLE_INVENTORY_TYPE,
      'Invalid quantity',
      '',
    ],
    [
      actions.setPostErrorBuildingToolTypeResult,
      POST_ERROR_BUILDING_TOOL_INVENTORY_TYPE,
      'Invalid tool',
      '',
    ],
    [actions.setMaterialTypes, GET_MATERIAL_TYPES, inventory, []],
    [actions.setEquipmentTypes, GET_EQUIPMENT_TYPES, inventory, []],
    [actions.setReusableTypes, GET_REUSABLE_TYPES, inventory, []],
    [actions.setToolTypes, GET_TOOL_TYPES, inventory, []],
    [actions.setInvTypesByType, GET_INV_BY_TYPE, categorizedInventory, emptyCategory],
    [actions.setErrors, GET_ERRORS, serverData, {}],
    [actions.setPostBuildingInventoryTypeResult, POST_BUILDING_MATERIAL_INVENTORY_TYPE, item, {}],
    [
      actions.setPostBuildingConsumableTypeResult,
      POST_BUILDING_CONSUMABLE_INVENTORY_TYPE,
      item,
      {},
    ],
    [actions.setPostBuildingToolTypeResult, POST_BUILDING_TOOL_INVENTORY_TYPE, item, {}],
    [
      actions.setPostErrorBuildingInventoryTypeResult,
      POST_ERROR_BUILDING_MATERIAL_INVENTORY_TYPE,
      'Invalid unit',
      '',
    ],
    [actions.setToolsLogResult, POST_TOOLS_LOG, toolLog, {}],
    [actions.setPostErrorToolsLog, POST_ERROR_TOOLS_LOG, serverData, {}],
    [actions.updateNameAndUnitResult, POST_UPDATE_NAME_AND_UNIT_SUCCESS, item, {}],
    [actions.setUpdateNamwAndUnitError, POST_UPDATE_NAME_AND_UNIT_FAILURE, 'Invalid unit', ''],
    [actions.setItemUpdateHistory, GET_ITEM_UPDATE_HISTORY, history, []],
  ];

  for (const [create, type, sample, empty] of payloadCreators) {
    it(`${create.name} preserves populated, empty, and nullish payloads`, () => {
      for (const payload of [sample, empty, null, undefined]) {
        expect(create(payload)).toStrictEqual({ type, payload });
      }
    });
  }

  const resetCreators = [
    [actions.resetPostBuildingInventoryTypeResult, RESET_POST_BUILDING_MATERIAL_INVENTORY_TYPE],
    [actions.resetPostBuildingConsumableTypeResult, RESET_POST_BUILDING_CONSUMABLE_INVENTORY_TYPE],
    [actions.resetPostBuildingToolTypeResult, RESET_POST_BUILDING_TOOL_INVENTORY_TYPE],
    [actions.resetPostToolsLog, RESET_POST_TOOLS_LOG],
  ];

  for (const [create, type] of resetCreators) {
    it(`${create.name} returns a type-only action`, () => {
      expect(create()).toStrictEqual({ type });
    });
  }
});

describe.each([
  [
    'fetchMaterialTypes',
    actions.fetchMaterialTypes,
    ENDPOINTS.BM_MATERIAL_TYPES,
    GET_MATERIAL_TYPES,
    inventory,
  ],
  [
    'fetchEquipmentTypes',
    actions.fetchEquipmentTypes,
    ENDPOINTS.BM_EQUIPMENT_TYPES,
    GET_EQUIPMENT_TYPES,
    inventory,
  ],
  [
    'fetchReusableTypes',
    actions.fetchReusableTypes,
    ENDPOINTS.BM_REUSABLE_TYPES,
    GET_REUSABLE_TYPES,
    inventory,
  ],
  ['fetchToolTypes', actions.fetchToolTypes, ENDPOINTS.BM_TOOL_TYPES, GET_TOOL_TYPES, inventory],
  [
    'fetchConsumableTypes',
    actions.fetchConsumableTypes,
    ENDPOINTS.BM_CONSUMABLE_TYPES,
    GET_CONSUMABLE_TYPES,
    inventory,
  ],
  [
    'fetchItemUpdateHistory',
    () => actions.fetchItemUpdateHistory(itemId),
    ENDPOINTS.BM_ITEM_UPDATE_HISTORY(itemId),
    GET_ITEM_UPDATE_HISTORY,
    history,
  ],
])('%s', (_name, makeThunk, url, type, data) => {
  it.each([
    ['populated', data],
    ['empty', []],
  ])('dispatches the %s response data', async (_label, responseData) => {
    axios.get.mockResolvedValueOnce({ status: 200, data: responseData });

    await runThunk(makeThunk());

    expect(axios.get.mock.calls).toStrictEqual([[url]]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type, payload: responseData }]]);
  });

  it.each(requestFailures)('dispatches GET_ERRORS for %s', async (_label, error) => {
    axios.get.mockRejectedValueOnce(error);

    await runThunk(makeThunk());

    expect(axios.get.mock.calls).toStrictEqual([[url]]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type: GET_ERRORS, payload: error }]]);
  });
});

describe('fetchInvTypeByType', () => {
  it.each([
    ['Materials', inventory],
    ['Consumables', []],
  ])('dispatches the response data under the %s category', async (category, data) => {
    axios.get.mockResolvedValueOnce({ status: 200, data });

    await runThunk(actions.fetchInvTypeByType(category));

    expect(axios.get.mock.calls).toStrictEqual([[ENDPOINTS.BM_INVTYPE_TYPE(category)]]);
    expect(dispatch.mock.calls).toStrictEqual([
      [{ type: GET_INV_BY_TYPE, payload: { type: category, data } }],
    ]);
  });

  it.each(requestFailures)(
    'logs %s without dispatching a refresh result',
    async (_label, error) => {
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
      axios.get.mockRejectedValueOnce(error);

      await runThunk(actions.fetchInvTypeByType('Materials'));

      expect(consoleError.mock.calls).toStrictEqual([['Failed to refresh data:', error]]);
      expect(dispatch).not.toHaveBeenCalled();
    },
  );
});

const changes = Object.freeze({ name: 'Exterior plywood', unit: 'panel' });

describe.each([
  [
    'deleteInvTypeById',
    () => actions.deleteInvTypeById(itemId, 'Materials'),
    'delete',
    [ENDPOINTS.BM_DELETE_INVENTORTY_TYPE_BY_ID(itemId)],
  ],
  [
    'updateInvTypeById',
    () => actions.updateInvTypeById(itemId, changes, 'Materials'),
    'put',
    [ENDPOINTS.BM_UPDATE_INVENTORY_TYPE_BY_ID(itemId), changes],
  ],
])('%s', (_name, makeThunk, method, requestArgs) => {
  it('refreshes the category after a successful request', async () => {
    axios[method].mockResolvedValueOnce({ status: 200, data: item });
    axios.get.mockResolvedValueOnce({ data: inventory });

    await runThunk(makeThunk());

    expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
    expectRefresh('Materials', axios[method]);
  });

  it.each([
    ['server response data', serverError, serverError.response.data],
    ...otherRequestFailures.map(([label, error]) => [label, error, error]),
  ])('dispatches GET_ERRORS with %s', async (_label, error, payload) => {
    axios[method].mockRejectedValueOnce(error);

    await runThunk(makeThunk());

    expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type: GET_ERRORS, payload }]]);
    expect(axios.get).not.toHaveBeenCalled();
  });
});

const creation = { name: 'Plywood', unit: 'sheet' };
const materialChanges = { ...changes, type: 'Material' };
const consumableChanges = { ...changes, type: 'Consumable' };

describe.each([
  {
    name: 'postBuildingInventoryType',
    makeThunk: () => actions.postBuildingInventoryType(creation),
    method: 'post',
    requestArgs: [ENDPOINTS.BM_MATERIAL_TYPE, creation],
    successType: POST_BUILDING_MATERIAL_INVENTORY_TYPE,
    errorType: POST_ERROR_BUILDING_MATERIAL_INVENTORY_TYPE,
  },
  {
    name: 'postBuildingConsumableType',
    makeThunk: () => actions.postBuildingConsumableType(creation),
    method: 'post',
    requestArgs: [ENDPOINTS.BM_CONSUMABLES, creation],
    successType: POST_BUILDING_CONSUMABLE_INVENTORY_TYPE,
    errorType: POST_ERROR_BUILDING_CONSUMABLE_INVENTORY_TYPE,
  },
  {
    name: 'postBuildingToolType',
    makeThunk: () => actions.postBuildingToolType(creation),
    method: 'post',
    requestArgs: [ENDPOINTS.BM_TOOLS, creation],
    successType: POST_BUILDING_TOOL_INVENTORY_TYPE,
    errorType: POST_ERROR_BUILDING_TOOL_INVENTORY_TYPE,
  },
  {
    name: 'updateNameAndUnit for a material',
    makeThunk: () => actions.updateNameAndUnit(itemId, materialChanges),
    method: 'put',
    requestArgs: [`${ENDPOINTS.BM_INVTYPE_TYPE('Materials')}/${itemId}`, materialChanges],
    successType: POST_UPDATE_NAME_AND_UNIT_SUCCESS,
    errorType: POST_UPDATE_NAME_AND_UNIT_FAILURE,
  },
  {
    name: 'updateNameAndUnit for a consumable',
    makeThunk: () => actions.updateNameAndUnit(itemId, consumableChanges),
    method: 'put',
    requestArgs: [`${ENDPOINTS.BM_INVTYPE_TYPE('Consumables')}/${itemId}`, consumableChanges],
    successType: POST_UPDATE_NAME_AND_UNIT_SUCCESS,
    errorType: POST_UPDATE_NAME_AND_UNIT_FAILURE,
  },
])('$name', ({ makeThunk, method, requestArgs, successType, errorType }) => {
  it('dispatches only the success action with the response data', async () => {
    axios[method].mockResolvedValueOnce({ status: 200, data: item });

    await runThunk(makeThunk());

    expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type: successType, payload: item }]]);
  });

  it.each([
    ['JSON-encoded server data', serverError, JSON.stringify(serverError.response.data)],
    [
      'the fallback message when response data is absent',
      bodylessError,
      'Sorry! Some error occurred!',
    ],
  ])('dispatches the failure action with %s', async (_label, error, payload) => {
    axios[method].mockRejectedValueOnce(error);

    await runThunk(makeThunk());

    expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type: errorType, payload }]]);
  });
});

describe('postToolsLog', () => {
  const payload = { toolId: 'tool-8', quantity: 2 };

  it('posts the log and dispatches the response data', async () => {
    axios.post.mockResolvedValueOnce({ status: 201, data: toolLog });

    await runThunk(actions.postToolsLog(payload));

    expect(axios.post.mock.calls).toStrictEqual([[ENDPOINTS.BM_LOG_TOOLS, payload]]);
    expect(dispatch.mock.calls).toStrictEqual([[{ type: POST_TOOLS_LOG, payload: toolLog }]]);
  });

  it.each([
    ['the original error body', serverError, serverError.response.data],
    ['the fallback for an absent body', bodylessError, 'Sorry! Some error occurred!'],
    [
      'the fallback for an empty body',
      { response: { status: 500, data: '' } },
      'Sorry! Some error occurred!',
    ],
  ])('dispatches %s', async (_label, error, errorPayload) => {
    axios.post.mockRejectedValueOnce(error);

    await runThunk(actions.postToolsLog(payload));

    expect(axios.post.mock.calls).toStrictEqual([[ENDPOINTS.BM_LOG_TOOLS, payload]]);
    expect(dispatch.mock.calls).toStrictEqual([
      [{ type: POST_ERROR_TOOLS_LOG, payload: errorPayload }],
    ]);
  });
});

describe('inventory mutations with notifications', () => {
  beforeEach(() => {
    vi.spyOn(Date, 'now').mockReturnValue(timestamp);
  });

  describe.each([
    {
      verb: 'delete',
      method: 'delete',
      makeThunk: () => actions.deleteInvType('Materials', itemId),
      requestArgs: [`${ENDPOINTS.BM_INVTYPE_TYPE('materials')}/${itemId}`],
      successMessage: 'Material deleted successfully!',
      successResult: undefined,
      failureResult: () => undefined,
    },
    {
      verb: 'update',
      method: 'put',
      makeThunk: () => actions.updateInvType('Materials', itemId, changes),
      requestArgs: [`${ENDPOINTS.BM_INVTYPE_TYPE('materials')}/${itemId}`, changes],
      successMessage: 'Material updated successfully!',
      successResult: { success: true },
      failureResult: error => ({ success: false, error }),
    },
  ])(
    '$verb inventory type',
    ({ verb, method, makeThunk, requestArgs, successMessage, successResult, failureResult }) => {
      it('refreshes the category and shows the success notification', async () => {
        axios[method].mockResolvedValueOnce({ status: 200, data: item });
        axios.get.mockResolvedValueOnce({ data: inventory });

        const result = await runThunk(makeThunk());

        expect(result).toStrictEqual(successResult);
        expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
        expectRefresh('Materials', axios[method]);
        expect(dispatch).toHaveBeenCalledBefore(toast.success);
        expect(toast.success.mock.calls).toStrictEqual([
          [successMessage, { toastId: `${verb}-Materials-${timestamp}` }],
        ]);
        expect(toast.error).not.toHaveBeenCalled();
      });

      it.each(messageFailures)('shows %s on failure', async (_label, error, serverMessage) => {
        axios[method].mockRejectedValueOnce(error);
        const message = serverMessage ?? `Failed to ${verb} item. Please try again.`;

        const result = await runThunk(makeThunk());

        expect(result).toStrictEqual(failureResult(message));
        expect(axios[method].mock.calls).toStrictEqual([requestArgs]);
        expect(toast.error.mock.calls).toStrictEqual([
          [message, { toastId: `${verb}-error-Materials-${timestamp}` }],
        ]);
        expect(toast.success).not.toHaveBeenCalled();
        expect(dispatch).not.toHaveBeenCalled();
        expect(axios.get).not.toHaveBeenCalled();
      });
    },
  );

  describe('addInvType', () => {
    const payload = Object.freeze({ name: 'New type', description: 'Used on site' });
    const equipmentWithFuel = Object.freeze({ ...payload, fuel: 'Electric' });
    const requestor = { requestorId: userId };

    it.each([
      ['materials', 'Materials', 'Material', ENDPOINTS.BM_MATERIAL_TYPE, payload, payload],
      ['consumables', 'Consumables', 'Consumable', ENDPOINTS.BM_CONSUMABLES, payload, payload],
      ['tools', 'Tools', 'Tool', ENDPOINTS.BM_TOOLS, payload, payload],
      ['reusables', 'Reusables', 'Reusable', ENDPOINTS.BM_REUSABLES_INVTYPE, payload, payload],
      [
        'equipment with default fuel',
        'Equipments',
        'Equipment',
        ENDPOINTS.BM_EQUIPMENT_INVTYPE,
        payload,
        { ...payload, desc: 'Used on site', fuel: 'Diesel' },
      ],
      [
        'equipment with specified fuel',
        'Equipments',
        'Equipment',
        ENDPOINTS.BM_EQUIPMENT_INVTYPE,
        equipmentWithFuel,
        { ...equipmentWithFuel, desc: 'Used on site' },
      ],
    ])(
      'posts and refreshes %s with the category-specific request body',
      async (_label, category, itemName, url, input, body) => {
        axios.post.mockResolvedValueOnce({ status: 201, data: item });
        axios.get.mockResolvedValueOnce({ data: inventory });

        await runThunk(actions.addInvType(category, input));

        expect(axios.post.mock.calls).toStrictEqual([[url, { ...body, requestor }]]);
        expectRefresh(category, axios.post);
        expect(dispatch).toHaveBeenCalledBefore(toast.success);
        expect(toast.success.mock.calls).toStrictEqual([
          [`${itemName} added successfully!`, { toastId: `add-${category}-${timestamp}` }],
        ]);
        expect(toast.error).not.toHaveBeenCalled();
      },
    );

    it('uses the material endpoint as the fallback category', async () => {
      axios.post.mockRejectedValueOnce(serverError);

      await runThunk(actions.addInvType('Other', payload));

      expect(axios.post.mock.calls).toStrictEqual([
        [ENDPOINTS.BM_MATERIAL_TYPE, { ...payload, requestor }],
      ]);
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('can submit when the auth state has no user', async () => {
      axios.post.mockResolvedValueOnce({ status: 201, data: item });
      axios.get.mockResolvedValueOnce({ data: inventory });

      await runThunk(actions.addInvType('Materials', payload), () => ({ auth: {} }));

      expect(axios.post.mock.calls).toStrictEqual([
        [ENDPOINTS.BM_MATERIAL_TYPE, { ...payload, requestor: { requestorId: undefined } }],
      ]);
      expectRefresh('Materials', axios.post);
    });

    it.each(messageFailures)('shows %s on failure', async (_label, error, serverMessage) => {
      axios.post.mockRejectedValueOnce(error);

      await runThunk(actions.addInvType('Materials', payload));

      expect(axios.post.mock.calls).toStrictEqual([
        [ENDPOINTS.BM_MATERIAL_TYPE, { ...payload, requestor }],
      ]);
      expect(toast.error.mock.calls).toStrictEqual([
        [
          serverMessage ?? 'Failed to add item. Please try again.',
          { toastId: `add-error-Materials-${timestamp}` },
        ],
      ]);
      expect(toast.success).not.toHaveBeenCalled();
      expect(dispatch).not.toHaveBeenCalled();
      expect(axios.get).not.toHaveBeenCalled();
    });
  });
});

describe('deleteInventoryType', () => {
  const category = 'Reusables';
  const url = `${ENDPOINTS.BM_INVTYPE_TYPE(category)}/${itemId}`;

  it('deletes by ID and category, refreshes, and returns success', async () => {
    axios.delete.mockResolvedValueOnce({ status: 204 });
    axios.get.mockResolvedValueOnce({ data: inventory });

    const result = await runThunk(actions.deleteInventoryType(itemId, category));

    expect(result).toStrictEqual({ success: true });
    expect(axios.delete.mock.calls).toStrictEqual([[url]]);
    expectRefresh(category, axios.delete);
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });

  it.each(messageFailures)('returns %s on failure', async (_label, error, serverMessage) => {
    axios.delete.mockRejectedValueOnce(error);

    const result = await runThunk(actions.deleteInventoryType(itemId, category));

    expect(result).toStrictEqual({
      success: false,
      error: serverMessage ?? 'Failed to delete item.',
    });
    expect(axios.delete.mock.calls).toStrictEqual([[url]]);
    expect(dispatch).not.toHaveBeenCalled();
    expect(axios.get).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
