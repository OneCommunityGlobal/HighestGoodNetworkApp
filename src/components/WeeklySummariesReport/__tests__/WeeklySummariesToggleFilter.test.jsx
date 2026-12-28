import { render, screen } from '@testing-library/react';
import WeeklySummariesToggleFilter from '../components/WeeklySummariesToggleFilter';

const renderFilter = ({ hasPermission, hasPermissionToFilter = false }) =>
  render(
    <WeeklySummariesToggleFilter
      state={{ selectedBioStatus: true }}
      formId="test"
      editable={false}
      hasPermission={hasPermission}
      hasPermissionToFilter={hasPermissionToFilter}
    />,
  );

describe('WeeklySummariesToggleFilter', () => {
  it.each([
    ['requestBio', true],
    ['highlightEligibleBios', true],
    ['getWeeklySummaries', false],
  ])('with only %s, shows the Bio Status filter: %s', (grant, shown) => {
    renderFilter({ hasPermission: key => key === grant });

    expect(Boolean(screen.queryByRole('checkbox', { name: 'Bio Status' }))).toBe(shown);
  });

  it('names each switch after its filter for screen readers', () => {
    renderFilter({ hasPermissionToFilter: true });

    ['Bio Status', 'Trophies', 'Over Hours'].forEach(name =>
      expect(screen.getByRole('checkbox', { name })).toBeInTheDocument(),
    );
    expect(screen.queryByRole('checkbox', { name: 'Enable dark mode' })).toBeNull();
  });
});
