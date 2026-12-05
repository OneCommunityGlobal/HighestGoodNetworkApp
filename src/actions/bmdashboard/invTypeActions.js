import axios from 'axios';
import { toast } from 'react-toastify';
import GET_MATERIAL_TYPES, {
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
  GET_REUSABLE_TYPES,
  MATERIAL_CATALOG_LOADING,
  MATERIAL_CATALOG_ERROR,
  MATERIAL_CATALOG_ITEM_ADDED,
  GET_EQUIPMENT_TYPES,
  ADD_INVENTORY_TYPE_SUCCESS,
  ADD_INVENTORY_TYPE_ERROR,
  UPDATE_INVENTORY_TYPE_SUCCESS,
  UPDATE_INVENTORY_TYPE_ERROR,
  DELETE_INVENTORY_TYPE_SUCCESS,
  DELETE_INVENTORY_TYPE_ERROR,
  POST_UPDATE_NAME_AND_UNIT_SUCCESS,
  POST_UPDATE_NAME_AND_UNIT_FAILURE,
  GET_ITEM_UPDATE_HISTORY
} from '../../constants/bmdashboard/inventoryTypeConstants';
import {
  POST_TOOLS_LOG,
  POST_ERROR_TOOLS_LOG,
  RESET_POST_TOOLS_LOG,
} from '../../constants/bmdashboard/toolsConstants';
import { GET_ERRORS } from '../../constants/errors';
import { ENDPOINTS } from '~/utils/URL';

export const setConsumableTypes = payload => {
  return {
    type: GET_CONSUMABLE_TYPES,
    payload,
  };
};

export const setPostErrorBuildingConsumableTypeResult = payload => {
  return {
    type: POST_ERROR_BUILDING_CONSUMABLE_INVENTORY_TYPE,
    payload,
  };
};

export const setPostErrorBuildingToolTypeResult = payload => {
  return {
    type: POST_ERROR_BUILDING_TOOL_INVENTORY_TYPE,
    payload,
  };
};

export const resetPostBuildingInventoryTypeResult = () => {
  return {
    type: RESET_POST_BUILDING_MATERIAL_INVENTORY_TYPE,
  };
};

export const resetPostBuildingConsumableTypeResult = () => {
  return {
    type: RESET_POST_BUILDING_CONSUMABLE_INVENTORY_TYPE,
  };
};

export const resetPostBuildingToolTypeResult = () => {
  return {
    type: RESET_POST_BUILDING_TOOL_INVENTORY_TYPE,
  };
};

export const setMaterialTypes = payload => {
  return {
    type: GET_MATERIAL_TYPES,
    payload,
  };
};

export const setEquipmentTypes = payload => {
  return {
    type: GET_EQUIPMENT_TYPES,
    payload,
  };
};

export const setReusableTypes = payload => {
  return {
    type: GET_REUSABLE_TYPES,
    payload,
  };
};

export const setToolTypes = payload => {
  return {
    type: GET_TOOL_TYPES,
    payload,
  };
};

export const setInvTypesByType = payload => {
  return {
    type: GET_INV_BY_TYPE,
    payload,
  };
};

export const setErrors = payload => {
  return {
    type: GET_ERRORS,
    payload,
  };
};

export const setPostBuildingInventoryTypeResult = payload => {
  return {
    type: POST_BUILDING_MATERIAL_INVENTORY_TYPE,
    payload,
  };
};

export const setPostBuildingConsumableTypeResult = payload => {
  return {
    type: POST_BUILDING_CONSUMABLE_INVENTORY_TYPE,
    payload,
  };
};

export const setPostBuildingToolTypeResult = payload => {
  return {
    type: POST_BUILDING_TOOL_INVENTORY_TYPE,
    payload,
  };
};

export const setPostErrorBuildingInventoryTypeResult = payload => {
  return {
    type: POST_ERROR_BUILDING_MATERIAL_INVENTORY_TYPE,
    payload,
  };
};

export const deleteInvTypeById = (id, category) => {
  return async dispatch => {
    try {
      await axios.delete(ENDPOINTS.BM_DELETE_INVENTORTY_TYPE_BY_ID(id));
      dispatch(fetchInvTypeByType(category));
      return { success: true };
    } catch (err) {
      const data = err.response?.data;
      const message = data?.error || data?.message;
      const error =
        typeof message === 'string' && message.trim() ? message : 'Failed to delete item';
      return { success: false, error };
    }
  };
};

export const fetchMaterialTypes = ({ reportError = true } = {}) => async dispatch => {
  dispatch({ type: MATERIAL_CATALOG_LOADING });
  try {
    const { data } = await axios.get(ENDPOINTS.BM_MATERIAL_TYPES);
    dispatch(setMaterialTypes(data));
  } catch (err) {
    dispatch({ type: MATERIAL_CATALOG_ERROR });
    if (reportError) dispatch(setErrors(err));
  }
};

export const fetchEquipmentTypes = () => {
  return async dispatch => {
    axios
      .get(ENDPOINTS.BM_EQUIPMENT_TYPES)
      .then(res => {
        dispatch(setEquipmentTypes(res.data));
      })
      .catch(err => {
        dispatch(setErrors(err));
      });
  };
};

export const fetchReusableTypes = () => {
  return async dispatch => {
    axios
      .get(ENDPOINTS.BM_REUSABLE_TYPES)
      .then(res => {
        dispatch(setReusableTypes(res.data));
      })
      .catch(err => {
        dispatch(setErrors(err));
      });
  };
};

export const fetchToolTypes = () => {
  return async dispatch => {
    axios
      .get(ENDPOINTS.BM_TOOL_TYPES)
      .then(res => {
        dispatch(setToolTypes(res.data));
      })
      .catch(err => {
        dispatch(setErrors(err));
      });
  };
};

export const fetchInvTypeByType = type => {
  const url = ENDPOINTS.BM_INVTYPE_TYPE(type);
  return async dispatch => {
    axios
      .get(url)
      .then(res => {
        dispatch(setInvTypesByType({ type, data: res.data }));
      })
      .catch(err => {
        console.error('Failed to refresh data:', err);
      });
  };
};

export const updateInvTypeById = (id, payload, category) => {
  return async dispatch => {
    try {
      await axios.put(
        ENDPOINTS.BM_UPDATE_INVENTORY_TYPE_BY_ID(id),
        payload
      );

      dispatch(fetchInvTypeByType(category));
    } catch (err) {
      dispatch(setErrors(err.response?.data || err));
    }
  };
};

export const postBuildingConsumableType = payload => {
  return async dispatch => {
    axios
      .post(ENDPOINTS.BM_CONSUMABLES, payload)
      .then(res => {
        dispatch(setPostBuildingConsumableTypeResult(res.data));
      })
      .catch(err => {
        dispatch(
          setPostErrorBuildingConsumableTypeResult(
            JSON.stringify(err.response.data) || 'Sorry! Some error occurred!',
          ),
        );
      });
  };
};

export const postBuildingToolType = payload => {
  return async dispatch => {
    axios
      .post(ENDPOINTS.BM_TOOLS, payload)
      .then(res => {
        dispatch(setPostBuildingToolTypeResult(res.data));
      })
      .catch(err => {
        dispatch(
          setPostErrorBuildingToolTypeResult(
            JSON.stringify(err.response.data) || 'Sorry! Some error occurred!',
          ),
        );
      });
  };
};

export const postBuildingInventoryType = (payload, { publishResult = true } = {}) => {
  return async dispatch => {
    try {
      const { data } = await axios.post(ENDPOINTS.BM_MATERIAL_TYPE, payload);
      if (publishResult) dispatch(setPostBuildingInventoryTypeResult(data));
      else dispatch({ type: MATERIAL_CATALOG_ITEM_ADDED, payload: data });
      return { material: data };
    } catch (err) {
      const data = err.response?.data;
      const message = typeof data === 'string' ? data : data?.message || data?.error;
      const error =
        (typeof message === 'string' && message) ||
        (err.response
          ? 'Could not create the material type. Please try again.'
          : 'Unable to reach the server. Check your connection and try again.');
      if (publishResult) dispatch(setPostErrorBuildingInventoryTypeResult(error));
      return { error, status: err.response?.status };
    }
  };
};

export const fetchConsumableTypes = () => {
  return async dispatch => {
    axios
      .get(ENDPOINTS.BM_CONSUMABLE_TYPES)
      .then(res => {
        dispatch(setConsumableTypes(res.data));
      })
      .catch(err => {
        dispatch(setErrors(err));
      });
  };
};

export const postToolsLog = payload => {
  return async dispatch => {
    axios
      .post(ENDPOINTS.BM_LOG_TOOLS, payload)
      .then(res => {
        dispatch(setToolsLogResult(res.data));
      })
      .catch(err => {
        dispatch(
          setPostErrorToolsLog(err.response.data || 'Sorry! Some error occurred!'),
        );
      });
  };
};

export const setToolsLogResult = payload => {
  return {
    type: POST_TOOLS_LOG,
    payload,
  };
};

export const setPostErrorToolsLog = payload => {
  return {
    type: POST_ERROR_TOOLS_LOG,
    payload,
  };
};

export const resetPostToolsLog = () => {
  return {
    type: RESET_POST_TOOLS_LOG,
  };
};

export const deleteInvType = (type, invtypeId) => {
  return async dispatch => {
    const toastId = `delete-${type}-${Date.now()}`;
    try {
      await axios.delete(`${ENDPOINTS.BM_INVTYPE_TYPE(type.toLowerCase())}/${invtypeId}`);
      // Refresh the data after successful deletion
      dispatch(fetchInvTypeByType(type));
      toast.success(`${type.slice(0, -1)} deleted successfully!`, { toastId });
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.response?.data?.message || 'Failed to delete item. Please try again.';
      toast.error(errorMessage, { toastId: `delete-error-${type}-${Date.now()}` });
    }
  };
};

export const updateInvType = (type, invtypeId, payload) => {
  return async dispatch => {
    const toastId = `update-${type}-${Date.now()}`;
    try {
      await axios.put(`${ENDPOINTS.BM_INVTYPE_TYPE(type.toLowerCase())}/${invtypeId}`, payload);
      // Refresh the data after successful update
      dispatch(fetchInvTypeByType(type));
      toast.success(`${type.slice(0, -1)} updated successfully!`, { toastId });
      return { success: true };
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.response?.data?.message || 'Failed to update item. Please try again.';
      toast.error(errorMessage, { toastId: `update-error-${type}-${Date.now()}` });
      return { success: false, error: errorMessage };
    }
  };
};

export const addInvType = (type, payload) => {
  let endpoint;
  switch (type) {
    case 'Materials':
      endpoint = ENDPOINTS.BM_MATERIAL_TYPE;
      break;
    case 'Consumables':
      endpoint = ENDPOINTS.BM_CONSUMABLES;
      break;
    case 'Tools':
      endpoint = ENDPOINTS.BM_TOOLS;
      break;
    case 'Equipments':
      endpoint = ENDPOINTS.BM_EQUIPMENT_INVTYPE;
      break;
    case 'Reusables':
      endpoint = ENDPOINTS.BM_REUSABLES_INVTYPE;
      break;
    default:
      endpoint = ENDPOINTS.BM_MATERIAL_TYPE;
  }

  return async (dispatch, getState) => {
    const toastId = `add-${type}-${Date.now()}`;
    const { auth } = getState();
    const requestorId = auth.user?.userid;

    const body = { ...payload, requestor: { requestorId } };

    if (type === 'Equipments') {
      body.desc = body.description;
      body.fuel = body.fuel || 'Diesel';
    }

    try {
      await axios.post(endpoint, body);
      dispatch(fetchInvTypeByType(type));
      toast.success(`${type.slice(0, -1)} added successfully!`, { toastId });
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.response?.data?.message || 'Failed to add item. Please try again.';
      toast.error(errorMessage, { toastId: `add-error-${type}-${Date.now()}` });
    }
  };
};

/**
 * Delete an inventory type by ID and category.
 * Used by DeleteInvTypeModal (param order: typeId, category).
 */
export const deleteInventoryType = (invtypeId, category) => {
  return async dispatch => {
    try {
      await axios.delete(`${ENDPOINTS.BM_INVTYPE_TYPE(category)}/${invtypeId}`);
      dispatch(fetchInvTypeByType(category));
      return { success: true };
    } catch (err) {
      const errorMessage = err.response?.data?.error || err.response?.data?.message || 'Failed to delete item.';
      return { success: false, error: errorMessage };
    }
  };
};
export const updateNameAndUnitResult = payload =>{
  return{
    type : POST_UPDATE_NAME_AND_UNIT_SUCCESS,
    payload
  }
};
export const setUpdateNamwAndUnitError = payload => {
  return {
    type: POST_UPDATE_NAME_AND_UNIT_FAILURE,
    payload
  }
}
export const updateNameAndUnit = (id,payload) => {
  return async dispatch => {
    const updateType = payload.type === 'Material' ? 'Materials' : 'Consumables';
    axios
      .put(`${ENDPOINTS.BM_INVTYPE_TYPE(updateType)}/${id}`, payload)
      .then(res => {
        dispatch(updateNameAndUnitResult(res.data));
      })
      .catch(err => {
        dispatch(
         setUpdateNamwAndUnitError(JSON.stringify(err.response.data) || 'Sorry! Some error occurred!',
          ),
        );
      });
     };
};
export const setItemUpdateHistory = payload =>{
  return{
    type: GET_ITEM_UPDATE_HISTORY,
    payload
  }
}
export const fetchItemUpdateHistory = (id) => {
  return async dispatch => {
    axios
      .get(ENDPOINTS.BM_ITEM_UPDATE_HISTORY(id))
      .then(res => {
        dispatch(setItemUpdateHistory(res.data));
      })
      .catch(err => {
        dispatch(setErrors(err));
      });
  };
};
