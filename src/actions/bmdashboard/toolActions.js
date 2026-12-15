import axios from 'axios';
import { toast } from 'react-toastify';
import { GET_TOOL_BY_ID, GET_TOOLS, GET_TOOL_AVAILABILITY } from '../../constants/bmdashboard/toolsConstants';
import { GET_ERRORS } from '../../constants/errors';
import { ENDPOINTS } from '~/utils/URL';

export const setTools = payload => {
  return {
    type: GET_TOOLS,
    payload,
  };
};

export const setTool = payload => {
  return {
    type: GET_TOOL_BY_ID,
    payload,
  };
};

export const setErrors = payload => {
  return {
    type: GET_ERRORS,
    payload,
  };
};

export const setToolAvailability = payload => ({
  type: GET_TOOL_AVAILABILITY,
  payload,
});

export const fetchTools = () => {
  const url = ENDPOINTS.BM_TOOLS;
  return async dispatch => {
    return axios
      .get(url)
      .then(res => {
        dispatch(setTools(res.data));
      })
      .catch(error => {
        dispatch(setErrors(error));
      });
  };
};

export const fetchToolById = toolId => {
  const url = ENDPOINTS.BM_TOOL_BY_ID(toolId);
  return async dispatch => {
    axios
      .get(url)
      .then(res => {
        dispatch(setTool(res.data));
      })
      .catch(error => {
        dispatch(setErrors(error));
      });
  };
};

export const purchaseTools = async body => {
  return axios
    .post(ENDPOINTS.BM_TOOLS_PURCHASE, body)
    .then(res => res)
    .catch(err => {
      if (err.response) return err.response;
      if (err.request) return err.request;
      return err.message;
    });
};

export const approveToolPurchase = (purchaseId, quantity) => {
  return async dispatch => {
    try {
      const res = await axios.post(ENDPOINTS.BM_UPDATE_TOOL_STATUS, {
        purchaseId,
        status: 'Approved',
        quantity,
      });
      toast.success('Tool purchase approved.', { toastId: 'toolApproveSuccess' });
      dispatch(fetchTools());
      return res;
    } catch (error) {
      dispatch(fetchTools());
      const message = error.response?.data?.message || 'Failed to approve tool purchase.';
      toast.error(message, { toastId: 'toolApproveError' });
      return null;
    }
  };
};

export const rejectToolPurchase = purchaseId => {
  return async dispatch => {
    try {
      const res = await axios.post(ENDPOINTS.BM_UPDATE_TOOL_STATUS, {
        purchaseId,
        status: 'Rejected',
      });
      toast.success('Tool purchase rejected.', { toastId: 'toolRejectSuccess' });
      dispatch(fetchTools());
      return res;
    } catch (error) {
      dispatch(fetchTools());
      const message = error.response?.data?.message || 'Failed to reject tool purchase.';
      toast.error(message, { toastId: 'toolRejectError' });
      return null;
    }
  };
};

export const fetchToolAvailability = (toolId = '', projectId = '') => {
  return async dispatch => {
    try {
      const url = ENDPOINTS.BM_TOOL_AVAILABILITY(toolId, projectId);
      const response = await axios.get(url);
      dispatch(setToolAvailability(response.data));
    } catch (error) {
      // console.error('Error fetching tool availability:', error);
      dispatch(setErrors(error));
    }
  };
};

export const updateTool = async (toolId, body) => {
  return axios
    .put(ENDPOINTS.BM_TOOL_BY_ID(toolId), body)
    .then(res => res)
    .catch(err => {
      if (err.response) return err.response;
      return err.message;
    });
};
