import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import {
  FETCH_UNIT_DETAILS_REQUEST,
  FETCH_UNIT_DETAILS_SUCCESS,
  FETCH_UNIT_DETAILS_FAILURE,
  SUBMIT_BID_REQUEST,
  SUBMIT_BID_SUCCESS,
  SUBMIT_BID_FAILURE,
  NOTIFICATION_SUCCESS,
} from '../../constants/lbdashboard/bidOverviewConstants';

const HTTP_UNAUTHORIZED = 401;

const getErrorMessage = (error, fallback) => {
  if (!error.response) {
    return 'Unable to reach the server. Please check your connection and try again.';
  }
  if (error.response.status === HTTP_UNAUTHORIZED) {
    return 'Your session has expired. Please log in again.';
  }
  return error.response.data?.message || error.response.data?.error || fallback;
};

export const fetchUnitDetails = listingId => async dispatch => {
  dispatch({ type: FETCH_UNIT_DETAILS_REQUEST });
  try {
    const { data } = await axios.get(ENDPOINTS.LB_BID_OVERVIEW(listingId));
    dispatch({ type: FETCH_UNIT_DETAILS_SUCCESS, payload: data });
    return data;
  } catch (error) {
    dispatch({
      type: FETCH_UNIT_DETAILS_FAILURE,
      payload: getErrorMessage(error, 'Unable to load this property.'),
    });
    return null;
  }
};

// Resolves to the API response when the bid was saved, or null when it was not.
export const submitBid = (listingId, bidData) => async dispatch => {
  dispatch({ type: SUBMIT_BID_REQUEST });
  try {
    const { data } = await axios.post(ENDPOINTS.LB_SUBMIT_BID(listingId), bidData);
    dispatch({ type: SUBMIT_BID_SUCCESS, payload: data.bid });
    if (data.notifications) {
      dispatch({ type: NOTIFICATION_SUCCESS, payload: data.notifications });
    }
    return data;
  } catch (error) {
    dispatch({
      type: SUBMIT_BID_FAILURE,
      payload: getErrorMessage(error, 'Unable to submit your bid. Please try again.'),
    });
    return null;
  }
};
