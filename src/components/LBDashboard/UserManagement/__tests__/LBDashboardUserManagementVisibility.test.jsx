import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import { createStore, combineReducers } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import { LBDashboard } from '../../LBDashboard';
import { themeReducer } from '../../../../reducers/themeReducer';
import { authReducer } from '../../../../reducers/authReducer';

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

vi.mock('../../LbAnalytics/DemandOverTime/DemandOverTime', () => ({
  default: () => <div data-testid="mock-demand-over-time" />,
}));
vi.mock('../../LbAnalytics/WinningVsAverageBidChart/WinningVsAverageBidChart', () => ({
  default: () => <div data-testid="mock-winning-bid-chart" />,
}));
vi.mock('../../ReviewWordCloud/ReviewWordCloud', () => ({
  default: () => <div data-testid="mock-review-word-cloud" />,
}));
vi.mock('../../RatingDistribution/RatingDistribution', () => ({
  default: () => <div data-testid="mock-rating-distribution" />,
}));
vi.mock('../../BarGraphs/CompareGraphs', () => ({
  CompareBarGraph: () => <div data-testid="mock-compare-bar-graph" />,
}));
vi.mock('../../BarGraphs/ComparePropertiesRatings', () => ({
  ComparePropertiesRatings: () => <div data-testid="mock-compare-properties-ratings" />,
}));
vi.mock('../UserManagement', () => ({
  default: () => <div data-testid="mock-user-management-section" />,
}));
vi.mock('../../LbAnalytics/ConversionFunnel/ConversionFunnel', () => ({
  default: () => <div data-testid="mock-conversion-funnel" />,
}));
vi.mock('../../LBNavHeader', () => ({
  LBNavHeader: () => <div data-testid="mock-lb-nav-header" />,
}));
vi.mock('../../../Logout', () => ({
  default: ({ open }) => (open ? <div data-testid="mock-logout-modal" /> : null),
}));

const renderDashboardForRole = (role, location = { pathname: '/lbdashboard', key: 'abc123' }) => {
  mockLocation.current = location;
  const store = createStore(
    combineReducers({
      auth: authReducer,
      theme: themeReducer,
    }),
    {
      auth: {
        isAuthenticated: true,
        user: { role },
      },
      theme: { darkMode: false },
    },
  );

  return render(
    <Provider store={store}>
      <MemoryRouter>
        <LBDashboard />
      </MemoryRouter>
    </Provider>,
  );
};

const clickBack = () => fireEvent.click(screen.getByRole('button', { name: 'Back' }));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('LBDashboard User Management button role visibility', () => {
  it('shows the User Management button for Administrator role', () => {
    renderDashboardForRole('Administrator');
    expect(screen.getByTestId('mock-lb-nav-header')).toBeInTheDocument();
    const link = screen.getByRole('link', { name: /user management/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/lbdashboard/admin/users');
  });

  it('shows the User Management button for Owner role', () => {
    renderDashboardForRole('Owner');
    const link = screen.getByRole('link', { name: /user management/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', '/lbdashboard/admin/users');
  });

  it('hides the User Management button for non-admin roles such as Volunteer', () => {
    renderDashboardForRole('Volunteer');
    expect(screen.queryByRole('link', { name: /user management/i })).not.toBeInTheDocument();
  });
});

describe('LBDashboard Back and Logout buttons', () => {
  it('goes back in history when there is in-app history', () => {
    renderDashboardForRole('Volunteer', { pathname: '/lbdashboard', key: 'abc123' });
    clickBack();
    expect(mockGoBack).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('falls back to listings home when the page was opened directly (no location key)', () => {
    renderDashboardForRole('Volunteer', { pathname: '/lbdashboard' });
    clickBack();
    expect(mockPush).toHaveBeenCalledWith('/lbdashboard/listingshome');
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('falls back to listings home when the user just came from LB login', () => {
    renderDashboardForRole('Volunteer', {
      pathname: '/lbdashboard',
      key: 'abc123',
      state: { fromLBLogin: true },
    });
    clickBack();
    expect(mockPush).toHaveBeenCalledWith('/lbdashboard/listingshome');
    expect(mockGoBack).not.toHaveBeenCalled();
  });

  it('opens the logout confirmation when Logout is clicked', () => {
    renderDashboardForRole('Volunteer');
    expect(screen.queryByTestId('mock-logout-modal')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
    expect(screen.getByTestId('mock-logout-modal')).toBeInTheDocument();
  });
});
