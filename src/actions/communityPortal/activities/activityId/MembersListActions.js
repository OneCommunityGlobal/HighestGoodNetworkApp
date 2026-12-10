import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import {
  MEMBERS_LIST_REQUEST,
  MEMBERS_LIST_REQUEST_SUCCESS,
  MEMBERS_LIST_REQUEST_FAILURE,
} from '../../../../constants/communityPortal/activities/activityId/MembersListConstants';

export const DEFAULT_MEMBER_AVATAR = '/pfp-default.png';

// Status values the Event model supports for its attendees (`resources`).
export const MEMBER_STATUS = {
  REGISTERED: 'Registered',
};

export const MEMBER_ROLE = {
  ORGANIZER: 'Organizer',
  PARTICIPANT: 'Participant',
};

const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export const isValidEventId = id => typeof id === 'string' && OBJECT_ID_PATTERN.test(id);

const toIdString = value => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const normalizeName = value => (typeof value === 'string' ? value.trim().toLowerCase() : '');

/**
 * Maps an Event document (GET /api/events/:id) to the members shown in the
 * Community Members list. Event attendees live in `event.resources`, whose
 * `userID` is populated with the member's user profile.
 */
export const mapEventToMembers = event => {
  const resources = Array.isArray(event?.resources) ? event.resources : [];
  const organizerName = normalizeName(event?.organizer);

  return resources.map((resource, index) => {
    const user = resource?.userID && typeof resource.userID === 'object' ? resource.userID : null;
    const profileName = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '';
    const name = profileName || resource?.name?.trim() || 'Unknown member';
    const userId = toIdString(resource?.userID);

    // The Event model stores the organizer as a display name, so the organizer is
    // identified by matching that name against the attendee's names.
    const isOrganizer =
      organizerName !== '' &&
      (normalizeName(name) === organizerName || normalizeName(resource?.name) === organizerName);

    return {
      key: resource?._id ? String(resource._id) : `${userId || 'member'}-${index}`,
      userId,
      name,
      avatar: resource?.profilePic || user?.profilePic || DEFAULT_MEMBER_AVATAR,
      role: isOrganizer ? MEMBER_ROLE.ORGANIZER : MEMBER_ROLE.PARTICIPANT,
      status: MEMBER_STATUS.REGISTERED,
    };
  });
};

export const mapEventSummary = event => ({
  id: toIdString(event?._id),
  title: event?.title || '',
  organizer: event?.organizer || '',
  maxAttendees: Number.isFinite(Number(event?.maxAttendees)) ? Number(event.maxAttendees) : null,
  currentAttendees: Number.isFinite(Number(event?.currentAttendees))
    ? Number(event.currentAttendees)
    : 0,
  waitlistCount: Array.isArray(event?.waitlist) ? event.waitlist.length : 0,
});

export const fetchMembersList = eventId => async dispatch => {
  dispatch({ type: MEMBERS_LIST_REQUEST, eventId });

  if (!isValidEventId(eventId)) {
    dispatch({
      type: MEMBERS_LIST_REQUEST_FAILURE,
      eventId,
      payload: 'Event not found',
    });
    return;
  }

  try {
    const { data } = await axios.get(ENDPOINTS.EVENT_BY_ID(eventId));
    dispatch({
      type: MEMBERS_LIST_REQUEST_SUCCESS,
      eventId,
      payload: {
        members: mapEventToMembers(data),
        event: mapEventSummary(data),
      },
    });
  } catch (error) {
    dispatch({
      type: MEMBERS_LIST_REQUEST_FAILURE,
      eventId,
      payload: error.response?.data?.error || error.message || 'Failed to load community members',
    });
  }
};
