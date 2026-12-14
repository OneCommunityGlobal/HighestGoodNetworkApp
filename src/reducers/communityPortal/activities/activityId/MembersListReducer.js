import {
  MEMBERS_LIST_REQUEST,
  MEMBERS_LIST_REQUEST_SUCCESS,
  MEMBERS_LIST_REQUEST_FAILURE,
} from '../../../../constants/communityPortal/activities/activityId/MembersListConstants';

export const initialState = {
  eventId: null,
  requestId: null,
  event: null,
  loading: false,
  members: [],
  error: null,
};

const isStale = (state, action) =>
  action.eventId !== state.eventId || (action.requestId ?? null) !== state.requestId;

export const MembersListReducer = (state = initialState, action) => {
  switch (action.type) {
    case MEMBERS_LIST_REQUEST:
      return {
        eventId: action.eventId ?? null,
        requestId: action.requestId ?? null,
        event: null,
        loading: true,
        members: [],
        error: null,
      };
    case MEMBERS_LIST_REQUEST_SUCCESS: {
      // Ignore responses from any request other than the latest one, including an
      // older request for the same event that resolves after a newer one.
      if (isStale(state, action)) return state;
      return {
        ...state,
        loading: false,
        event: action.payload?.event ?? null,
        members: action.payload?.members ?? [],
        error: null,
      };
    }
    case MEMBERS_LIST_REQUEST_FAILURE: {
      if (isStale(state, action)) return state;
      return {
        ...state,
        loading: false,
        event: null,
        members: [],
        error: action.payload,
      };
    }
    default:
      return state;
  }
};
