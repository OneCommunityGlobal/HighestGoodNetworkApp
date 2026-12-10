import { useEffect, useState, useRef, useContext } from 'react';
import { Button, Dropdown, Form, Input } from 'reactstrap';
import { toast } from 'react-toastify';
import { connect } from 'react-redux';
import { getAllUserProfile } from '~/actions/userManagement';
import styles from './PermissionsManagement.module.css';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import { ModalContext } from '~/context/ModalContext';
// eslint-disable-next-line no-unused-vars
import { boxStyle, boxStyleDark } from '~/styles';
import {
  DEV_ADMIN_ACCOUNT_EMAIL_DEV_ENV_ONLY,
  DEV_ADMIN_ACCOUNT_CUSTOM_WARNING_MESSAGE_DEV_ENV_ONLY,
  PROTECTED_ACCOUNT_MODIFICATION_WARNING_MESSAGE,
  permissions,
} from '../../utils/constants';
import { cantUpdateDevAdminDetails } from '../../utils/permissions';
import PermissionList from './PermissionList';
import { addNewRole, getAllRoles } from '../../actions/role';
import CircularProgress from '@mui/material/CircularProgress';
import ReminderModal from './ReminderModal';
import PermissionChangesList from './PermissionChangesList';
import { hasUserPermissionChanges } from './permissionChanges';
import { findMissingNeedsForChange } from './permissionPairs';
import toastMissingNeeds from './missingNeedsToast';
import appStyles from '~/App.module.css';

function UserPermissionsPopUp({
  allUserProfiles,
  closePopUp,
  getAllUsers,
  roles,
  authUser,
  setReminderModal,
  reminderModal,
  modalStatus,
  darkMode,
  getChangeLogs,
}) {
  const [searchText, onInputChange] = useState('');
  const [actualUserProfile, setActualUserProfile] = useState();
  const [userPermissions, setUserPermissions] = useState();
  const [userRemovedDefaultPermissions, setUserRemovedDefaultPermissions] = useState(); // defulat perms taht were deleted
  const [isOpen, setIsOpen] = useState(false);
  const [isInputFocus, setIsInputFocus] = useState(false);
  const [actualUserRolePermission, setActualUserRolePermission] = useState();
  const [selectedAccount, setSelectedAccount] = useState('');
  const [toastShown, setToastShown] = useState(false);
  const [isLoading, setisLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { updateModalStatus } = useContext(ModalContext);

  // Unsaved changes = the lists on screen differ from the saved user's lists.
  const isDirty = hasUserPermissionChanges({
    savedFront: actualUserProfile?.permissions?.frontPermissions,
    draftFront: userPermissions,
    savedRemoved: actualUserProfile?.permissions?.removedDefaultPermissions,
    draftRemoved: userRemovedDefaultPermissions,
  });

  // Keep the shared flag in step with that comparison, so the parent keeps the pop-up open
  // only while there really is something to save.
  useEffect(() => {
    updateModalStatus(isDirty);
  }, [isDirty]);

  // An Add/Delete that changed nothing (e.g. Delete on a category the user's role already
  // covers) still turns the flag on; turn it off again so X/Esc can close the pop-up.
  useEffect(() => {
    if (modalStatus && !isDirty) updateModalStatus(false);
  }, [modalStatus, isDirty]);

  const roleDefaults = actualUserRolePermission || [];
  // Role defaults minus removed ones, plus the user's own extras
  const whatUserCanDo = (front, removedDefaults) => [
    ...roleDefaults.filter(permission => !(removedDefaults || []).includes(permission)),
    ...(front || []),
  ];

  const changesListProps = {
    saved: whatUserCanDo(
      actualUserProfile?.permissions?.frontPermissions,
      actualUserProfile?.permissions?.removedDefaultPermissions,
    ),
    draft: whatUserCanDo(userPermissions, userRemovedDefaultPermissions),
    roleDefaults,
    emptyText: 'No change to what this user can do',
  };

  const setToDefault = () => {
    setUserPermissions([]);
    setUserRemovedDefaultPermissions([]);
  };

  useEffect(() => {
    setUserPermissions(actualUserProfile?.permissions?.frontPermissions);
    setUserRemovedDefaultPermissions(
      actualUserProfile?.permissions?.removedDefaultPermissions || [],
    );
  }, [actualUserProfile]);

  const refInput = useRef();
  const getUserData = async userId => {
    const url = ENDPOINTS.USER_PROFILE(userId);
    const allUserInfo = await axios.get(url).then(res => res.data);
    setActualUserProfile(allUserInfo);
    setSelectedAccount(`${allUserInfo.firstName} ${allUserInfo.lastName}`);
  };

  useEffect(() => {
    getAllUsers();
    if (actualUserProfile?.role && roles) {
      const roleIndex = roles?.findIndex(({ roleName }) => roleName === actualUserProfile?.role);
      const permissions = roleIndex !== -1 ? roles[roleIndex].permissions : [];
      setActualUserRolePermission(permissions);
    }
  }, [actualUserProfile]);

  const updateProfileOnSubmit = async e => {
    e.preventDefault();
    const shouldPreventEdit = cantUpdateDevAdminDetails(actualUserProfile?.email, authUser.email);
    if (shouldPreventEdit) {
      setIsSubmitting(false);
      if (actualUserProfile?.email === DEV_ADMIN_ACCOUNT_EMAIL_DEV_ENV_ONLY) {
        // eslint-disable-next-line no-alert, prettier/prettier
        alert(DEV_ADMIN_ACCOUNT_CUSTOM_WARNING_MESSAGE_DEV_ENV_ONLY);
      } else {
        // eslint-disable-next-line no-alert, prettier/prettier
        alert(PROTECTED_ACCOUNT_MODIFICATION_WARNING_MESSAGE);
      }
      return false;
    }

    if (searchText === '') {
      toast.error('Please type the name of a user.');
      return false;
    }

    // Stop if this change leaves the user with a permission that is missing one it needs
    const missingNeeds = findMissingNeedsForChange(changesListProps.saved, changesListProps.draft);
    if (missingNeeds.length > 0) {
      toastMissingNeeds(missingNeeds);
      return false;
    }

    const userId = actualUserProfile?._id;
    const url = `${ENDPOINTS.PERMISSION_MANAGEMENT_UPDATE()}/user/${userId}`;
    const permissionData = {
      permissions: {
        frontPermissions: userPermissions,
        removedDefaultPermissions: userRemovedDefaultPermissions,
      },
      requestor: authUser, // Fixed: use authUser instead of req.body.requestor
    };

    setisLoading(true);
    axios
      .patch(url, permissionData)
      .then(() => {
        if (!toastShown) {
          const SUCCESS_MESSAGE = `
            Permissions have been updated successfully. 
            Please inform the user to log out and log back in for the new permissions to take effect.`;
          toast.success(SUCCESS_MESSAGE, {
            autoClose: 10000,
          });
          setToastShown(true);
        }
        updateModalStatus(false);
        closePopUp();
        getAllUsers();
        getChangeLogs();
      })
      .catch(err => {
        const ERROR_MESSAGE = `
          Permission update failed. ${err}
        `;
        toast.error(ERROR_MESSAGE, {
          autoClose: 10000,
        });
      })
      .finally(() => {
        setIsSubmitting(false);
        setisLoading(false);
      });
    // false above = the save did not start, so the reminder card stays
    return true;
  };
  useEffect(() => {
    refInput.current.focus();
  }, []);
  useEffect(() => {
    if (!modalStatus) {
      setToastShown(false);
    }
  }, [modalStatus]);

  //prettier-ignore
  const normalizeSearchInput = text => text.toLowerCase().split('').filter(char => char !== ' ').join('');

  const filteredUsers = allUserProfiles
    // eslint-disable-next-line array-callback-return, consistent-return
    .filter(user => {
      if (
        //prettier-ignore
        normalizeSearchInput(user.firstName).includes(normalizeSearchInput(searchText)) ||
        //prettier-ignore
        normalizeSearchInput(user.lastName).includes(normalizeSearchInput(searchText)) ||
        //prettier-ignore
        normalizeSearchInput(`${user.firstName} ${user.lastName}`).includes(normalizeSearchInput(searchText))
      ) {
        if (user.isActive) {
          return user;
        }
      }
    });

  return (
    <>
      {isDirty && modalStatus && (
        <ReminderModal
          setReminderModal={setReminderModal}
          reminderModal={reminderModal}
          updateProfileOnSubmit={updateProfileOnSubmit}
          changedAccount={selectedAccount}
          darkMode={darkMode}
        >
          <PermissionChangesList {...changesListProps} scrollable />
        </ReminderModal>
      )}
      <Form
        id={styles['manage__user-permissions']}
        onSubmit={e => {
          updateProfileOnSubmit(e);
        }}
        autoComplete="off"
      >
        <div
          className={darkMode ? styles['text-space-cadet'] : ''}
          style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: '5px' }}
        >
          <h4 className={styles['user-permissions-pop-up__title']}>
            User name<span className="red-asterisk">* </span>:
          </h4>
          <Button
            type="button"
            color="success"
            // eslint-disable-next-line no-unused-vars
            onClick={e => {
              setToDefault();
            }}
            disabled={!actualUserProfile}
            style={boxStyle}
          >
            Reset to Default
          </Button>
        </div>
        <Dropdown
          isOpen={isOpen}
          toggle={() => {
            setIsOpen(!isOpen);
          }}
          style={{ width: '100%', marginRight: '5px' }}
        >
          <Input
            type="search"
            value={searchText}
            innerRef={refInput}
            // Opens on a click (or typing, below), not on focus: the box gets the cursor by itself
            // when the pop-up opens, and the list should not drop down until the person asks.
            onClick={() => {
              setIsInputFocus(true);
              setIsOpen(true);
            }}
            onChange={e => {
              onInputChange(e.target.value);
              setIsOpen(true);
            }}
            placeholder="Shows only ACTIVE users"
            className={darkMode ? `${appStyles['bg-darkmode-liblack']} text-light border-0` : ''}
            autoComplete="off"
            name="user-search"
          />
          {isInputFocus || (searchText !== '' && allUserProfiles && allUserProfiles.length > 0) ? (
            <div
              tabIndex="-1"
              role="menu"
              aria-hidden="false"
              className={`dropdown-menu${isOpen ? ` show ${styles['dropdown__user-perms']}` : ''} ${
                darkMode ? `${appStyles['bg-darkmode-liblack']} text-light` : ''
              }`}
              style={{ marginTop: '0px', width: '100%' }}
            >
              {filteredUsers.length > 0 ? (
                filteredUsers.map(user => (
                  <div
                    className={styles['user__auto-complete']}
                    key={user._id}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      onInputChange(`${user.firstName} ${user.lastName}`);
                      setIsOpen(false);
                      setActualUserProfile(user);
                      getUserData(user._id);
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        onInputChange(`${user.firstName} ${user.lastName}`);
                        setIsOpen(false);
                        setActualUserProfile(user);
                        getUserData(user._id);
                      }
                    }}
                  >
                    {user.firstName} {user.lastName}
                  </div>
                ))
              ) : (
                <div className="user__auto-complete text-center">No users found</div>
              )}
            </div>
          ) : (
            // eslint-disable-next-line react/jsx-no-useless-fragment
            <></>
          )}
        </Dropdown>
        <div>
          <h4
            className={`${styles['user-permissions-pop-up__title']} ${
              darkMode ? styles['text-space-cadet'] : ''
            }`}
          >
            Permissions:
          </h4>
          <ul className={styles['user-role-tab__permission-list']}>
            <PermissionList
              rolePermissions={userPermissions}
              immutablePermissions={actualUserRolePermission}
              editable={!!actualUserProfile}
              editPermission={permissions.putUserProfilePermissions}
              setPermissions={setUserPermissions}
              removedDefaultPermissions={userRemovedDefaultPermissions}
              setRemovedDefaultPermissions={setUserRemovedDefaultPermissions}
            />
          </ul>
        </div>
        {isDirty && <PermissionChangesList {...changesListProps} />}
        <Button
          type="submit"
          id="manage__user-permissions"
          color="primary"
          size="lg"
          block
          style={{ ...boxStyle, marginTop: '1rem' }}
        >
          {isLoading ? <CircularProgress size={24} color="inherit" /> : 'Submit'}
        </Button>
      </Form>
    </>
  );
}

const mapStateToProps = state => ({
  authUser: state.auth.user,
  roles: state.role.roles,
  allUserProfiles: state.allUserProfiles.userProfiles,
  permissionsUser: state.auth.permissions,
  darkMode: state.theme.darkMode,
});

const mapDispatchToProps = dispatch => ({
  getAllRoles: () => dispatch(getAllRoles()),
  addNewRole: newRole => dispatch(addNewRole(newRole)),
  getAllUsers: () => dispatch(getAllUserProfile()),
});

export default connect(mapStateToProps, mapDispatchToProps)(UserPermissionsPopUp);
