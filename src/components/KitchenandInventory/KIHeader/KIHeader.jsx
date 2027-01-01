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
import PortalHeaderLayout, {
  connectPortalHeader,
  getHeaderDropdownClasses,
} from '~/components/Header/PortalHeaderLayout';
import { useHeaderController } from '../../../hooks/useHeaderEffects';
import {
  DASHBOARD,
  PRODUCTION,
  KI_PROCESSING,
  GARDEN_MANAGEMENT,
  ORCHARD_MANAGEMENT,
  ANIMAL_MANAGEMENT,
  ANIMAL_MANAGEMENT_TRACKING,
  RECIPES,
  KI_INVENTORY,
  ORDERS,
  KI_REPORTS,
  FOOD_BARS,
  KI_CALENDAR,
} from '../../../languages/en/ui';
import styles from '../../Header/Header.module.css';
import kiStyles from './KIHeader.module.css';

const KI_PRODUCTION_ITEMS = [
  { to: '/kitchenandinventory/gardenmanagement', label: GARDEN_MANAGEMENT },
  { to: '/kitchenandinventory/orchardmanagement', label: ORCHARD_MANAGEMENT },
  { to: '/kitchenandinventory/animalmanagement', label: ANIMAL_MANAGEMENT },
  { to: '/kitchenandinventory/animalmanagementtracking', label: ANIMAL_MANAGEMENT_TRACKING },
];

const KI_NAV_ITEMS = [
  { to: '/kitchenandinventory/processing', label: KI_PROCESSING },
  { to: '/kitchenandinventory/recipes', label: RECIPES },
  { to: '/kitchenandinventory/inventory', label: KI_INVENTORY },
  { to: '/kitchenandinventory/orders', label: ORDERS },
  { to: '/kitchenandinventory/reports', label: KI_REPORTS },
  { to: '/kitchenandinventory/foodbars', label: FOOD_BARS },
  { to: '/kitchenandinventory/calendar', label: KI_CALENDAR },
];

export function Header(props) {
  const dispatch = useDispatch();
  const { darkMode } = props;
  const controller = useHeaderController(props, dispatch);

  const canUpdateTask = props.hasPermission(
    permissions.updateTask,
    !controller.isAuthUser && controller.canInteractWithViewingUser,
  );
  const { fontColor, dropdownMenuClass } = getHeaderDropdownClasses(darkMode);

  return (
    <PortalHeaderLayout
      isAuthenticated={props.auth.isAuthenticated}
      darkMode={darkMode}
      controller={controller}
      profileRoute="/userprofile"
      profileVariant="circle"
      profileLinkClassName="p-0"
      userEmail={props.userProfile?.email || ''}
      headerClassName={darkMode ? 'text-custom-grey' : styles.mobileDropdownText}
      navClassName={`ml-auto ${kiStyles.kiMenuContainer} mr-3`}
      canUpdateTask={canUpdateTask}
      taskEditSuggestionCount={props.taskEditSuggestionCount}
    >
      <NavItem>
        <NavLink tag={Link} to="/kitchenandinventory/dashboard">
          <span>{DASHBOARD}</span>
        </NavLink>
      </NavItem>

      <UncontrolledDropdown nav inNavbar>
        <DropdownToggle nav caret>
          <span>{PRODUCTION}</span>
        </DropdownToggle>
        <DropdownMenu className={dropdownMenuClass}>
          {KI_PRODUCTION_ITEMS.map(({ to, label }) => (
            <DropdownItem key={to} tag={Link} to={to} className={fontColor}>
              {label}
            </DropdownItem>
          ))}
        </DropdownMenu>
      </UncontrolledDropdown>

      {KI_NAV_ITEMS.map(({ to, label }) => (
        <NavItem key={to}>
          <NavLink tag={Link} to={to}>
            <span>{label}</span>
          </NavLink>
        </NavItem>
      ))}
    </PortalHeaderLayout>
  );
}

export default connectPortalHeader(Header);
