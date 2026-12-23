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

// Returns the organizer's user id when the API provides one (`organizerId`, or a
// populated `organizer` object); the Event model currently stores only a name.
const getOrganizerId = event => {
  if (event?.organizerId) return toIdString(event.organizerId);
  if (event?.organizer && typeof event.organizer === 'object') return toIdString(event.organizer);
  return null;
};

const getOrganizerName = event => {
  const { organizer } = event || {};
  if (organizer && typeof organizer === 'object') {
    return normalizeName(
      organizer.name || `${organizer.firstName || ''} ${organizer.lastName || ''}`,
    );
  }
  return normalizeName(organizer);
};

/**
 * Maps an Event document (GET /api/events/:id) to the members shown in the
 * Community Members list. Event attendees live in `event.resources`, whose
 * `userID` is populated with the member's user profile.
 */
export const mapEventToMembers = event => {
  const resources = Array.isArray(event?.resources) ? event.resources : [];
  const organizerId = getOrganizerId(event);
  const organizerName = getOrganizerName(event);

  const members = resources.map((resource, index) => {
    const user = resource?.userID && typeof resource.userID === 'object' ? resource.userID : null;
    const profileName = user ? `${user.firstName || ''} ${user.lastName || ''}`.trim() : '';
    const name = profileName || resource?.name?.trim() || 'Unknown member';
    const userId = toIdString(resource?.userID);
    const matchesOrganizerName =
      organizerName !== '' &&
      (normalizeName(name) === organizerName || normalizeName(resource?.name) === organizerName);

    return {
      key: resource?._id ? String(resource._id) : `${userId || 'member'}-${index}`,
      userId,
      name,
      avatar: resource?.profilePic || user?.profilePic || DEFAULT_MEMBER_AVATAR,
      matchesOrganizerName,
      status: MEMBER_STATUS.REGISTERED,
    };
  });

  // Prefer matching the organizer by id. Without one, fall back to the display name,
  // but only when it identifies a single attendee: duplicate names are ambiguous.
  const nameMatches = members.filter(member => member.matchesOrganizerName).length;

  return members.map(({ matchesOrganizerName, ...member }) => {
    const isOrganizer = organizerId
      ? member.userId === organizerId
      : matchesOrganizerName && nameMatches === 1;
    return { ...member, role: isOrganizer ? MEMBER_ROLE.ORGANIZER : MEMBER_ROLE.PARTICIPANT };
  });
};

export const mapEventSummary = event => ({
  id: toIdString(event?._id),
  title: event?.title || '',
  organizer:
    event?.organizer && typeof event.organizer === 'object'
      ? event.organizer.name ||
        `${event.organizer.firstName || ''} ${event.organizer.lastName || ''}`.trim()
      : event?.organizer || '',
  maxAttendees: Number.isFinite(Number(event?.maxAttendees)) ? Number(event.maxAttendees) : null,
  currentAttendees: Number.isFinite(Number(event?.currentAttendees))
    ? Number(event.currentAttendees)
    : 0,
  waitlistCount: Array.isArray(event?.waitlist) ? event.waitlist.length : 0,
});

// Incremented on every fetch so the reducer can ignore responses from older requests,
// including an earlier request for the same event.
let latestRequestId = 0;

export const fetchMembersList = eventId => async dispatch => {
  latestRequestId += 1;
  const requestId = latestRequestId;
  dispatch({ type: MEMBERS_LIST_REQUEST, eventId, requestId });

  if (!isValidEventId(eventId)) {
    dispatch({
      type: MEMBERS_LIST_REQUEST_FAILURE,
      eventId,
      requestId,
      payload: 'Event not found',
    });
    return;
  }

  try {
    const { data } = await axios.get(ENDPOINTS.EVENT_BY_ID(eventId));
    dispatch({
      type: MEMBERS_LIST_REQUEST_SUCCESS,
      eventId,
      requestId,
      payload: {
        members: mapEventToMembers(data),
        event: mapEventSummary(data),
      },
    });
  } catch (error) {
    dispatch({
      type: MEMBERS_LIST_REQUEST_FAILURE,
      eventId,
      requestId,
      payload: error.response?.data?.error || error.message || 'Failed to load community members',
    });
  }
};
