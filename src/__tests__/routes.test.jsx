import { act, render, screen } from '@testing-library/react';
import React from 'react';
import { Provider } from 'react-redux';
import { Route, Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import configureMockStore from 'redux-mock-store';
import App from '~/components/App';
import routes from '../routes';
import ProtectedRoute from '../components/common/ProtectedRoute';
import DatabaseDesign from '../components/CommunityPortal/DatabaseDesign/DatabaseDesign';
import EventList from '../components/CommunityPortal/Event/EventList/EventList';

// The Announcements page drives its own tabs off the URL and pushes sub-paths
// like /announcements/email/templates. Registering /announcements as `exact`
// meant none of those matched, so they fell through to the catch-all
// NotFoundPage and the email dashboard's two entry buttons led nowhere.
const announcementsSubPaths = [
  '/announcements/email',
  '/announcements/email/send',
  '/announcements/email/outbox',
  '/announcements/email/templates',
];

describe('routes', () => {
  it.each(announcementsSubPaths)('resolves %s instead of falling through to Not Found', path => {
    window.history.pushState({}, '', path);

    render(<App />);

    // A signed-out visitor is bounced to login by ProtectedRoute; the failure
    // this guards against is the 404 page, which means no route matched at all.
    expect(screen.queryByRole('heading', { name: /page not found/i })).not.toBeInTheDocument();
  });
});

// Exercise the real declarations with a lightweight page to isolate route authorization.
const findRoute = (children, path) => {
  let match;
  React.Children.forEach(children, child => {
    if (!React.isValidElement(child) || match) return;
    const { path: routePath, children: nestedRoutes } = child.props;
    match = routePath === path ? child : findRoute(nestedRoutes, path);
  });
  return match;
};

it('lets Toggle Request Bio open the Weekly Summaries Report but not the Total Org Summary pages', () => {
  const keysFor = path => findRoute(routes, path).props.routePermissions;
  expect(keysFor('/weeklysummariesreport')).toEqual(['getWeeklySummaries', 'requestBio']);
  expect(keysFor('/totalorgsummary')).not.toContain('requestBio');
  expect(keysFor('/TotalOrgSummaryEmail')).not.toContain('requestBio');
});

const SupportPage = () => <div>Authorized Support page</div>;
const mockStore = configureMockStore();

describe.each(['/support/dashboard', '/support/log/:studentId'])('%s permissions', path => {
  it.each([
    ['signed out', false, [], [], '/login'],
    ['no permission', true, [], [], '/dashboard'],
    ['role grant', true, ['readActivityLogs'], [], null],
    ['individual grant', true, [], ['readActivityLogs'], null],
  ])('handles %s', (label, authenticated, roleGrants, individualGrants, redirect) => {
    const declaration = findRoute(routes, path);
    expect(declaration.type).toBe(ProtectedRoute);
    expect(declaration.props.routePermissions).toEqual(['readActivityLogs']);
    const location = path.replace(':studentId', 'student-id');
    const history = createMemoryHistory({ initialEntries: [location] });
    const store = mockStore({
      auth: {
        isAuthenticated: authenticated,
        user: { role: 'Learning Support', permissions: { frontPermissions: individualGrants } },
      },
      role: { roles: [{ roleName: 'Learning Support', permissions: roleGrants }] },
    });

    render(
      <Provider store={store}>
        <Router history={history}>
          {React.cloneElement(declaration, { component: SupportPage })}
        </Router>
      </Provider>,
    );

    expect(history.location.pathname).toBe(redirect || location);
    if (redirect) {
      expect(screen.queryByText('Authorized Support page')).not.toBeInTheDocument();
      expect(history.location.state.from.pathname).toBe(location);
    } else {
      expect(screen.getByText('Authorized Support page')).toBeInTheDocument();
    }
  });
});

it('keeps the Support login route public', () => {
  const declaration = findRoute(routes, '/support/login');
  expect(declaration.type).toBe(Route);
  expect(declaration.props.routePermissions).toBeUndefined();
});

// Stand-in for the real page, so only the route's access check runs
function StandInPage() {
  return <div />;
}

describe('Weekly Summaries Report and Total Org Summary access', () => {
  const landingPath = (role, key, path) => {
    const store = configureMockStore()({
      auth: {
        isAuthenticated: true,
        user: { role, permissions: { frontPermissions: [key] } },
      },
      role: { roles: [] },
    });
    const history = createMemoryHistory({ initialEntries: [path] });

    render(
      <Provider store={store}>
        <Router history={history}>
          {React.cloneElement(findRoute(routes, path), { component: StandInPage })}
        </Router>
      </Provider>,
    );

    return history.location.pathname;
  };

  it.each([
    ['getWeeklySummaries', '/weeklysummariesreport', '/weeklysummariesreport'],
    ['getWeeklySummaries', '/totalorgsummary', '/dashboard'],
    ['getWeeklySummaries', '/TotalOrgSummaryEmail', '/dashboard'],
    ['getVolunteerWeeklySummary', '/weeklysummariesreport', '/dashboard'],
    ['getVolunteerWeeklySummary', '/totalorgsummary', '/totalorgsummary'],
    ['getVolunteerWeeklySummary', '/TotalOrgSummaryEmail', '/TotalOrgSummaryEmail'],
  ])('a Volunteer with only %s who opens %s ends on %s', (key, path, expectedPath) => {
    expect(landingPath('Volunteer', key, path)).toBe(expectedPath);
  });

  it.each([
    ['Administrator', '/totalorgsummary', '/totalorgsummary'],
    ['Administrator', '/TotalOrgSummaryEmail', '/TotalOrgSummaryEmail'],
    ['Core Team', '/totalorgsummary', '/totalorgsummary'],
    ['Core Team', '/TotalOrgSummaryEmail', '/TotalOrgSummaryEmail'],
    ['Owner', '/totalorgsummary', '/totalorgsummary'],
    ['Owner', '/TotalOrgSummaryEmail', '/TotalOrgSummaryEmail'],
    ['Manager', '/totalorgsummary', '/dashboard'],
    ['Manager', '/TotalOrgSummaryEmail', '/dashboard'],
    ['Mentor', '/totalorgsummary', '/dashboard'],
    ['Mentor', '/TotalOrgSummaryEmail', '/dashboard'],
  ])('%s with only getWeeklySummaries who opens %s ends on %s', (role, path, expectedPath) => {
    expect(landingPath(role, 'getWeeklySummaries', path)).toBe(expectedPath);
  });

  it.each(['Manager', 'Mentor'])('a %s with See Total Org Summary can open it', role => {
    expect(landingPath(role, 'getVolunteerWeeklySummary', '/totalorgsummary')).toBe(
      '/totalorgsummary',
    );
  });
});

it('keeps Event Tracking on its own route and preserves Database Design', () => {
  expect(findRoute(routes, '/communityportal/database/design').props.component).toBe(
    DatabaseDesign,
  );
  expect(findRoute(routes, '/communityportal/event-tracking').props.component).toBe(EventList);
});

describe('legacy Orchard Management redirect', () => {
  const legacyPath = '/kitchenandinventory/orchardmanagementpage';
  const canonicalPath = '/kitchenandinventory/orchardmanagement';

  const renderLegacyRoute = (authenticated, location = legacyPath) => {
    const declaration = findRoute(routes, legacyPath);
    expect(declaration.type).toBe(ProtectedRoute);
    expect(declaration.props.exact).toBe(true);
    expect(declaration.props.routePermissions).toBeUndefined();
    expect(declaration.props.allowedRoles).toBeUndefined();
    const history = createMemoryHistory({
      initialEntries: ['/kitchenandinventory', location],
      initialIndex: 1,
    });
    const store = mockStore({
      auth: {
        isAuthenticated: authenticated,
        user: { role: 'Volunteer', permissions: { frontPermissions: [] } },
      },
      role: { roles: [] },
    });

    // Render the actual declaration and guard without mounting unrelated portal pages.
    render(
      <Provider store={store}>
        <Router history={history}>{declaration}</Router>
      </Provider>,
    );
    return { history };
  };

  it('replaces the legacy entry so Back returns to the previous page', () => {
    const { history } = renderLegacyRoute(true);

    expect(history.location.pathname).toBe(canonicalPath);
    expect(history.action).toBe('REPLACE');
    expect(history.length).toBe(2);

    act(() => history.goBack());
    expect(history.location.pathname).toBe('/kitchenandinventory');
    act(() => history.goForward());
    expect(history.location.pathname).toBe(canonicalPath);
  });

  it('preserves query parameters, hash, and location state', () => {
    const location = {
      pathname: legacyPath,
      search: '?tab=orders&supplier=Berry%20Best',
      hash: '#planting',
      state: { source: 'bookmark', filters: { pending: true } },
    };
    const { history } = renderLegacyRoute(true, location);

    expect(history.location).toMatchObject({ ...location, pathname: canonicalPath });
  });

  it('sends signed-out visitors to login with the original legacy location', () => {
    const location = {
      pathname: legacyPath,
      search: '?tab=orders',
      hash: '#planting',
      state: { source: 'bookmark' },
    };
    const { history } = renderLegacyRoute(false, location);

    expect(history.location.pathname).toBe('/login');
    expect(history.location.state.from).toMatchObject(location);
    expect(history.entries.some(entry => entry.pathname === canonicalPath)).toBe(false);
  });

  it('does not redirect unmatched legacy subpaths', () => {
    const { history } = renderLegacyRoute(true, `${legacyPath}/unknown`);

    expect(history.location.pathname).toBe(`${legacyPath}/unknown`);
    expect(history.action).toBe('POP');
  });
});
