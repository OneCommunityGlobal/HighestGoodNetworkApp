import axios from 'axios';
import { ENDPOINTS } from '../../utils/URL';
import {
  FETCH_REVIEWS_INSIGHTS_REQUEST,
  FETCH_REVIEWS_INSIGHTS_SUCCESS,
  FETCH_REVIEWS_INSIGHTS_FAILURE,
} from '../../constants/prAnalytics/reviewsInsightConstants';

export const fetchReviewsInsights = (queryParams, token, signal) => async dispatch => {
  dispatch({ type: FETCH_REVIEWS_INSIGHTS_REQUEST });

  try {
    const response = await axios.get(`${ENDPOINTS.PR_REVIEWS_INSIGHTS}`, {
      params: queryParams,
      headers: {
        Authorization: `${token}`,
      },
      ...(signal ? { signal } : {}),
    });

    dispatch({
      type: FETCH_REVIEWS_INSIGHTS_SUCCESS,
      payload: response.data,
    });
  } catch (error) {
    // eslint-disable-next-line import/no-named-as-default-member
    if (axios.isCancel?.(error) || error?.name === 'AbortError' || error?.code === 'ERR_CANCELED') {
      return;
    }
    dispatch({
      type: FETCH_REVIEWS_INSIGHTS_FAILURE,
      payload:
        error.response?.data?.message ||
        error.response?.data?.error ||
        'Failed to fetch reviews insights',
    });
  }
};