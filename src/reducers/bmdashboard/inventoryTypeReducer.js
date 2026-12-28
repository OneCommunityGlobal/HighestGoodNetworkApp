/* eslint-disable no-param-reassign */
import GET_MATERIAL_TYPES, {
  GET_REUSABLE_TYPES,
  MATERIAL_CATALOG_LOADING,
  MATERIAL_CATALOG_ERROR,
  MATERIAL_CATALOG_ITEM_ADDED,
  GET_EQUIPMENT_TYPES,
  POST_BUILDING_MATERIAL_INVENTORY_TYPE,
  POST_ERROR_BUILDING_MATERIAL_INVENTORY_TYPE,
  RESET_POST_BUILDING_MATERIAL_INVENTORY_TYPE,
  POST_BUILDING_CONSUMABLE_INVENTORY_TYPE,
  POST_ERROR_BUILDING_CONSUMABLE_INVENTORY_TYPE,
  RESET_POST_BUILDING_CONSUMABLE_INVENTORY_TYPE,
  POST_BUILDING_TOOL_INVENTORY_TYPE,
  POST_ERROR_BUILDING_TOOL_INVENTORY_TYPE,
  RESET_POST_BUILDING_TOOL_INVENTORY_TYPE,
  GET_INV_BY_TYPE,
  GET_TOOL_TYPES,
  GET_CONSUMABLE_TYPES,
  POST_UPDATE_NAME_AND_UNIT_SUCCESS,
  POST_UPDATE_NAME_AND_UNIT_FAILURE,
  POST_UPDATE_NAME_AND_UNIT_RESET,
  GET_ITEM_UPDATE_HISTORY,
} from '../../constants/bmdashboard/inventoryTypeConstants';
import {
  POST_TOOLS_LOG,
  POST_ERROR_TOOLS_LOG,
  RESET_POST_TOOLS_LOG,
} from '../../constants/bmdashboard/toolsConstants';

const defaultState = {
  list: [],
  materialCatalog: { items: [], status: 'idle' },
  historyList: [],
  consumablesList: [],
  invTypeList: {
    All: null,
    Materials: null,
    Consumables: null,
    Equipments: null,
    Reusables: null,
    Tools: null,
  },
  postedResult: {
    result: null,
    error: null,
    success: null,
  },
};

// eslint-disable-next-line default-param-last
export const bmInvTypeReducer = (state = defaultState, action) => {
  switch (action.type) {
    case MATERIAL_CATALOG_LOADING:
      return { ...state, materialCatalog: { ...state.materialCatalog, status: 'loading' } };
    case MATERIAL_CATALOG_ERROR:
      return { ...state, materialCatalog: { ...state.materialCatalog, status: 'error' } };
    case GET_MATERIAL_TYPES:
      return {
        ...state,
        list: action.payload,
        materialCatalog: { items: action.payload, status: 'ready' },
      };
    case MATERIAL_CATALOG_ITEM_ADDED: {
      const items = state.materialCatalog.items.filter(item => item._id !== action.payload._id);
      const updated = [...items, action.payload];
      return {
        ...state,
        list: updated,
        materialCatalog: { items: updated, status: 'ready' },
        // These inventory views reuse their cached results on navigation.
        invTypeList: { ...state.invTypeList, All: null, Materials: null },
      };
    }
    case POST_BUILDING_CONSUMABLE_INVENTORY_TYPE:
      return {
        ...state,
        postedResult: {
          result: action.payload,
          success: true,
          error: false,
        },
      };
    case GET_REUSABLE_TYPES:
      state.list = action.payload;
      return {
        ...state,
      };
    case GET_EQUIPMENT_TYPES:
      state.list = action.payload;
      return {
        ...state,
      };
    case GET_TOOL_TYPES:
      state.list = action.payload;
      return {
        ...state,
      };
    case GET_CONSUMABLE_TYPES:
      state.consumablesList = action.payload;
      return {
        ...state,
      };
    case POST_BUILDING_MATERIAL_INVENTORY_TYPE:
      return {
        ...state,
        postedResult: {
          result: action.payload,
          success: true,
          error: false,
        },
      };
    case POST_ERROR_BUILDING_MATERIAL_INVENTORY_TYPE:
      return {
        ...state,
        postedResult: {
          result: action.payload,
          success: false,
          error: true,
        },
      };
    case RESET_POST_BUILDING_MATERIAL_INVENTORY_TYPE:
      return {
        ...state,
        postedResult: {
          result: null,
          success: null,
          error: null,
        },
      };
    case POST_ERROR_BUILDING_CONSUMABLE_INVENTORY_TYPE:
      return {
        ...state,
        postedResult: {
          result: action.payload,
          success: false,
          error: true,
        },
      };
    case RESET_POST_BUILDING_CONSUMABLE_INVENTORY_TYPE:
      return {
        ...state,
        postedResult: {
          result: null,
          success: null,
          error: null,
        },
      };
    case POST_BUILDING_TOOL_INVENTORY_TYPE:
      return {
        ...state,
        postedResult: {
          result: action.payload,
          success: true,
          error: false,
        },
      };
    case POST_ERROR_BUILDING_TOOL_INVENTORY_TYPE:
      return {
        ...state,
        postedResult: {
          result: action.payload,
          success: false,
          error: true,
        },
      };
    case RESET_POST_BUILDING_TOOL_INVENTORY_TYPE:
      return {
        ...state,
        postedResult: {
          result: null,
          success: null,
          error: null,
        },
      };
    case GET_INV_BY_TYPE: {
      state.invTypeList[action.payload.type] = [...action.payload.data];
      return { ...state };
    }
    //
    case POST_TOOLS_LOG:
      return {
        // eslint-disable-next-line no-undef
        ...state,
        postedResult: {
          result: action.payload,
          success: true,
          error: false,
        },
      };
    case POST_ERROR_TOOLS_LOG:
      return {
        // eslint-disable-next-line no-undef
        ...state,
        postedResult: {
          result: action.payload,
          success: false,
          error: true,
        },
      };
    case RESET_POST_TOOLS_LOG:
      return {
        // eslint-disable-next-line no-undef
        ...state,
        postedResult: {
          result: null,
          success: null,
          error: null,
        },
      };
    case POST_UPDATE_NAME_AND_UNIT_SUCCESS:
      return {
        ...state,
        loading: false,
        postedUpdateResult: {
          result: action.payload,
          success: true,
          error: false,
          message: '',
        },
      };

    case POST_UPDATE_NAME_AND_UNIT_FAILURE:
      return {
        ...state,
        loading: false,
        postedUpdateResult: {
          result: null,
          success: false,
          error: true,
          message: action.payload,
        },
      };
    case POST_UPDATE_NAME_AND_UNIT_RESET:
      return {
        ...state,
        postedUpdateResult: {
          result: null,
          success: false,
          error: false,
          message: '',
        },
      };
    case GET_ITEM_UPDATE_HISTORY:
      state.historyList = action.payload;
      return {
        ...state,
      };

    default: {
      return state;
    }
  }
};

export default bmInvTypeReducer;
