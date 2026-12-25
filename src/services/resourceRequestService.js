import axios from 'axios';
import { ENDPOINTS } from '../utils/URL';

/**
 * Get the authenticated educator's own resource requests.
 * The backend's global auth middleware attaches `requestor` from the JWT Authorization
 * header on every request, so nothing needs to be sent manually - and a GET's body
 * wouldn't reach the server anyway, since XHR strips it per spec.
 * @returns {Promise} Response containing the educator's requests
 */
export const getEducatorResourceRequests = async () => {
  try {
    const response = await axios.get(ENDPOINTS.EDUCATOR_RESOURCE_REQUESTS());
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch resource requests', { cause: error });
  }
};

/**
 * Submit a new resource request as an educator.
 * @param {string} title - Request title
 * @param {string} details - Request details
 * @returns {Promise} Response containing the created request
 */
export const createResourceRequest = async (title, details) => {
  try {
    const response = await axios.post(ENDPOINTS.EDUCATOR_RESOURCE_REQUESTS(), {
      request_title: title,
      request_details: details,
    });
    return response.data;
  } catch (error) {
    const message = error.response?.data?.errors?.[0]?.message || error.response?.data;
    throw new Error(typeof message === 'string' ? message : 'Failed to submit resource request');
  }
};

/**
 * Get all resource requests for the PM dashboard.
 * @returns {Promise} Response containing all requests
 */
export const getPMResourceRequests = async () => {
  try {
    const response = await axios.get(ENDPOINTS.PM_RESOURCE_REQUESTS());
    return response.data;
  } catch (error) {
    throw new Error('Failed to fetch resource requests', { cause: error });
  }
};

/**
 * Approve or deny a resource request as a PM.
 * @param {string} requestId - The resource request's ID
 * @param {'approved'|'denied'} status - The new status
 * @returns {Promise} Response containing the updated request
 */
export const updatePMResourceRequestStatus = async (requestId, status) => {
  try {
    const response = await axios.put(ENDPOINTS.PM_RESOURCE_REQUEST_STATUS(requestId), { status });
    return response.data;
  } catch (error) {
    throw new Error('Failed to update resource request', { cause: error });
  }
};
