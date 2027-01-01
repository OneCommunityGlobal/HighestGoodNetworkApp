import RoutePermissions from '../routePermissions';
import { permissions } from '../constants';

describe('RoutePermissions.projects', () => {
  it('opens the Projects page with Delete Archived Project alone', () => {
    expect(permissions.deleteArchivedProject).toBe('deleteArchivedProject');
    expect(RoutePermissions.projects).toContain(permissions.deleteArchivedProject);
  });
});
