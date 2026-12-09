/**
 * Shared role/permission check used by route guards (ProtectedRoute, CPProtectedRoute, ...).
 * @param {object} params
 * @param {object} params.auth redux auth state
 * @param {object[]} params.roles redux role list (state.role.roles)
 * @param {string[]} [params.allowedRoles] roles that are always granted access
 * @param {string[]} [params.routePermissions] permission keys; any match grants access
 * @returns {boolean}
 */
const hasRouteAccess = ({ auth, roles, allowedRoles, routePermissions }) => {
  const rolePermissions =
    roles?.find(({ roleName }) => roleName === auth?.user?.role)?.permissions || [];
  const userPermissions = auth?.user?.permissions?.frontPermissions || [];
  const permissionsAllowed = new Set([...rolePermissions, ...userPermissions]);
  const hasPermissionToAccess = routePermissions?.some(perm => permissionsAllowed.has(perm));

  if (allowedRoles?.some(allowRole => allowRole === auth?.user?.role)) {
    return true;
  }

  return hasPermissionToAccess;
};

export default hasRouteAccess;
