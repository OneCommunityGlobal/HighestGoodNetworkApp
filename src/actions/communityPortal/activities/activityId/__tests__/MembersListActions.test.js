import axios from 'axios';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import {
  DEFAULT_MEMBER_AVATAR,
  fetchMembersList,
  isValidEventId,
  mapEventSummary,
  mapEventToMembers,
} from '../MembersListActions';
import {
  MEMBERS_LIST_REQUEST,
  MEMBERS_LIST_REQUEST_FAILURE,
  MEMBERS_LIST_REQUEST_SUCCESS,
} from '../../../../../constants/communityPortal/activities/activityId/MembersListConstants';
import { ENDPOINTS } from '../../../../../utils/URL';

const mockStore = configureMockStore([thunk]);
const EVENT_ID = '64b7f0c2a1b2c3d4e5f60718';

const event = {
  _id: EVENT_ID,
  title: 'Community Cleanup',
  organizer: 'Alex Brain',
  maxAttendees: 20,
  currentAttendees: 3,
  waitlist: [{ userId: '64b7f0c2a1b2c3d4e5f60799' }],
  resources: [
    {
      _id: 'r1',
      name: 'Alex Brain',
      profilePic: '',
      userID: {
        _id: 'u1',
        firstName: 'Alex',
        lastName: 'Brain',
        profilePic: 'https://img.example/alex.png',
      },
    },
    {
      _id: 'r2',
      name: 'Taylor Smith',
      profilePic: 'https://img.example/taylor-resource.png',
      userID: { _id: 'u2', firstName: 'Taylor', lastName: 'Smith' },
    },
    { _id: 'r3', name: 'Guest Person', userID: null },
  ],
};

describe('MembersListActions', () => {
  describe('isValidEventId', () => {
    it('accepts Mongo ObjectIds and rejects anything else', () => {
      expect(isValidEventId(EVENT_ID)).toBe(true);
      expect(isValidEventId('1')).toBe(false);
      expect(isValidEventId(undefined)).toBe(false);
    });
  });

  describe('mapEventToMembers', () => {
    it('maps event attendees to members with name, avatar, role and status', () => {
      expect(mapEventToMembers(event)).toEqual([
        {
          key: 'r1',
          userId: 'u1',
          name: 'Alex Brain',
          avatar: 'https://img.example/alex.png',
          role: 'Organizer',
          status: 'Registered',
        },
        {
          key: 'r2',
          userId: 'u2',
          name: 'Taylor Smith',
          avatar: 'https://img.example/taylor-resource.png',
          role: 'Participant',
          status: 'Registered',
        },
        {
          key: 'r3',
          userId: null,
          name: 'Guest Person',
          avatar: DEFAULT_MEMBER_AVATAR,
          role: 'Participant',
          status: 'Registered',
        },
      ]);
    });

    it('handles unpopulated user ids and missing data', () => {
      const [member] = mapEventToMembers({ resources: [{ userID: 'u9' }] });
      expect(member).toMatchObject({
        userId: 'u9',
        name: 'Unknown member',
        avatar: DEFAULT_MEMBER_AVATAR,
        role: 'Participant',
      });
      expect(mapEventToMembers(null)).toEqual([]);
      expect(mapEventToMembers({})).toEqual([]);
    });

    it('does not assign Organizer when the organizer name matches several attendees', () => {
      const members = mapEventToMembers({
        organizer: 'Alex Rivera',
        resources: [
          { _id: 'r1', name: 'Alex Rivera', userID: { _id: 'u1', firstName: 'Alex', lastName: 'Rivera' } },
          { _id: 'r2', name: 'Alex Rivera', userID: { _id: 'u2', firstName: 'Alex', lastName: 'Rivera' } },
        ],
      });
      expect(members.map(m => m.role)).toEqual(['Participant', 'Participant']);
    });

    it('matches the organizer by id when the API provides one', () => {
      const resources = [
        { _id: 'r1', name: 'Alex Rivera', userID: { _id: 'u1', firstName: 'Alex', lastName: 'Rivera' } },
        { _id: 'r2', name: 'Alex Rivera', userID: { _id: 'u2', firstName: 'Alex', lastName: 'Rivera' } },
      ];
      expect(
        mapEventToMembers({ organizer: 'Alex Rivera', organizerId: 'u2', resources }).map(m => m.role),
      ).toEqual(['Participant', 'Organizer']);
      expect(
        mapEventToMembers({
          organizer: { _id: 'u1', firstName: 'Alex', lastName: 'Rivera' },
          resources,
        }).map(m => m.role),
      ).toEqual(['Organizer', 'Participant']);
    });
  });

  describe('mapEventSummary', () => {
    it('extracts capacity and waitlist information', () => {
      expect(mapEventSummary(event)).toEqual({
        id: EVENT_ID,
        title: 'Community Cleanup',
        organizer: 'Alex Brain',
        maxAttendees: 20,
        currentAttendees: 3,
        waitlistCount: 1,
      });
    });
  });

  describe('fetchMembersList', () => {
    beforeEach(() => {
      vi.mocked(axios.get).mockReset();
    });

    it('fetches the selected event and dispatches mapped members', async () => {
      vi.mocked(axios.get).mockResolvedValueOnce({ status: 200, data: event });
      const store = mockStore({});

      await store.dispatch(fetchMembersList(EVENT_ID));

      expect(axios.get).toHaveBeenCalledTimes(1);
      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.EVENT_BY_ID(EVENT_ID));
      const actions = store.getActions();
      expect(actions[0]).toEqual({
        type: MEMBERS_LIST_REQUEST,
        eventId: EVENT_ID,
        requestId: expect.any(Number),
      });
      expect(actions[1].requestId).toBe(actions[0].requestId);
      expect(actions[1].type).toBe(MEMBERS_LIST_REQUEST_SUCCESS);
      expect(actions[1].eventId).toBe(EVENT_ID);
      expect(actions[1].payload.members).toHaveLength(3);
      expect(actions[1].payload.event.maxAttendees).toBe(20);
    });

    it('dispatches the backend error message on failure', async () => {
      vi.mocked(axios.get).mockRejectedValueOnce(
        Object.assign(new Error('Request failed with status code 404'), {
          response: { status: 404, data: { error: 'Event not found' } },
        }),
      );
      const store = mockStore({});

      await store.dispatch(fetchMembersList(EVENT_ID));

      expect(store.getActions()[1]).toEqual({
        type: MEMBERS_LIST_REQUEST_FAILURE,
        eventId: EVENT_ID,
        requestId: expect.any(Number),
        payload: 'Event not found',
      });
    });

    it('falls back to the error message when the backend sends none', async () => {
      vi.mocked(axios.get).mockRejectedValueOnce(new Error('Network Error'));
      const store = mockStore({});

      await store.dispatch(fetchMembersList(EVENT_ID));

      expect(store.getActions()[1].payload).toBe('Network Error');
    });

    it('gives every request a new, increasing request id', async () => {
      vi.mocked(axios.get).mockResolvedValue({ status: 200, data: event });
      const store = mockStore({});

      await store.dispatch(fetchMembersList(EVENT_ID));
      await store.dispatch(fetchMembersList(EVENT_ID));

      const [first, , second] = store.getActions();
      expect(second.requestId).toBeGreaterThan(first.requestId);
    });

    it('does not call the API for an invalid event id', async () => {
      const store = mockStore({});

      await store.dispatch(fetchMembersList('1'));

      expect(axios.get).not.toHaveBeenCalled();
      expect(store.getActions()).toEqual([
        { type: MEMBERS_LIST_REQUEST, eventId: '1', requestId: expect.any(Number) },
        {
          type: MEMBERS_LIST_REQUEST_FAILURE,
          eventId: '1',
          requestId: expect.any(Number),
          payload: 'Event not found',
        },
      ]);
    });
  });
});
