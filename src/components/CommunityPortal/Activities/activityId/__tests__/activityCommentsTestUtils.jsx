import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import axios from 'axios';
import ThemeManager from '../../../../common/ThemeManager';
import ActivityComments from '../ActivityComments';

export const EVENT_ID = '64b000000000000000000001';
export const OTHER_EVENT_ID = '64b000000000000000000002';

export const makeEvent = (overrides = {}) => ({
  _id: EVENT_ID,
  title: 'Synthetic Event A',
  type: 'Workshop',
  location: 'In person',
  date: '2026-12-15T00:00:00.000Z',
  startTime: '2026-12-15T17:00:00.000Z',
  endTime: '2026-12-15T19:00:00.000Z',
  status: 'New',
  organizer: 'Org A',
  maxAttendees: 20,
  currentAttendees: 2,
  resources: [],
  ...overrides,
});

let idCounter = 0;
export const makeComment = (overrides = {}) => {
  idCounter += 1;
  return {
    _id: `c${idCounter}`,
    eventId: EVENT_ID,
    parentId: null,
    text: `Comment ${idCounter}`,
    visibility: 'Public',
    isDeleted: false,
    editedAt: null,
    createdAt: new Date(Date.now() - idCounter * 60 * 1000).toISOString(),
    author: { _id: 'u2', firstName: 'Other', lastName: 'User', profilePic: null },
    isOwn: false,
    replies: [],
    ...overrides,
  };
};

export const commentsPage = (
  comments,
  { total = comments.length, page = 1, hasMore = false } = {},
) => ({
  comments,
  total,
  page,
  limit: 5,
  hasMore,
});

/**
 * Routes axios.get by URL: the event lookup and the comments list.
 * `commentPages` is either a page object or a function (params) => page object.
 */
export const mockApi = ({ event = makeEvent(), commentPages = commentsPage([]) } = {}) => {
  axios.get.mockImplementation((url, config) => {
    if (url.endsWith(`/events/${event?._id ?? EVENT_ID}/comments`)) {
      const data =
        typeof commentPages === 'function' ? commentPages(config?.params ?? {}) : commentPages;
      return Promise.resolve({ status: 200, data });
    }
    if (/\/events\/[^/]+$/.test(url)) {
      return event
        ? Promise.resolve({ status: 200, data: event })
        : Promise.reject({ response: { status: 404, data: { error: 'Event not found' } } });
    }
    return Promise.resolve({ status: 200, data: {} });
  });
};

const mockStore = configureMockStore([thunk]);

export const renderComments = ({ darkMode = false, eventId = EVENT_ID } = {}) =>
  render(
    <Provider
      store={mockStore({
        theme: { darkMode },
        membersList: { loading: false, members: [], error: null },
      })}
    >
      <ThemeManager />
      <MemoryRouter initialEntries={[`/communityportal/activity/${eventId}/engagement/Comments`]}>
        <Route path="/communityportal/activity/:activityId/engagement/Comments">
          <ActivityComments />
        </Route>
      </MemoryRouter>
    </Provider>,
  );

export const waitForComments = async () => {
  await screen.findByRole('button', { name: /Newest|Oldest/ });
  await waitFor(() => expect(screen.queryByText('Loading comments...')).not.toBeInTheDocument());
};
