import axios from 'axios';
import { toast } from 'react-toastify';
import {
  FETCH_MATERIAL_COST_CORRELATION_REQUEST,
  FETCH_MATERIAL_COST_CORRELATION_SUCCESS,
  FETCH_MATERIAL_COST_CORRELATION_FAILURE,
  SET_MATERIAL_COST_CORRELATION_PROJECT_FILTER,
  SET_MATERIAL_COST_CORRELATION_MATERIAL_TYPE_FILTER,
  SET_MATERIAL_COST_CORRELATION_DATE_RANGE_FILTER,
  RESET_MATERIAL_COST_CORRELATION_FILTERS,
} from '../../constants/bmdashboard/materialCostCorrelationConstants';
import { ENDPOINTS } from '../../utils/URL';
import logger from '../../services/logService';

// Action Creators
export const fetchMaterialCostCorrelationRequest = () => ({
  type: FETCH_MATERIAL_COST_CORRELATION_REQUEST,
});

export const fetchMaterialCostCorrelationSuccess = payload => ({
  type: FETCH_MATERIAL_COST_CORRELATION_SUCCESS,
  payload,
});

export const fetchMaterialCostCorrelationFailure = error => ({
  type: FETCH_MATERIAL_COST_CORRELATION_FAILURE,
  payload: error,
});

export const setProjectFilter = projectIds => ({
  type: SET_MATERIAL_COST_CORRELATION_PROJECT_FILTER,
  payload: projectIds,
});

export const setMaterialTypeFilter = materialTypeIds => ({
  type: SET_MATERIAL_COST_CORRELATION_MATERIAL_TYPE_FILTER,
  payload: materialTypeIds,
});

export const setDateRangeFilter = (startDate, endDate) => ({
  type: SET_MATERIAL_COST_CORRELATION_DATE_RANGE_FILTER,
  payload: { startDate, endDate },
});

export const resetFilters = () => ({
  type: RESET_MATERIAL_COST_CORRELATION_FILTERS,
});

// Format a picked date as YYYY-MM-DD in the user's local calendar.
// toISOString() would convert to UTC and shift the day for users east of UTC.
export const formatDate = date => {
  if (!date) return null;
  if (typeof date === 'string') return date;
  if (date instanceof Date && !Number.isNaN(date.getTime())) {
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${date.getFullYear()}-${month}-${day}`;
  }
  return null;
};

// Helper function to validate MongoDB ObjectId format
const isValidObjectId = id => {
  if (!id || typeof id !== 'string') return false;
  return /^[0-9a-fA-F]{24}$/.test(id);
};

// Helper function to validate date range
const validateDateRange = (startDate, endDate) => {
  if (!startDate || !endDate) return { valid: true };
  const start = startDate instanceof Date ? startDate : new Date(startDate);
  const end = endDate instanceof Date ? endDate : new Date(endDate);
  if (start > end) {
    return {
      valid: false,
      error: 'Start date cannot be after end date',
    };
  }
  return { valid: true };
};

const extractErrorDetails = (error, projectIds, materialTypeIds, startDate, endDate) => {
  let errorMessage = 'Failed to fetch material cost correlation data';
  let errorType = 'unknown';
  let statusCode = null;

  if (error.response) {
    statusCode = error.response.status;
    errorType = 'server';

    if (statusCode === 401) {
      errorMessage = 'Your session has expired. Please log in again.';
      sessionStorage.setItem(
        'materialCostCorrelationRetryAction',
        JSON.stringify({ projectIds, materialTypeIds, startDate, endDate }),
      );
      setTimeout(() => {
        globalThis.location.href = '/bmdashboard/login';
      }, 2000);
    } else if (statusCode === 403) {
      errorMessage = 'You do not have permission to access this data. Please contact an administrator for BM Portal access.';
      errorType = 'permission';
    } else if (statusCode >= 500) {
      errorMessage = 'Server error. Please try again later or contact support if the issue persists.';
    } else {
      errorMessage =
        error.response.data?.error ||
        error.response.data?.message ||
        `Request failed with status ${statusCode}`;
    }
  } else if (error.request) {
    errorMessage = 'Network error: Unable to connect to server. Please check your internet connection.';
    errorType = 'network';
  } else {
    errorMessage = error.message || errorMessage;
    if (errorMessage.includes('Invalid response')) {
      errorType = 'malformed';
    }
  }

  return { errorMessage, errorType, statusCode };
};

const getAutoClose = errorType =>
  errorType === 'network' || errorType === 'permission' ? false : 5000;
const normalizeIds = ids => {
  if (!Array.isArray(ids)) return [];

  return ids
    .filter(id => typeof id === 'string')
    .map(id => id.trim())
    .filter(id => id !== '' && id.toLowerCase() !== 'all')
    .filter(id => isValidObjectId(id));
};
const validateInputs = (projectIds, materialTypeIds, startDate, endDate, dispatch) => {
  const dateValidation = validateDateRange(startDate, endDate);
  if (!dateValidation.valid) {
    const validationError = dateValidation.error;
    logger.logInfo(
      `[MaterialCostCorrelation] Validation failed: ${validationError} - Start: ${startDate}, End: ${endDate}`,
    );
    toast.warning(validationError, { toastId: 'materialCostCorrelationValidation', autoClose: 5000 });
    dispatch(fetchMaterialCostCorrelationFailure(validationError));
    return false;
  }

  const invalidProjectIds = projectIds?.length > 0 ? projectIds.filter(id => !isValidObjectId(id)) : [];
  const invalidMaterialTypeIds = materialTypeIds?.length > 0 ? materialTypeIds.filter(id => !isValidObjectId(id)) : [];

  if (invalidProjectIds.length > 0 || invalidMaterialTypeIds.length > 0) {
    const validationError = 'Invalid project or material type IDs provided';
    logger.logInfo(
      `[MaterialCostCorrelation] Validation failed: ${validationError} - Invalid Project IDs: ${JSON.stringify(invalidProjectIds)}, Invalid Material Type IDs: ${JSON.stringify(invalidMaterialTypeIds)}`,
    );
    toast.warning(validationError, { toastId: 'materialCostCorrelationValidation', autoClose: 5000 });
    dispatch(fetchMaterialCostCorrelationFailure(validationError));
    return false;
  }

  return true;
};

const buildRequestUrl = (projectIds, materialTypeIds, startDate, endDate) => {
  const params = new URLSearchParams();
  if (projectIds?.length > 0) params.append('projectId', projectIds.join(','));
  if (materialTypeIds?.length > 0) params.append('materialType', materialTypeIds.join(','));
  const formattedStartDate = formatDate(startDate);
  if (formattedStartDate) params.append('startDate', formattedStartDate);
  const formattedEndDate = formatDate(endDate);
  if (formattedEndDate) params.append('endDate', formattedEndDate);
  const queryString = params.toString();
  return queryString
    ? `${ENDPOINTS.BM_MATERIAL_COST_CORRELATION}?${queryString}`
    : ENDPOINTS.BM_MATERIAL_COST_CORRELATION;
};

// Thunk Action for Fetching Data
export const fetchMaterialCostCorrelation = (
  projectIds = [],
  materialTypeIds = [],
  startDate = null,
  endDate = null,
) => async dispatch => {

    const safeProjectIds = normalizeIds(projectIds);
    const safeMaterialTypeIds = normalizeIds(materialTypeIds);
  try {
    if (
      !validateInputs(
        safeProjectIds,
        safeMaterialTypeIds,
        startDate,
        endDate,
        dispatch,
      )
    ) {
      return;
    }

    dispatch(fetchMaterialCostCorrelationRequest());

    const url = buildRequestUrl(
      safeProjectIds,
      safeMaterialTypeIds,
      startDate,
      endDate,
    );
    const response = await axios.get(url);

    if (!response.data) {
      throw new Error('Invalid response: missing data property');
    }

    dispatch(fetchMaterialCostCorrelationSuccess(response.data));
  } catch (error) {
    const { errorMessage, errorType, statusCode } = extractErrorDetails(
      error, safeProjectIds, safeMaterialTypeIds, startDate, endDate,
    );

    logger.logError(
      new Error(
        `[MaterialCostCorrelation] Error - Type: ${errorType}, Status: ${statusCode}, Message: ${errorMessage}`,
      ),
    );

    dispatch(fetchMaterialCostCorrelationFailure(errorMessage));

    toast.error(errorMessage, {
      toastId: `materialCostCorrelationError-${errorType}`,
      autoClose: getAutoClose(errorType),
      position: 'top-right',
      closeOnClick: true,
      pauseOnHover: true,
    });
  }
};