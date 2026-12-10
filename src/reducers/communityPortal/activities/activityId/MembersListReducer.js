import {
  MEMBERS_LIST_REQUEST,
  MEMBERS_LIST_REQUEST_SUCCESS,
  MEMBERS_LIST_REQUEST_FAILURE,
} from '../../../../constants/communityPortal/activities/activityId/MembersListConstants';

export const initialState = {
  eventId: null,
  event: null,
  loading: false,
  members: [],
  error: null,
};

export const MembersListReducer = (state = initialState, action) => {
  switch (action.type) {
    case MEMBERS_LIST_REQUEST:
      return {
        eventId: action.eventId ?? null,
        event: null,
        loading: true,
        members: [],
        error: null,
      };
    case MEMBERS_LIST_REQUEST_SUCCESS: {
      // Ignore responses for an event the user has already navigated away from.
      if (action.eventId !== state.eventId) return state;
      return {
        ...state,
        loading: false,
        event: action.payload?.event ?? null,
        members: action.payload?.members ?? [],
        error: null,
      };
    }
    case MEMBERS_LIST_REQUEST_FAILURE: {
      if (action.eventId !== state.eventId) return state;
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
