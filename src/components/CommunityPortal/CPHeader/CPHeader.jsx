import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  NavItem,
  NavLink,
  UncontrolledDropdown,
  DropdownToggle,
  DropdownMenu,
  DropdownItem,
} from 'reactstrap';
import { permissions } from '../../../utils/constants';
import BellNotification from '~/components/Header/BellNotification';
import PortalHeaderLayout, {
  connectPortalHeader,
  getHeaderDropdownClasses,
} from '~/components/Header/PortalHeaderLayout';
import { useHeaderController } from '../../../hooks/useHeaderEffects';
import {
  DASHBOARD,
  REPORTS,
  OTHER_LINKS,
  USER_MANAGEMENT,
  BADGE_MANAGEMENT,
  PROJECTS,
  TEAMS,
  PERMISSIONS_MANAGEMENT,
  ACTIVITY,
  PARTICIPATION,
  RESOURCE_USAGE,
  CALENDAR,
  EVENT_PERSONALIZATION,
  ACTIVITIES,
  REGISTRATION,
  SEND_EMAILS,
  ACTIVITY_RESOURCE_MANGEMENT,
  ACTIVITY_RESOURCE_USAGE,
  EVENT_DATABASE_DESIGN,
} from '../../../languages/en/ui';
import styles from '../../Header/Header.module.css';

const CP_ACTIVITY_ITEMS = [
  { to: '/communityportal/activities', label: ACTIVITIES },
  { to: '/communityportal/activities/registration', label: REGISTRATION },
  { to: '/communityportal/database/design', label: EVENT_DATABASE_DESIGN },
];

const CP_REPORT_ITEMS = [
  { to: '/communityportal/reports/participation', label: PARTICIPATION },
  { to: '/communityportal/reports/resourceusage', label: RESOURCE_USAGE },
  { to: '/communityportal/reports/event/personalization', label: EVENT_PERSONALIZATION },
];

export function Header(props) {
  const dispatch = useDispatch();
  const { darkMode } = props;
  const controller = useHeaderController(props, dispatch, { includeTaskEditSuggestions: true });

  const { isAuthenticated } = props.auth;
  const { isAuthUser, displayUserId, canInteractWithViewingUser } = controller;
  const canCheckAsViewingUser = !isAuthUser && canInteractWithViewingUser;
  const hasAnyPermission = permissionKeys =>
    permissionKeys.some(key => props.hasPermission(key, canCheckAsViewingUser));

  const canAccessUserManagement = hasAnyPermission([
    permissions.postUserProfile,
    permissions.deleteUserProfile,
    permissions.changeUserStatus,
    permissions.getUserProfiles,
  ]);
  const canAccessBadgeManagement = hasAnyPermission([
    permissions.seeBadges,
    permissions.createBadges,
    permissions.updateBadges,
    permissions.deleteBadges,
  ]);
  const canAccessProjects = hasAnyPermission([
    permissions.postProject,
    permissions.deleteProject,
    permissions.deleteArchivedProject,
    permissions.putProject,
    permissions.getProjectMembers,
    permissions.assignProjectToUsers,
    permissions.postWbs,
    permissions.deleteWbs,
    permissions.postTask,
    permissions.updateTask,
    permissions.deleteTask,
  ]);
  const canUpdateTask = props.hasPermission(permissions.updateTask, canCheckAsViewingUser);
  const canAccessTeams = hasAnyPermission([
    permissions.postTeam,
    permissions.putTeam,
    permissions.deleteTeam,
    permissions.assignTeamToUsers,
  ]);
  const canAccessPopups = hasAnyPermission([permissions.createPopup, permissions.updatePopup]);
  const canAccessSendEmails = props.hasPermission(permissions.sendEmails, !isAuthUser);
  const canAccessPermissionsManagement = hasAnyPermission([
    permissions.postRole,
    permissions.putRole,
    permissions.deleteRole,
    permissions.putUserProfilePermissions,
  ]);

  const { fontColor, dropdownMenuClass } = getHeaderDropdownClasses(darkMode);
  const otherLinksItems = [
    { show: canAccessUserManagement, to: '/usermanagement', label: USER_MANAGEMENT },
    { show: canAccessBadgeManagement, to: '/badgemanagement', label: BADGE_MANAGEMENT },
    { show: canAccessProjects, to: '/projects', label: PROJECTS },
    { show: canAccessTeams, to: '/teams', label: TEAMS },
    { show: canAccessSendEmails, to: '/announcements', label: SEND_EMAILS },
    {
      show: isAuthenticated,
      to: '/communityportal/activity/:activityid/resources',
      label: ACTIVITY_RESOURCE_MANGEMENT,
    },
    {
      show: isAuthenticated,
      to: '/communityportal/activity/:activityid/resourcesusage',
      label: ACTIVITY_RESOURCE_USAGE,
    },
  ];
  const canShowOtherLinks =
    canAccessUserManagement ||
    canAccessBadgeManagement ||
    canAccessProjects ||
    canAccessTeams ||
    canAccessPopups ||
    canAccessSendEmails ||
    canAccessPermissionsManagement;

  return (
    <PortalHeaderLayout
      isAuthenticated={isAuthenticated}
      darkMode={darkMode}
      controller={controller}
      profileRoute="/communityportal/profile"
      userEmail={props.userProfile?.email || ''}
      navClassName={`ml-auto ${styles.menuContainer} mr-3`}
      canUpdateTask={canUpdateTask}
      taskEditSuggestionCount={props.taskEditSuggestionCount}
    >
      <NavItem>
        <NavLink tag={Link} to="/communityportal">
          <span>{DASHBOARD}</span>
        </NavLink>
      </NavItem>

      <UncontrolledDropdown nav inNavbar>
        <DropdownToggle nav caret>
          <span>{ACTIVITY}</span>
        </DropdownToggle>
        <DropdownMenu className={dropdownMenuClass}>
          {CP_ACTIVITY_ITEMS.map(({ to, label }) => (
            <DropdownItem key={to} tag={Link} to={to} className={fontColor}>
              {label}
            </DropdownItem>
          ))}
        </DropdownMenu>
      </UncontrolledDropdown>

      <NavItem>
        <NavLink tag={Link} to="/communityportal/calendar">
          <span>{CALENDAR}</span>
        </NavLink>
      </NavItem>

      <UncontrolledDropdown nav inNavbar>
        <DropdownToggle nav caret>
          <span>{REPORTS}</span>
        </DropdownToggle>
        <DropdownMenu className={dropdownMenuClass}>
          {CP_REPORT_ITEMS.map(({ to, label }) => (
            <DropdownItem key={to} tag={Link} to={to} className={fontColor}>
              {label}
            </DropdownItem>
          ))}
        </DropdownMenu>
      </UncontrolledDropdown>

      <NavItem className={styles.hideInMobile}>
        <BellNotification userId={displayUserId} />
      </NavItem>

      {canShowOtherLinks && (
        <UncontrolledDropdown nav inNavbar>
          <DropdownToggle nav caret>
            <span>{OTHER_LINKS}</span>
          </DropdownToggle>
          <DropdownMenu className={dropdownMenuClass}>
            {otherLinksItems
              .filter(item => item.show)
              .map(({ to, label }) => (
                <DropdownItem key={to} tag={Link} to={to} className={fontColor}>
                  {label}
                </DropdownItem>
              ))}
            {canAccessPermissionsManagement && (
              <>
                <DropdownItem divider className={styles.hideInMobile} />
                <DropdownItem tag={Link} to="/permissionsmanagement" className={fontColor}>
                  {PERMISSIONS_MANAGEMENT}
                </DropdownItem>
              </>
            )}
          </DropdownMenu>
        </UncontrolledDropdown>
      )}
    </PortalHeaderLayout>
  );
}

export default connectPortalHeader(Header);
