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
const UserTableHeaderComponent = ({ authRole, roleSearchText, darkMode, editUser, enableEditUserInfo, disableEditUserInfo, isMobile, mobileFontSize }) => {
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
        const response = await axios.patch(
          ENDPOINTS.USER_PROFILE_UPDATE,
          updatedData
        );

        if (response.status >= 200 && response.status < 300) {
          const toastId = toast.success('Saving Data...', { autoClose: false });

          // Clear pending edits only after a successful save.
          dispatch(finishUserInfoUpdate());

          await dispatch(getAllUserProfile());

          toast.update(toastId, {
            render: 'Data Updated successfully !',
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
        // The parent callback already dispatches the Redux action. Dispatching
        // its return value again can pass undefined to Redux in tests and in
        // any parent implementation that does not return the dispatch result.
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
  authRole: PropTypes.string.isRequired,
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
