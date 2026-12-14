import { MembersListReducer, initialState } from '../MembersListReducer';
import {
  MEMBERS_LIST_REQUEST,
  MEMBERS_LIST_REQUEST_FAILURE,
  MEMBERS_LIST_REQUEST_SUCCESS,
} from '../../../../../constants/communityPortal/activities/activityId/MembersListConstants';

const members = [{ key: 'r1', userId: 'u1', name: 'Alex', role: 'Participant' }];
const event = { id: 'e1', maxAttendees: 10, currentAttendees: 1, waitlistCount: 0 };

describe('MembersListReducer', () => {
  it('returns the initial state', () => {
    expect(MembersListReducer(undefined, { type: '@@INIT' })).toEqual(initialState);
  });

  it('clears previous members and tracks the requested event', () => {
    const prev = { ...initialState, eventId: 'old', members, event };
    expect(
      MembersListReducer(prev, { type: MEMBERS_LIST_REQUEST, eventId: 'e1', requestId: 1 }),
    ).toEqual({
      eventId: 'e1',
      requestId: 1,
      event: null,
      loading: true,
      members: [],
      error: null,
    });
  });

  it('stores members and event summary on success', () => {
    const state = MembersListReducer(initialState, {
      type: MEMBERS_LIST_REQUEST,
      eventId: 'e1',
      requestId: 1,
    });
    const next = MembersListReducer(state, {
      type: MEMBERS_LIST_REQUEST_SUCCESS,
      eventId: 'e1',
      requestId: 1,
      payload: { members, event },
    });
    expect(next).toEqual({
      eventId: 'e1',
      requestId: 1,
      event,
      loading: false,
      members,
      error: null,
    });
  });

  it('stores the error on failure', () => {
    const state = MembersListReducer(initialState, {
      type: MEMBERS_LIST_REQUEST,
      eventId: 'e1',
      requestId: 1,
    });
    const next = MembersListReducer(state, {
      type: MEMBERS_LIST_REQUEST_FAILURE,
      eventId: 'e1',
      requestId: 1,
      payload: 'Event not found',
    });
    expect(next).toMatchObject({ loading: false, members: [], error: 'Event not found' });
  });

  it('ignores responses for an event that is no longer selected', () => {
    const state = MembersListReducer(initialState, {
      type: MEMBERS_LIST_REQUEST,
      eventId: 'e2',
      requestId: 2,
    });
    expect(
      MembersListReducer(state, {
        type: MEMBERS_LIST_REQUEST_SUCCESS,
        eventId: 'e1',
        payload: { members, event },
      }),
    ).toBe(state);
    expect(
      MembersListReducer(state, {
        type: MEMBERS_LIST_REQUEST_FAILURE,
        eventId: 'e1',
        payload: 'boom',
      }),
    ).toBe(state);
  });

  it('ignores an older response for the same event after it is reselected (A -> B -> A)', () => {
    let state = MembersListReducer(initialState, {
      type: MEMBERS_LIST_REQUEST,
      eventId: 'a',
      requestId: 1,
    });
    state = MembersListReducer(state, { type: MEMBERS_LIST_REQUEST, eventId: 'b', requestId: 2 });
    state = MembersListReducer(state, { type: MEMBERS_LIST_REQUEST, eventId: 'a', requestId: 3 });
    const fresh = [{ key: 'r9', userId: 'u9', name: 'Fresh', role: 'Participant' }];
    state = MembersListReducer(state, {
      type: MEMBERS_LIST_REQUEST_SUCCESS,
      eventId: 'a',
      requestId: 3,
      payload: { members: fresh, event },
    });

    expect(
      MembersListReducer(state, {
        type: MEMBERS_LIST_REQUEST_SUCCESS,
        eventId: 'a',
        requestId: 1,
        payload: { members, event },
      }),
    ).toBe(state);
    expect(
      MembersListReducer(state, {
        type: MEMBERS_LIST_REQUEST_FAILURE,
        eventId: 'a',
        requestId: 1,
        payload: 'boom',
      }),
    ).toBe(state);
    expect(state.members).toBe(fresh);
  });
});
