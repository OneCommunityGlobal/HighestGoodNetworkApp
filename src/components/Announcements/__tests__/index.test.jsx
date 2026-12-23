import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryHistory } from 'history';
import { Provider } from 'react-redux';
import { Router } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';

import Announcements from '../index';

vi.mock('react-tooltip', () => ({
  default: () => null,
}));

vi.mock('../platforms/email', () => ({
  default: ({ title, initialEmail }) => (
    <div data-testid="email-panel">
      {title}:{initialEmail}
    </div>
  ),
}));

const platformMock = vi.hoisted(() => () => ({
  default: ({ platform }) => <div data-testid={`platform-${platform}`}>{platform}</div>,
}));

vi.mock('../platforms/imgur', platformMock);
vi.mock('../platforms/reddit', platformMock);
vi.mock('../platforms/slashdot', platformMock);
vi.mock('../platforms/livejournal', platformMock);
vi.mock('../platforms/plurk', platformMock);
vi.mock('../platforms/social/SocialMediaComposer', platformMock);
vi.mock('~/components/Announcements/platforms/youtube', platformMock);

const mockStore = configureMockStore();

const renderAnnouncements = (pathname = '/announcements', state = { darkMode: false }) => {
  const history = createMemoryHistory({ initialEntries: [pathname] });

  render(
    <Provider store={mockStore({ theme: state })}>
      <Router history={history}>
        <Announcements title="Announcement title" email="author@example.com" />
      </Router>
    </Provider>,
  );

  return history;
};

// Reactstrap renders the accessible tab label inside the anchor element.
// eslint-disable-next-line testing-library/no-node-access
const getTabLink = label => screen.getByText(label).closest('a');
const clickTab = label => fireEvent.click(getTabLink(label));

describe('Announcements', () => {
  it('renders every announcement tab and defaults to the email panel', () => {
    renderAnnouncements();

    expect(screen.getByTestId('email-panel')).toHaveTextContent(
      'Announcement title:author@example.com',
    );
    expect(getTabLink('Weekly Report')).toHaveAttribute('aria-selected', 'false');
    expect(getTabLink('Email')).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Facebook')).toBeInTheDocument();
    expect(screen.getByText('Truth Social')).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();
  });

  it.each([
    ['Facebook', '/announcements/facebook', 'platform-facebook'],
    ['Youtube', '/announcements/youtube', 'platform-youtube'],
    ['Reddit', '/announcements/reddit', 'platform-reddit'],
    ['Slashdot', '/announcements/slashdot', 'platform-slashdot'],
    ['LiveJournal', '/announcements/livejournal', 'platform-livejournal'],
    ['Plurk', '/announcements/plurk', 'platform-plurk'],
  ])('navigates to the %s panel when its tab is clicked', async (label, path, panelTestId) => {
    const view = renderAnnouncements();

    clickTab(label);

    expect(view.location.pathname).toBe(path);
    await waitFor(() => {
      expect(getTabLink(label)).toHaveAttribute('aria-selected', 'true');
    });
    expect(screen.getByTestId(panelTestId)).toBeInTheDocument();
  });

  it('updates the URL when the Weekly Report tab is clicked', () => {
    const view = renderAnnouncements();

    clickTab('Weekly Report');

    expect(view.location.pathname).toBe('/announcements/weeklyreport');
  });

  it('selects the platform represented by the initial URL', async () => {
    const view = renderAnnouncements('/announcements/reddit');

    await waitFor(() => {
      expect(getTabLink('Reddit')).toHaveAttribute('aria-selected', 'true');
    });

    expect(view.location.pathname).toBe('/announcements/reddit');
    expect(screen.getByTestId('platform-reddit')).toBeInTheDocument();
  });

  it('falls back to email for an unrecognized URL', async () => {
    renderAnnouncements('/announcements/unknown');

    await waitFor(() => {
      expect(getTabLink('Email')).toHaveAttribute('aria-selected', 'true');
    });

    expect(screen.getByTestId('email-panel')).toBeInTheDocument();
  });

  it('updates the selected tab when browser navigation changes the URL', async () => {
    const view = renderAnnouncements();

    view.push('/announcements/medium');

    await waitFor(() => {
      expect(getTabLink('Medium')).toHaveAttribute('aria-selected', 'true');
    });
    expect(screen.getByTestId('platform-medium')).toBeInTheDocument();
  });

  it('uses dark mode styles for the navigation and panel', () => {
    renderAnnouncements('/announcements', { darkMode: true });

    expect(getTabLink('Email')).toHaveClass('nav-link');
    expect(getTabLink('Email').className).toMatch(/dark/);
  });

  it('uses the configured icon colors for known tab types', () => {
    renderAnnouncements();

    expect(getTabLink('Facebook')).toContainHTML('color: rgb(24, 119, 242)');
    expect(getTabLink('Weekly Report')).toContainHTML('color: rgb(0, 200, 83)');
  });
});
