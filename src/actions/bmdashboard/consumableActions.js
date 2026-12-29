import axios from 'axios';
import { toast } from 'react-toastify';
import { GET_ERRORS } from '../../constants/errors';
import { ENDPOINTS } from '~/utils/URL';
import {
  SET_CONSUMABLES,
  POST_UPDATE_CONSUMABLE_START,
  POST_UPDATE_CONSUMABLE_END,
  POST_UPDATE_CONSUMABLE_ERROR,
  UPDATE_CONSUMABLE_STATUS_START,
  UPDATE_CONSUMABLE_STATUS_END,
  UPDATE_CONSUMABLE_STATUS_ERROR,
} from '../../constants/bmdashboard/consumableConstants';

export const setConsumables = payload => {
  return {
    type: SET_CONSUMABLES,
    payload,
  };
};

export const setErrors = payload => {
  return {
    type: GET_ERRORS,
    payload,
  };
};

export const purchaseConsumable = async body => {
  return axios
    .post(ENDPOINTS.BM_CONSUMABLES_PURCHASE, body)
    .then(res => res)
    .catch(err => {
      if (err.response) return err.response;
      if (err.request) return err.request;
      return err.message;
    });
};

export const consumableUpdateStart = itemId => {
  return {
    type: POST_UPDATE_CONSUMABLE_START,
    itemId,
  };
};

export const consumableUpdateEnd = (payload, itemId) => {
  return {
    type: POST_UPDATE_CONSUMABLE_END,
    itemId,
    payload,
  };
};

export const consumableUpdateError = (payload, itemId) => {
  return {
    type: POST_UPDATE_CONSUMABLE_ERROR,
    itemId,
    payload,
  };
};

export const fetchAllConsumables = ({ afterUpdate = false } = {}) => async dispatch => {
  try {
    const res = await axios.get(ENDPOINTS.BM_CONSUMABLES, { skipGlobalErrorToast: afterUpdate });
    dispatch(setConsumables(res.data));
  } catch (error) {
    if (afterUpdate) {
      // A list error replaces the table, including any other form opened during the save.
      toast.warn('Update saved. Reload the page to refresh the consumables list.');
    } else {
      dispatch(setErrors(error));
    }
  }
};

const updateErrorMessage = error => {
  if (!error?.response) return 'Unable to reach the server. Check your connection and try again.';
  const message = error.response.data?.message;
  return typeof message === 'string' && message.trim()
    ? message.trim()
    : 'Failed to update consumable. Please try again.';
};

export const postConsumableUpdate = payload => async dispatch => {
  const itemId = payload.consumable._id;
  dispatch(consumableUpdateStart(itemId));
  let response;
  try {
    response = await axios.post(ENDPOINTS.BM_UPDATE_CONSUMABLES, payload, {
      skipGlobalErrorToast: true,
    });
  } catch (error) {
    const message = updateErrorMessage(error);
    dispatch(consumableUpdateError(message, itemId));
    return { success: false, message };
  }

  dispatch(consumableUpdateEnd(response.data, itemId));
  dispatch(fetchAllConsumables({ afterUpdate: true }));
  return { success: true };
};

export const consumableStatusUpdateStart = () => ({
  type: UPDATE_CONSUMABLE_STATUS_START,
});

export const consumableStatusUpdateEnd = payload => ({
  type: UPDATE_CONSUMABLE_STATUS_END,
  payload,
});

export const consumableStatusUpdateError = payload => ({
  type: UPDATE_CONSUMABLE_STATUS_ERROR,
  payload,
});

export const approveConsumablePurchase = (purchaseId, quantity) => {
  return async dispatch => {
    dispatch(consumableStatusUpdateStart());
    try {
      const res = await axios.post(ENDPOINTS.BM_UPDATE_CONSUMABLE_STATUS, {
        purchaseId,
        status: 'Approved',
        quantity,
      });
      dispatch(consumableStatusUpdateEnd(res.data));
      toast.success('Purchase Approved', { toastId: 'consumableApproveSuccess' });
      dispatch(fetchAllConsumables());
      return res;
    } catch (error) {
      const errorPayload = error.response ? error.response.data : error.message;
      dispatch(consumableStatusUpdateError(errorPayload));
      toast.error('Failed to approve purchase.', { toastId: 'consumableApproveError' });
      return null;
    }
  };
};

export const rejectConsumablePurchase = purchaseId => {
  return async dispatch => {
    dispatch(consumableStatusUpdateStart());
    try {
      const res = await axios.post(ENDPOINTS.BM_UPDATE_CONSUMABLE_STATUS, {
        purchaseId,
        status: 'Rejected',
      });
      dispatch(consumableStatusUpdateEnd(res.data));
      toast.error('Purchase Rejected', { toastId: 'consumableRejectSuccess' });
      dispatch(fetchAllConsumables());
      return res;
    } catch (error) {
      const errorPayload = error.response ? error.response.data : error.message;
      dispatch(consumableStatusUpdateError(errorPayload));
      toast.error('Failed to reject purchase.', { toastId: 'consumableRejectError' });
      return null;
    }
  };
};

export default {
  approveConsumablePurchase,
  rejectConsumablePurchase,
};
