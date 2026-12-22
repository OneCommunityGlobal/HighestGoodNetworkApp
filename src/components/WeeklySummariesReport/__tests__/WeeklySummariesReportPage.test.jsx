import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, createStore } from 'redux';
import thunk from 'redux-thunk';
import WeeklySummariesReportPage from '../index';

vi.mock('../WeeklySummariesReport', () => ({ default: () => <p>Full report</p> }));
vi.mock('../WeeklySummariesBioView', () => ({ default: () => <p>Bio view</p> }));

const renderPage = (frontPermissions, roles) => {
  const state = {
    auth: { user: { role: 'Volunteer', permissions: { frontPermissions } } },
    role: { roles },
  };
  render(
    <Provider store={createStore(() => state, applyMiddleware(thunk))}>
      <WeeklySummariesReportPage />
    </Provider>,
  );
};

describe('Weekly Summaries Report page choice', () => {
  it.each([
    ['Toggle Request Bio only', 'Bio view', ['requestBio'], []],
    ['Toggle Request Bio from the role', 'Bio view', [], ['requestBio']],
    ['both permissions', 'Full report', ['requestBio'], ['getWeeklySummaries']],
    ['See Weekly Summaries only', 'Full report', ['getWeeklySummaries'], []],
    ['neither permission', 'Full report', [], []],
  ])('with %s shows the %s', (label, shown, grants, roleGrants) => {
    renderPage(grants, [{ roleName: 'Volunteer', permissions: roleGrants }]);

    expect(screen.getByText(shown)).toBeInTheDocument();
  });

  it('shows a spinner, not a page, while the role list loads', () => {
    renderPage(['requestBio'], []);

    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.queryByText('Bio view')).toBeNull();
    expect(screen.queryByText('Full report')).toBeNull();
  });
});
