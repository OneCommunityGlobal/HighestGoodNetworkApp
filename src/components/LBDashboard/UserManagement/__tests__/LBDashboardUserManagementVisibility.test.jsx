import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import { createStore, combineReducers } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import { LBDashboard } from '../../LBDashboard';
import { themeReducer } from '../../../../reducers/themeReducer';
import { authReducer } from '../../../../reducers/authReducer';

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

const renderDashboardForRole = role => {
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
