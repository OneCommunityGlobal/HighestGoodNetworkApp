import {
  FETCH_REVIEWS_INSIGHTS_REQUEST,
  FETCH_REVIEWS_INSIGHTS_SUCCESS,
  FETCH_REVIEWS_INSIGHTS_FAILURE,
  FETCH_REVIEWS_INSIGHTS_ABORT,
  RESET_REVIEWS_INSIGHTS_LOADING,
} from '../../constants/prAnalytics/reviewsInsightConstants';

const initialState = {
  loading: false,
  data: null,
  error: null,
  activeRequestId: null,
};

const isStaleRequest = (state, action) =>
  action.meta?.requestId !== undefined && action.meta.requestId !== state.activeRequestId;

const reviewsInsightReducer = (state = initialState, action) => {
  switch (action.type) {
    case FETCH_REVIEWS_INSIGHTS_REQUEST:
      return {
        ...state,
        loading: true,
        error: null,
        activeRequestId: action.meta?.requestId ?? null,
      };
    case FETCH_REVIEWS_INSIGHTS_SUCCESS:
      if (isStaleRequest(state, action)) {
        return state;
      }
      return { ...state, loading: false, data: action.payload, activeRequestId: null };
    case FETCH_REVIEWS_INSIGHTS_FAILURE:
      if (isStaleRequest(state, action)) {
        return state;
      }
      return { ...state, loading: false, error: action.payload, activeRequestId: null };
    case FETCH_REVIEWS_INSIGHTS_ABORT:
      if (isStaleRequest(state, action)) {
        return state;
      }
      return { ...state, loading: false, activeRequestId: null };
    case RESET_REVIEWS_INSIGHTS_LOADING:
      return { ...state, loading: false, error: null, activeRequestId: null };
    default:
      return state;
  }
};

export default reviewsInsightReducer;
