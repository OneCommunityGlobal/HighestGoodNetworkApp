import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faEdit, faSave } from '@fortawesome/free-solid-svg-icons';
import axios from 'axios';
import { toast } from 'react-toastify';
import { getAllUserProfile, finishUserInfoUpdate } from '../../actions/userManagement';
import { ENDPOINTS } from '~/utils/URL';
import userTableDataPermissions from '../../utils/userTableDataPermissions';
import PropTypes from 'prop-types';
import {
  ACTIVE,
  FIRST_NAME,
  LAST_NAME,
  ROLE,
  TITLE,
  EMAIL,
  WKLY_COMMITTED_HRS,
  PAUSE,
  USER_RESUME_DATE,
  MANAGE_FINAL_DAY,
  USER_START_DATE,
  USER_END_DATE,
} from '../../languages/en/ui';
import styles from './usermanagement.module.css';

/**
 * The header row of the user table.
 */
const UserTableHeaderComponent = ({ authUser, roleSearchText, darkMode, editUser, enableEditUserInfo, disableEditUserInfo, isMobile, mobileFontSize }) => {
    const authRole = authUser?.role;
    const dispatch = useDispatch();
    const defaultEditFlags = {
       first: 1,
       last: 1,
       role: 1,
       jobTitle: 1,
       email: 1,
       weeklycommittedHours: 1,
       startDate: 1,
       endDate: 1,
   };
    const [editFlag, setEditFlag] = useState(editUser ?? defaultEditFlags);
    const updatedUserData = useSelector(state => state.userProfileEdit.newUserData);
    const saveUserInformation = async updatedData => {
      if (!Array.isArray(updatedData) || updatedData.length === 0) return;

      try {
        const requestor = authUser;
        const roleUpdateData = updatedUserData.filter(change => change.item === 'role')
        const allUpdatedUsers = await Promise.all(
          roleUpdateData.map(async roleUpdate =>
            axios.get(ENDPOINTS.USER_PROFILE(roleUpdate.user_id)),
          ),
        );
        const response = await axios.patch(
          ENDPOINTS.USER_PROFILE_UPDATE,
          updatedData
        );

        if (response.status >= 200 && response.status < 300) {
          let roleChangeRegressed = false;
          await Promise.all(
            roleUpdateData.map(async roleUpdate => {
              const permissionURL = `${ENDPOINTS.PERMISSION_MANAGEMENT_UPDATE()}/user/${roleUpdate.user_id}`;
              const user = allUpdatedUsers.find(( user ) => user?.data?._id === roleUpdate.user_id)
              const permissions = {
                frontPermissions: user.data?.permissions.frontPermissions,
                removedDefaultPermissions: user.data.permissions?.removedDefaultPermissions,
              };
              const permissionData = {
                previousRole: user.data.role,
                newRole: roleUpdate.value,
                permissions: permissions,
                requestor: requestor,
              }
              try {
                await axios.patch(permissionURL, permissionData)
              } catch (err) {
                try {
                  // Rollback changes made to specific user where permission updating fails
                  // But would not prevent or undo changes made to others in the same group.
                  const userRegressionData = { item: 'role', user_id: roleUpdate.user_id, value: user.data.role}
                  await axios.patch(ENDPOINTS.USER_PROFILE_UPDATE, userRegressionData);
                  roleChangeRegressed = true;
                } catch (rollbackError) {
                  // rollback failure is indicated to the user; no additional handling required
                  toast.error('Error occurring during rollback attempt, so some user states may be inconsistent')
                }
              }
            }),
          );

          const toastId = toast.success('Saving Data...', { autoClose: false });

          // Clear pending edits only after a successful save.
          dispatch(finishUserInfoUpdate());

          await dispatch(getAllUserProfile());

          toast.update(toastId, {
            render: roleChangeRegressed ? 
            'Date Update Completed but Atleast One Role Change Failed (Have Logs on Permissions Management Checked to Verify Successful Role Updates).' 
            : 'Data Updated successfully !',
            type: toast.TYPE.SUCCESS,
            isLoading: false,
            autoClose: 3000,
          });

          return true;
        }

        toast.error('Error Updating Data!');
        return false;
      } catch (error) {
        toast.error('Error Updating Data ! ');
        return false;
      }
    };
    const darkModeStyle = darkMode ? { color: 'white', backgroundColor: '#364456' } : { backgroundColor: "#f0f8ff",color:"black"};
    const enableEdit = value => {
      setEditFlag(value);
      enableEditUserInfo(value);
    };
    
    const disableEdit = async value => {
        if (updatedUserData.length > 0) {
          const saved = await saveUserInformation(updatedUserData);

          if (!saved) {
            return;
          }
        }

        setEditFlag(value);
        disableEditUserInfo(value);
      };


    return (
      <tr className={darkMode ? 'bg-space-cadet' : ''}
          style={{fontSize: isMobile ? mobileFontSize : 'initial'}}
      >
        <th scope="col" className={styles.userManagementColActive} style={darkModeStyle}>
          {ACTIVE}
        </th>
        <th scope="col" id="usermanagement_first" className="p-auto" style={darkModeStyle}>
        <div className={styles.userManagementHeaderCell}>
            <span className="m-auto">{FIRST_NAME}</span>
            {(() => {
              if (authRole === 'Owner') {
                if (editFlag.first === 1) {
                  return (
                    <FontAwesomeIcon
                      icon={faEdit}
                      className={styles.editbutton}
                      aria-label="Edit first name"
                      onClick={() => enableEdit({ ...editFlag, first: 0 })}
                    />
                  );
                }
                return (
                  <FontAwesomeIcon
                    icon={faSave}
                    className={styles.editbutton}
                    aria-label="Save first name"
                    onClick={() => disableEdit({ ...editFlag, first: 1 })}
                  />
                );
              }
              return <> </>;
            })()}
          </div>
        </th>
        <th scope="col" id="usermanagement_last_name" className="" style={darkModeStyle}>
        <div className={styles.userManagementHeaderCell}>
            <span className="m-auto">{LAST_NAME}</span>
            {(() => {
              if (authRole === 'Owner') {
                if (editFlag.last === 1) {
                  return (
                    <FontAwesomeIcon
                      icon={faEdit}
                      className={styles.editbutton}
                      onClick={() => enableEdit({ ...editFlag, last: 0 })}
                    />
                  );
                }
                return (
                  <FontAwesomeIcon
                    icon={faSave}
                    className={styles.editbutton}
                    onClick={() => disableEdit({ ...editFlag, last: 1 })}
                  />
                );
              }
              return <> </>;
            })()}
          </div>
        </th>
        <th scope="col" className={styles.roleCell} style={darkModeStyle}>
        <div className={styles.userManagementHeaderCell}>
            <span className="m-auto">{ROLE}</span>
            {(() => {
              if (authRole === 'Owner') {
                if (editFlag.role === 1) {
                  return (
                    <FontAwesomeIcon
                      icon={faEdit}
                      className={styles.editbutton}
                      onClick={() => enableEdit({ ...editFlag, role: 0 })}
                    />
                  );
                }
                return (
                  <FontAwesomeIcon
                    icon={faSave}
                    className={styles.editbutton}
                    onClick={() => disableEdit({ ...editFlag, role: 1 })}
                  />
                );
              }
              return <> </>;
            })()}
          </div>
        </th>
        <th scope="col" className={styles.titleClamp} style={darkModeStyle}>
          <div>
          <div className={styles.userManagementHeaderCell}>
              <span className="m-auto">{TITLE}</span>
              {(() => {
                if (authRole === 'Owner') {
                  if (editFlag.jobTitle === 1) {
                    return (
                      <FontAwesomeIcon
                        icon={faEdit}
                        className={styles.editbutton}
                        onClick={() => enableEdit({ ...editFlag, jobTitle: 0 })}
                      />
                    );
                  }
                  return (
                    <FontAwesomeIcon
                      icon={faSave}
                      className={styles.editbutton}
                      onClick={() => disableEdit({ ...editFlag, jobTitle: 1 })}
                    />
                  );
                }
                return <> </>;
              })()}
            </div>
          </div>
        </th>

        <th scope="col" id="usermanagement_email" style={darkModeStyle}>
        <div className={styles.userManagementHeaderCell}>
            <span className="m-auto text-center">{EMAIL}</span>
            {(() => {
              if (authRole === 'Owner') {
                if (editFlag.email === 1) {
                  return (
                    <FontAwesomeIcon
                      icon={faEdit}
                      className={styles.editbutton}
                      onClick={() => enableEdit({ ...editFlag, email: 0 })}
                    />
                  );
                }
                return (
                  <FontAwesomeIcon
                    icon={faSave}
                    className={styles.editbutton}
                    onClick={() => disableEdit({ ...editFlag, email: 1 })}
                  />
                );
              }
              return <> </>;
            })()}
          </div>
        </th>
        <th scope="col" id="usermanagement_hrs" style={darkModeStyle}>
        <div className={styles.userManagementHeaderCell}>
            <span className="m-auto">{WKLY_COMMITTED_HRS}</span>
            {(() => {
              if (authRole === 'Owner') {
                if (editFlag.weeklycommittedHours === 1) {
                  return (
                    <FontAwesomeIcon
                      icon={faEdit}
                      className={styles.editbutton}
                      onClick={() => enableEdit({ ...editFlag, weeklycommittedHours: 0 })}
                    />
                  );
                }
                return (
                  <FontAwesomeIcon
                    icon={faSave}
                    className={styles.editbutton}
                    onClick={() => disableEdit({ ...editFlag, weeklycommittedHours: 1 })}
                  />
                );
              }
              return <> </>;
            })()}
          </div>
        </th>

        <th scope="col" id="usermanagement_pause" style={darkModeStyle}>
          <div className="text-center m-auto">{PAUSE}</div>
        </th>

        <th scope="col" id="usermanagement_requested_time_off" style={darkModeStyle}>
        <div
          className="text-center m-auto"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
        >
          <span>Req.</span>
          <i
            className="fa fa-clock-o"
            aria-hidden="true"
            title="time"
            style={{
              fontSize: '14px',
              color: darkMode ? 'lightgray' : 'black',
            }}
          />
          <span>off</span>
        </div>
        </th>

        <th scope="col" id="usermanagement_finalday" style={darkModeStyle}>
          <div className="text-center m-auto">{MANAGE_FINAL_DAY}</div>
        </th>

        <th scope="col" className={styles.userManagementColResumeDate} style={darkModeStyle}>
          <div className="text-center m-auto">{USER_RESUME_DATE}</div>
        </th>

        <th scope="col" className={styles.userManagementColResumeDate} style={darkModeStyle}>
        <div className={styles.userManagementHeaderCell}>
            <span className="m-auto text-center">{USER_START_DATE}</span>
            {(() => {
              if (authRole === 'Owner') {
                if (editFlag.startDate === 1) {
                  return (
                    <FontAwesomeIcon
                      icon={faEdit}
                      className={styles.editbutton}
                      onClick={() => enableEdit({ ...editFlag, startDate: 0 })}
                    />
                  );
                }
                return (
                  <FontAwesomeIcon
                    icon={faSave}
                    className={styles.editbutton}
                    onClick={() => disableEdit({ ...editFlag, startDate: 1 })}
                  />
                );
              }
              return <> </>;
            })()}
          </div>
        </th>

        <th scope="col" className={styles.userManagementColResumeDate} style={darkModeStyle}>
        <div className={styles.userManagementHeaderCell}>
            <span className="m-auto text-center">{USER_END_DATE}</span>
            {(() => {
              if (authRole === 'Owner') {
                if (editFlag.endDate === 1) {
                  return (
                    <FontAwesomeIcon
                      icon={faEdit}
                      className={styles.editbutton}
                      onClick={() => enableEdit({ ...editFlag, endDate: 0 })}
                    />
                  );
                }
                return (
                  <FontAwesomeIcon
                    icon={faSave}
                    className={styles.editbutton}
                    onClick={() => disableEdit({ ...editFlag, endDate: 1 })}
                  />
                );
              }
              return <> </>;
            })()}
          </div>
        </th>

        {userTableDataPermissions(authRole, roleSearchText) && (
          <th scope="col" className={styles.userManagementColDelete} aria-label="Delete User" style={darkModeStyle} />
        )}
      </tr>
    );
  };

UserTableHeaderComponent.propTypes = {
  authUser: PropTypes.object.isRequired,
  roleSearchText: PropTypes.string,
  darkMode: PropTypes.bool,
  editUser: PropTypes.object,
  enableEditUserInfo: PropTypes.func.isRequired,
  disableEditUserInfo: PropTypes.func.isRequired,
  isMobile: PropTypes.bool,
  mobileFontSize: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
 
};

const UserTableHeader = React.memo(UserTableHeaderComponent);
UserTableHeader.displayName = 'UserTableHeader';

export default UserTableHeader;
