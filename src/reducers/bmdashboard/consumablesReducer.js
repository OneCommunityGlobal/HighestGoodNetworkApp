import {
  SET_CONSUMABLES,
  POST_UPDATE_CONSUMABLE_START,
  POST_UPDATE_CONSUMABLE_END,
  POST_UPDATE_CONSUMABLE_ERROR,
  UPDATE_CONSUMABLE_STATUS_START,
  UPDATE_CONSUMABLE_STATUS_END,
  UPDATE_CONSUMABLE_STATUS_ERROR,
} from '../../constants/bmdashboard/consumableConstants';

const defaultState = {
  consumableslist: [],
  pendingUpdateIds: [],
  updateConsumables: {
    loading: false,
    result: null,
    error: undefined,
  },
  updateConsumablesBulk: {
    loading: false,
    result: null,
    error: undefined,
  },
  updateConsumableStatus: {
    loading: false,
    result: null,
    error: undefined,
  },
};

// eslint-disable-next-line import/prefer-default-export, default-param-last
export const consumablesReducer = (consumables = defaultState, action) => {
  switch (action.type) {
    case SET_CONSUMABLES:
      return {
        ...consumables,
        consumableslist: action.payload,
        updateConsumablesBulk: { ...defaultState.updateConsumablesBulk },
      };
    case POST_UPDATE_CONSUMABLE_START:
      return {
        ...consumables,
        pendingUpdateIds: [...consumables.pendingUpdateIds, action.itemId],
        updateConsumables: { loading: true },
      };
    case POST_UPDATE_CONSUMABLE_END:
    case POST_UPDATE_CONSUMABLE_ERROR: {
      const pendingUpdateIds = consumables.pendingUpdateIds.filter(id => id !== action.itemId);
      return {
        ...consumables,
        pendingUpdateIds,
        updateConsumables: {
          result: action.payload,
          loading: pendingUpdateIds.length > 0,
          error: action.type === POST_UPDATE_CONSUMABLE_ERROR,
        },
      };
    }
    case UPDATE_CONSUMABLE_STATUS_START: {
      // eslint-disable-next-line no-param-reassign
      consumables.updateConsumableStatus = { loading: true, result: null, error: undefined };
      return { ...consumables };
    }
    case UPDATE_CONSUMABLE_STATUS_END: {
      // eslint-disable-next-line no-param-reassign
      consumables.updateConsumableStatus = {
        loading: false,
        result: action.payload,
        error: false,
      };
      return { ...consumables };
    }
    case UPDATE_CONSUMABLE_STATUS_ERROR: {
      // eslint-disable-next-line no-param-reassign
      consumables.updateConsumableStatus = {
        loading: false,
        result: action.payload,
        error: true,
      };
      return { ...consumables };
    }
    default:
      return consumables;
  }
};
