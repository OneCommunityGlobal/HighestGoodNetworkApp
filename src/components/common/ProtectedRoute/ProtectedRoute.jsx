/* eslint-disable */
import { Redirect, Route } from 'react-router-dom';
import { connect } from 'react-redux';
import { Suspense } from 'react';
import hasRouteAccess from '~/utils/hasRouteAccess';

// eslint-disable-next-line react/function-component-definition
const ProtectedRoute = ({
  component: Component,
  render,
  auth,
  roles,
  allowedRoles,
  routePermissions,
  permissionDeniedRedirectState,
  fallback,
  ...rest
}) => {
  const hasPermissionToAccess = hasRouteAccess({ auth, roles, allowedRoles, routePermissions });

  return (
    <Route
      // eslint-disable-next-line react/jsx-props-no-spreading
      {...rest}
      render={props => {
        if (!auth.isAuthenticated) {
          return <Redirect to={{ pathname: '/login', state: { from: props.location } }} />;
        }
        if (routePermissions && !hasPermissionToAccess) {
          return (
            <Redirect
              to={{
                pathname: '/dashboard',
                state: { from: props.location, ...permissionDeniedRedirectState },
              }}
            />
          );
        }
        // eslint-disable-next-line react/jsx-props-no-spreading, no-nested-ternary
        return Component && fallback ? (
          <Suspense
            fallback={
              <div className="d-flex justify-content-center">
                <i className="fa fa-spinner fa-pulse" />
              </div>
            }
          >
            {' '}
            {/* eslint-disable-next-line react/jsx-props-no-spreading */}
            <Component {...props} />{' '}
          </Suspense>
        ) : Component ? (
          <Component {...props} />
        ) : (
          render(props)
        );
      }}
    />
  );
};

const mapStateToProps = state => ({
  auth: state.auth,
  roles: state.role.roles,
});

export default connect(mapStateToProps)(ProtectedRoute);
