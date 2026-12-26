import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import { createStore, combineReducers } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import { LBDashboard } from '../LBDashboard';
import { themeReducer } from '../../../reducers/themeReducer';
import { authReducer } from '../../../reducers/authReducer';

// Shared mocks for the router hooks, so each test can control history and location
const { mockGoBack, mockPush, mockLocation } = vi.hoisted(() => ({
  mockGoBack: vi.fn(),
  mockPush: vi.fn(),
  mockLocation: { current: {} },
}));

vi.mock('react-router-dom', async importOriginal => {
  const actual = await importOriginal();
  return {
    ...actual,
    useHistory: () => ({ goBack: mockGoBack, push: mockPush }),
    useLocation: () => mockLocation.current,
  };
});

// Heavy children are mocked, same as LBDashboardUserManagementVisibility.test.jsx
vi.mock('../LbAnalytics/DemandOverTime/DemandOverTime', () => ({
  default: () => <div data-testid="mock-demand-over-time" />,
}));
vi.mock('../LbAnalytics/WinningVsAverageBidChart/WinningVsAverageBidChart', () => ({
  default: () => <div data-testid="mock-winning-bid-chart" />,
}));
vi.mock('../ReviewWordCloud/ReviewWordCloud', () => ({
  default: () => <div data-testid="mock-review-word-cloud" />,
}));
vi.mock('../RatingDistribution/RatingDistribution', () => ({
  default: () => <div data-testid="mock-rating-distribution" />,
}));
vi.mock('../BarGraphs/CompareGraphs', () => ({
  CompareBarGraph: () => <div data-testid="mock-compare-bar-graph" />,
}));
vi.mock('../BarGraphs/ComparePropertiesRatings', () => ({
  ComparePropertiesRatings: () => <div data-testid="mock-compare-properties-ratings" />,
}));
vi.mock('../UserManagement/UserManagement', () => ({
  default: () => <div data-testid="mock-user-management-section" />,
}));
vi.mock('../LbAnalytics/ConversionFunnel/ConversionFunnel', () => ({
  default: () => <div data-testid="mock-conversion-funnel" />,
}));
vi.mock('../LBNavHeader', () => ({
  LBNavHeader: () => <div data-testid="mock-lb-nav-header" />,
}));
// Logout uses its own router and Redux logic; only check that it opens
vi.mock('../../Logout', () => ({
  default: ({ open }) => (open ? <div data-testid="mock-logout-modal" /> : null),
}));

const renderDashboard = location => {
  mockLocation.current = location;
  const store = createStore(combineReducers({ auth: authReducer, theme: themeReducer }), {
    auth: { isAuthenticated: true, user: { role: 'Volunteer' } },
    theme: { darkMode: false },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter>
        <LBDashboard />
      </MemoryRouter>
    </Provider>,
  );
};

const clickBack = () => fireEvent.click(screen.getByRole('button', { name: 'Back' }));

describe('LBDashboard Back and Logout buttons', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('goes back in history when there is in-app history', () => {
    renderDashboard({ pathname: '/lbdashboard', key: 'abc123' });
    clickBack();
    expect(mockGoBack).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('falls back to listings home when the page was opened directly (no location key)', () => {
    renderDashboard({ pathname: '/lbdashboard' });
    clickBack();
    expect(mockPush).toHaveBeenCalledWith('/lbdashboard/listingshome');
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('falls back to listings home when the user just came from LB login', () => {
    renderDashboard({ pathname: '/lbdashboard', key: 'abc123', state: { fromLBLogin: true } });
    clickBack();
    expect(mockPush).toHaveBeenCalledWith('/lbdashboard/listingshome');
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('opens the logout confirmation when Logout is clicked', () => {
    renderDashboard({ pathname: '/lbdashboard', key: 'abc123' });
    expect(screen.queryByTestId('mock-logout-modal')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    expect(screen.getByTestId('mock-logout-modal')).toBeInTheDocument();
  });
});
