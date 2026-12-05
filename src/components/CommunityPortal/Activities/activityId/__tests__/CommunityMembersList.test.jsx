import { fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Switch } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import CommunityMembersList, { MEMBERS_PER_PAGE } from '../CommunityMembersList';

const mockStore = configureMockStore([thunk]);

const makeMember = (i, overrides = {}) => ({
  key: `r${i}`,
  userId: `u${i}`,
  name: `Member ${String(i).padStart(2, '0')}`,
  avatar: `https://img.example/${i}.png`,
  role: 'Participant',
  status: 'Registered',
  ...overrides,
});

const renderList = (membersList, { darkMode = false } = {}) => {
  const store = mockStore({
    theme: { darkMode },
    membersList: {
      eventId: 'e1',
      event: { id: 'e1', maxAttendees: 50, currentAttendees: 0, waitlistCount: 0 },
      loading: false,
      members: [],
      error: null,
      ...membersList,
    },
  });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/communityportal/activity/e1/engagement/Comments']}>
        <Switch>
          <Route
            path="/userprofile/:userId"
            render={({ match }) => <div>Profile page for {match.params.userId}</div>}
          />
          <Route path="/">
            <CommunityMembersList />
          </Route>
        </Switch>
      </MemoryRouter>
    </Provider>,
  );
};

const getBodyRows = () => within(screen.getAllByRole('rowgroup')[1]).getAllByRole('row');

describe('CommunityMembersList', () => {
  it('renders each member with avatar, name, role and status', () => {
    renderList({
      members: [
        makeMember(1, { name: 'Alex Brain', role: 'Organizer' }),
        makeMember(2, { name: 'Taylor Smith' }),
      ],
      event: { id: 'e1', maxAttendees: 20, currentAttendees: 2, waitlistCount: 1 },
    });

    expect(screen.getByRole('heading', { name: 'Community Members' })).toBeInTheDocument();
    expect(screen.getByText(/2 registered · capacity 20 · 1 on waitlist/)).toBeInTheDocument();

    const rows = getBodyRows();
    expect(rows).toHaveLength(2);
    const first = within(rows[0]);
    expect(first.getByText('Alex Brain')).toBeInTheDocument();
    expect(first.getByText('Organizer')).toBeInTheDocument();
    expect(first.getByText('Registered')).toBeInTheDocument();
    expect(first.getByAltText("Alex Brain's avatar")).toHaveAttribute(
      'src',
      'https://img.example/1.png',
    );
  });

  it('lists organizers first and sorts by name', () => {
    renderList({
      members: [
        makeMember(1, { name: 'Zed' }),
        makeMember(2, { name: 'Amy' }),
        makeMember(3, { name: 'Org', role: 'Organizer' }),
      ],
    });
    const names = () => getBodyRows().map(r => within(r).getAllByRole('cell')[0].textContent);
    expect(names()).toEqual(['Org', 'Amy', 'Zed']);

    fireEvent.change(screen.getByLabelText('Sort community members'), {
      target: { value: 'name-desc' },
    });
    expect(names()).toEqual(['Org', 'Zed', 'Amy']);
  });

  it('navigates to the member profile when the name or avatar is clicked', () => {
    renderList({ members: [makeMember(7, { name: 'Taylor Smith' })] });

    const link = screen.getByRole('link', { name: "View Taylor Smith's profile" });
    expect(link).toHaveAttribute('href', '/userprofile/u7');
    expect(within(link).getByAltText("Taylor Smith's avatar")).toBeInTheDocument();

    fireEvent.click(within(link).getByText('Taylor Smith'));
    expect(screen.getByText('Profile page for u7')).toBeInTheDocument();
  });

  it('does not render a profile link when the member has no user id', () => {
    renderList({ members: [makeMember(1, { name: 'Guest', userId: null })] });
    expect(screen.getByText('Guest')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('falls back to the default avatar when the image fails to load', () => {
    renderList({ members: [makeMember(1, { name: 'Broken' })] });
    const img = screen.getByAltText("Broken's avatar");
    fireEvent.error(img);
    expect(img.getAttribute('src')).toBe('/pfp-default.png');
  });

  it('paginates large member lists', () => {
    const total = MEMBERS_PER_PAGE * 2 + 3;
    renderList({ members: Array.from({ length: total }, (_, i) => makeMember(i + 1)) });

    expect(getBodyRows()).toHaveLength(MEMBERS_PER_PAGE);
    expect(screen.getByText(`Showing 1–${MEMBERS_PER_PAGE} of ${total}`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /previous/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(getBodyRows()).toHaveLength(3);
    expect(
      screen.getByText(`Showing ${MEMBERS_PER_PAGE * 2 + 1}–${total} of ${total}`),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /next/i })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: /next/i }));
    expect(getBodyRows()).toHaveLength(3);
    expect(screen.getByRole('button', { name: '3' })).toHaveAttribute('aria-current', 'page');

    fireEvent.click(screen.getByRole('button', { name: /previous/i }));
    expect(getBodyRows()).toHaveLength(MEMBERS_PER_PAGE);
    expect(screen.getByText('Member 11')).toBeInTheDocument();
  });

  it('hides pagination when all members fit on one page', () => {
    renderList({ members: [makeMember(1)] });
    expect(screen.queryByRole('navigation', { name: 'Community members pages' })).toBeNull();
  });

  it('shows a loading state', () => {
    renderList({ loading: true, event: null });
    expect(screen.getByRole('status')).toHaveTextContent('Loading community members...');
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('shows an error state', () => {
    renderList({ error: 'Event not found', event: null });
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Unable to load community members: Event not found',
    );
  });

  it('shows an empty state when the event has no members', () => {
    renderList({ members: [] });
    expect(
      screen.getByText('No community members have joined this event yet.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
  });
});
