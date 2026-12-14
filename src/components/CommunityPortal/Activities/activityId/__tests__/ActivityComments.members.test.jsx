import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import ActivityComments from '../ActivityComments';
import {
  MEMBERS_LIST_REQUEST,
  MEMBERS_LIST_REQUEST_FAILURE,
} from '../../../../../constants/communityPortal/activities/activityId/MembersListConstants';

const mockStore = configureMockStore([thunk]);

const members = Array.from({ length: 7 }, (_, i) => ({
  key: `r${i}`,
  userId: `u${i}`,
  name: `Member ${i}`,
  avatar: i === 0 ? '' : `https://img.example/${i}.png`,
  role: i === 0 ? 'Organizer' : 'Participant',
  status: 'Registered',
}));

const renderPage = (membersList, activityId = 'abc') => {
  const store = mockStore({
    theme: { darkMode: false },
    membersList: {
      eventId: activityId,
      event: { id: activityId, maxAttendees: 20, currentAttendees: 7, waitlistCount: 0 },
      loading: false,
      members,
      error: null,
      ...membersList,
    },
  });
  const utils = render(
    <Provider store={store}>
      <MemoryRouter
        initialEntries={[`/communityportal/activity/${activityId}/engagement/Comments`]}
      >
        <Route path="/communityportal/activity/:activityId/engagement/Comments">
          <ActivityComments />
        </Route>
      </MemoryRouter>
    </Provider>,
  );
  return { store, ...utils };
};

describe('ActivityComments - community members integration', () => {
  it('requests the members of the event in the route', () => {
    const { store } = renderPage({}, 'abc');
    expect(store.getActions()).toEqual([
      { type: MEMBERS_LIST_REQUEST, eventId: 'abc', requestId: expect.any(Number) },
      {
        type: MEMBERS_LIST_REQUEST_FAILURE,
        eventId: 'abc',
        requestId: expect.any(Number),
        payload: 'Event not found',
      },
    ]);
  });

  it('shows real capacity and member avatars on the event card', () => {
    renderPage();
    expect(screen.getByRole('button', { name: /Capacity: 7 \/ 20/ })).toBeInTheDocument();

    const avatarsButton = screen.getByRole('button', { name: 'View community members (7)' });
    // eslint-disable-next-line testing-library/no-node-access
    const imgs = avatarsButton.querySelectorAll('img');
    expect(imgs).toHaveLength(5);
    expect(imgs[0]).toHaveAttribute('src', '/pfp-default.png');
    expect(avatarsButton).toHaveTextContent('+2');
  });

  it('opens the Community Members list when the avatars are clicked', () => {
    renderPage();
    expect(screen.queryByRole('heading', { name: 'Community Members' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'View community members (7)' }));

    expect(screen.getByRole('heading', { name: 'Community Members' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: "View Member 3's profile" })).toHaveAttribute(
      'href',
      '/userprofile/u3',
    );
  });

  it('opens the Community Members list when the capacity is clicked', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Capacity: 7 \/ 20/ }));
    expect(screen.getByRole('heading', { name: 'Community Members' })).toBeInTheDocument();
  });

  it('opens the list from the Community Members tab', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Community Members' }));
    expect(screen.getByRole('heading', { name: 'Community Members' })).toBeInTheDocument();
  });

  it('shows placeholders while loading and when the event has no members', () => {
    const { unmount } = renderPage({ loading: true, members: [], event: null });
    expect(screen.getByRole('button', { name: /Capacity: Loading/ })).toBeInTheDocument();
    unmount();

    renderPage({ members: [], event: { maxAttendees: 10, currentAttendees: 0 } });
    expect(screen.getByRole('button', { name: /Capacity: 0 \/ 10/ })).toBeInTheDocument();
    expect(screen.getByText('No members yet')).toBeInTheDocument();
  });

  it('shows N/A capacity and an unavailable message on error', () => {
    renderPage({ members: [], event: null, error: 'Event not found' });
    expect(screen.getByRole('button', { name: /Capacity: N\/A/ })).toBeInTheDocument();
    expect(screen.getByText('Members unavailable')).toBeInTheDocument();
  });
});
