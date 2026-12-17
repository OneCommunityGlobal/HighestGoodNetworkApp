import axios from 'axios';
import { ENDPOINTS } from '../../utils/URL';
import {
  FETCH_REVIEWS_INSIGHTS_REQUEST,
  FETCH_REVIEWS_INSIGHTS_SUCCESS,
  FETCH_REVIEWS_INSIGHTS_FAILURE,
  FETCH_REVIEWS_INSIGHTS_ABORT,
  RESET_REVIEWS_INSIGHTS_LOADING,
} from '../../constants/prAnalytics/reviewsInsightConstants';

let nextRequestId = 0;

export const resetReviewsInsightsLoading = () => ({
  type: RESET_REVIEWS_INSIGHTS_LOADING,
});

export const fetchReviewsInsights = (queryParams, token, signal) => async dispatch => {
  nextRequestId += 1;
  const requestId = nextRequestId;
  dispatch({ type: FETCH_REVIEWS_INSIGHTS_REQUEST, meta: { requestId } });

  try {
    const response = await axios.get(`${ENDPOINTS.PR_REVIEWS_INSIGHTS}`, {
      params: queryParams,
      headers: {
        Authorization: `${token}`,
      },
      ...(signal ? { signal } : {}),
    });

    if (signal?.aborted) {
      dispatch({ type: FETCH_REVIEWS_INSIGHTS_ABORT, meta: { requestId } });
      return;
    }

    dispatch({
      type: FETCH_REVIEWS_INSIGHTS_SUCCESS,
      payload: response.data,
      meta: { requestId },
    });
  } catch (error) {
    // eslint-disable-next-line import/no-named-as-default-member
    if (axios.isCancel?.(error) || error?.name === 'AbortError' || error?.code === 'ERR_CANCELED') {
      dispatch({ type: FETCH_REVIEWS_INSIGHTS_ABORT, meta: { requestId } });
      return;
    }
    dispatch({
      type: FETCH_REVIEWS_INSIGHTS_FAILURE,
      payload:
        error.response?.data?.message ||
        error.response?.data?.error ||
        'Failed to fetch reviews insights',
      meta: { requestId },
    });
  }
};