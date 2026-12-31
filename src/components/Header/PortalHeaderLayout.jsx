import PropTypes from 'prop-types';
import { connect } from 'react-redux';
import { Link } from 'react-router-dom';
import { Navbar, NavbarToggler, Nav, NavItem, NavLink } from 'reactstrap';
import { getHeaderData } from '../../actions/authActions';
import { getAllRoles } from '../../actions/role';
import hasPermission from '../../utils/permissions';
import BellNotification from './BellNotification';
import UserProfileLink from './UserProfileLink';
import UserInfoDropdown from './UserInfoDropdown';
import Timer from '../Timer/Timer';
import OwnerMessage from '../OwnerMessage/OwnerMessage';
import Logout from '../Logout/Logout';
import styles from './Header.module.css';
import useCompactHeaderNavigation from './useCompactHeaderNavigation';

export const getHeaderDropdownClasses = darkMode => ({
  fontColor: darkMode
    ? `${styles.darkDropdownText} ${styles.darkDropdownItem}`
    : `${styles.mobileDropdownText} ${styles.mobileDropdownItem}`,
  dropdownMenuClass: `${styles.noMaxHeight} ${
    darkMode ? styles.darkMenuDropdown : styles.mobileMenuDropdown
  }`,
});

const portalHeaderMapStateToProps = state => ({
  auth: state.auth,
  userProfile: state.userProfile,
  taskEditSuggestionCount: state.taskEditSuggestions.count,
  role: state.role,
  notification: state.notification,
  darkMode: state.theme.darkMode,
});

export const connectPortalHeader = Component =>
  connect(portalHeaderMapStateToProps, {
    getHeaderData,
    getAllRoles,
    hasPermission,
  })(Component);

const controllerPropType = PropTypes.shape({
  isOpen: PropTypes.bool,
  setIsOpen: PropTypes.func.isRequired,
  logoutPopup: PropTypes.bool,
  setLogoutPopup: PropTypes.func,
  firstName: PropTypes.string,
  profilePic: PropTypes.string,
  displayUserId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  collapseRef: PropTypes.shape({ current: PropTypes.any }).isRequired,
  toggleRef: PropTypes.shape({ current: PropTypes.any }).isRequired,
  openModal: PropTypes.func.isRequired,
  toggle: PropTypes.func.isRequired,
});

export function HeaderRightSection({
  controller,
  profileRoute,
  profileVariant,
  profileLinkClassName,
  userEmail,
  darkMode,
  headerClassName,
  disabled,
  bellNotificationProps,
  navClassName,
  canUpdateTask,
  taskEditSuggestionCount,
  children,
}) {
  const {
    displayUserId,
    firstName,
    profilePic,
    openModal,
    isOpen,
    setIsOpen,
    toggle,
    toggleRef,
    collapseRef,
  } = controller;
  const { fontColor, dropdownMenuClass } = getHeaderDropdownClasses(darkMode);
  const navigationRef = useCompactHeaderNavigation();

  return (
    <div ref={navigationRef} className={styles.rightSection}>
      <div className={styles.userInfoRow}>
        <BellNotification userId={displayUserId} {...bellNotificationProps} />
        <UserProfileLink
          profileRoute={profileRoute}
          displayUserId={displayUserId}
          profilePic={profilePic}
          className={profileLinkClassName}
          variant={profileVariant}
        />
        <UserInfoDropdown
          firstName={firstName}
          displayUserId={displayUserId}
          profileRoute={profileRoute}
          userEmail={userEmail}
          darkMode={darkMode}
          onLogout={openModal}
          dropdownMenuClass={dropdownMenuClass}
          dropdownItemClass={fontColor}
          headerClassName={headerClassName}
          disabled={disabled}
        />
      </div>

      <NavbarToggler
        onClick={toggle}
        ref={toggleRef}
        className={styles.navbarToggler}
        aria-label="Toggle navigation"
      />

      <div
        ref={collapseRef}
        className={`${styles.navCollapse} ${isOpen ? styles.navCollapseOpen : ''}`}
        role="menu"
        tabIndex={-1}
        onKeyDown={e => {
          if (e.key === 'Escape') setIsOpen(false);
        }}
      >
        <Nav data-header-navigation className={navClassName} navbar>
          {canUpdateTask && (
            <NavItem>
              <NavLink tag={Link} to="/taskeditsuggestions" disabled={disabled}>
                <div className={`${styles.redBackGroupHeader} ${styles.hideInMobile}`}>
                  <span>{taskEditSuggestionCount}</span>
                </div>
                <span className={styles.showInMobile}>
                  Task Edit Suggestion ({taskEditSuggestionCount})
                </span>
              </NavLink>
            </NavItem>
          )}
          {children}
        </Nav>
      </div>
    </div>
  );
}

HeaderRightSection.propTypes = {
  controller: controllerPropType.isRequired,
  profileRoute: PropTypes.string.isRequired,
  profileVariant: PropTypes.oneOf(['image', 'circle']),
  profileLinkClassName: PropTypes.string,
  userEmail: PropTypes.string,
  darkMode: PropTypes.bool,
  headerClassName: PropTypes.string,
  disabled: PropTypes.bool,
  bellNotificationProps: PropTypes.shape({
    hasMeetingNotification: PropTypes.bool,
    meetingNotificationCount: PropTypes.number,
    onMeetingNotificationClick: PropTypes.func,
  }),
  navClassName: PropTypes.string.isRequired,
  canUpdateTask: PropTypes.bool,
  taskEditSuggestionCount: PropTypes.number,
  children: PropTypes.node,
};

HeaderRightSection.defaultProps = {
  profileVariant: 'image',
  profileLinkClassName: '',
  userEmail: '',
  darkMode: false,
  headerClassName: '',
  disabled: false,
  bellNotificationProps: {},
  canUpdateTask: false,
  taskEditSuggestionCount: 0,
  children: null,
};

function PortalHeaderLayout({ isAuthenticated, controller, children, ...rightSectionProps }) {
  const { logoutPopup, setLogoutPopup } = controller;

  return (
    <div className={`${styles.headerWrapper}`} data-testid="header">
      <Navbar className={`py-1 ${styles.navbar}`} color="dark" dark expand="xl">
        {logoutPopup && <Logout open={logoutPopup} setLogoutPopup={setLogoutPopup} />}

        <div className={styles.headerRow}>
          <div className={styles.leftSection}>{isAuthenticated && <Timer />}</div>

          <div className={styles.centerSection}>
            {isAuthenticated && (
              <div className={`${styles.navbarOwnerMessage} ${styles.showInTablet}`}>
                <OwnerMessage />
              </div>
            )}
          </div>

          <HeaderRightSection controller={controller} {...rightSectionProps}>
            {children}
          </HeaderRightSection>
        </div>
      </Navbar>
    </div>
  );
}

PortalHeaderLayout.propTypes = {
  isAuthenticated: PropTypes.bool,
  controller: controllerPropType.isRequired,
  children: PropTypes.node,
};

PortalHeaderLayout.defaultProps = {
  isAuthenticated: false,
  children: null,
};

export default PortalHeaderLayout;
