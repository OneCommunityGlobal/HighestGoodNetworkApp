import {
  faBell,
  faCheckCircle,
  faCircle,
  faCompressArrowsAlt,
  faExpandArrowsAlt,
  faTimesCircle,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import PropTypes from 'prop-types';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, ModalBody, ModalFooter, ModalHeader, Progress, Table } from 'reactstrap';
import CopyToClipboard from '~/components/common/Clipboard/CopyToClipboard';
import UserStateDisplay from '../UserState/UserStateDisplay';

import moment from 'moment-timezone';
import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { getUserProfile } from '~/actions/userProfile.js';
import Warning from '~/components/Warnings/Warnings';
import hasPermission from '~/utils/permissions';
import styles from './style.module.css';
import TaskTableColgroup from './TaskTableColgroup';

import { showTimeOffRequestModal } from '../../actions/timeOffRequestAction';
import * as messages from '../../constants/followUpConstants';
import { getProgressColor, getProgressValue } from '../../utils/effortColors';
import GoogleDocIcon from '../common/GoogleDocIcon';
import TaskChangeLogModal from './components/TaskChangeLogModal';
import FollowupCheckButton from './FollowupCheckButton';
import FollowUpInfoModal from './FollowUpInfoModal';
import ReviewButton from './ReviewButton';
import TeamMemberTaskIconsInfo from './TeamMemberTaskIconsInfo';
import PronounsDisplay from '~/components/common/PronounsDisplay';

import { permissions } from '../../utils/constants';
const NUM_TASKS_SHOW_TRUNCATE = 6;

const TeamMemberTask = React.memo(
  ({
    user,
    teamRoles,
    handleMarkAsDoneModal,
    handleRemoveFromTaskModal,
    handleOpenTaskNotificationModal,
    handleTaskModalOption,
    userRole,
    userId,
    updateTaskStatus,
    showWhoHasTimeOff,
    showTrackers,
    showTasks,
    onTimeOff,
    goingOnTimeOff,
    displayUser,
    userStateCatalog = [],
    onCatalogChange,
    userStateSelection = [],
    onSelectionChange,
    expandAll = false,
    onPronounsSaved,
    matchingTasks,
    showTeamCode = false,
    showHourColumns = false,
  }) => {
    const darkMode = useSelector(state => state.theme.darkMode);
    const taskCounts = useSelector(state => state.dashboard?.taskCounts ?? {});
    const authUserId = useSelector(state => state.auth?.user?.userid);
    const isOwnRow = !!authUserId && String(user.personId) === String(authUserId);
    const [pronouns, setPronouns] = useState(user.pronouns || '');
    useEffect(() => {
      setPronouns(user.pronouns || '');
    }, [user.pronouns]);
    const handlePronounsSaved = savedPronouns => {
      setPronouns(savedPronouns);
      if (onPronounsSaved) onPronounsSaved(user.personId, savedPronouns);
    };
    const ref = useRef(null);
    const currentDate = moment.tz('America/Los_Angeles').startOf('day');
    const dispatch = useDispatch();
    // Subscribe to the store so the check re-runs once roles/permissions finish loading
    const canInteractWithDeadlineBoxes = useSelector(state =>
      hasPermission(permissions.viewAndInteractWithTaskDeadlinesBoxes)(dispatch, () => state),
    );
    const canSeeFollowUpCheckButton = userRole !== 'Volunteer' || canInteractWithDeadlineBoxes;

    const [isDashboardModalOpen, setIsDashboardModalOpen] = useState(false);
    const manager = 'Manager';
    const adm = 'Administrator';
    const owner = 'Owner';
    const isOwnerOrAdmin = ['Owner', 'Administrator'].includes(userRole);

    useEffect(() => {}, [userStateSelection]);

    const handleDashboardAccess = () => {
      // null checks
      if (!user || !userRole || !user.role) {
        toast.error('User information not available to determine dashboard access.');
        return;
      }

      if (userRole === manager && [adm, owner].includes(user.role)) {
        toast.error("Oops! You don't have the permission to access this user's dashboard!");
      } else if (userRole === adm && [owner].includes(user.role)) {
        toast.error("Oops! You don't have the permission to access this user's dashboard!");
      } else if (
        ![manager, adm, owner].includes(userRole) &&
        [manager, adm, owner].includes(user.role)
      ) {
        toast.error("Oops! You don't have the permission to access this user's dashboard!");
      } else {
        openDashboardModal();
      }
    };

    const openDashboardModal = () => {
      setIsDashboardModalOpen(true);
    };

    const closeDashboardModal = () => {
      setIsDashboardModalOpen(false);
    };

    const showDashboard = () => {
      dispatch(getUserProfile(user.personId)).then(user => {
        const { _id, role, firstName, lastName, profilePic, email } = user;
        const viewingUser = {
          userId: _id,
          role,
          firstName,
          lastName,
          email,
          profilePic: profilePic || '/pfp-default-header.png',
        };
        sessionStorage.setItem('viewingUser', JSON.stringify(viewingUser));
        window.dispatchEvent(new Event('storage'));
        closeDashboardModal();
      });
    };

    const totalHoursRemaining = user.tasks.reduce((total, task) => {
      const userHours = task.hoursLogged || 0;
      const userEstimatedHours = task.estimatedHours || 0;
      if (task.status !== 'Complete' && task.isAssigned !== 'false') {
        return total + Math.max(0, userEstimatedHours - userHours);
      }
      return total;
    }, 0);

    const activeTasks =
      matchingTasks ??
      user.tasks.filter(
        task =>
          !task.resources?.some(
            resource => resource.userID === user.personId && resource.completedTask,
          ),
      );

    const canTruncate = activeTasks.length > NUM_TASKS_SHOW_TRUNCATE;
    const [isTruncated, setIsTruncated] = useState(canTruncate);
    useEffect(() => {
      if (canTruncate) setIsTruncated(!expandAll);
    }, [expandAll, canTruncate]);
    const [isTimeOffContentOpen, setIsTimeOffContentOpen] = useState(
      showWhoHasTimeOff && (onTimeOff || goingOnTimeOff),
    );
    const [showChangeLogModal, setShowChangeLogModal] = useState(false);
    const [selectedTaskForChangeLog, setSelectedTaskForChangeLog] = useState(null);

    const completedTasks = user.tasks.filter(task =>
      task.resources?.some(resource => resource.userID === user.personId && resource.completedTask),
    );
    const thisWeekHours = user.totaltangibletime_hrs;

    const rolesAllowedToResolveTasks = ['Administrator', 'Owner'];
    const isAllowedToResolveTasks =
      rolesAllowedToResolveTasks.includes(userRole) ||
      dispatch(hasPermission(permissions.resolveTask));
    const isAllowedToSeeDeadlineCount = dispatch(
      hasPermission(permissions.seeNumberOfTimesTimeAdded),
    );

    const canGetWeeklySummaries = dispatch(hasPermission(permissions.getWeeklySummaries));
    const canSeeReports =
      rolesAllowedToResolveTasks.includes(userRole) ||
      dispatch(hasPermission(permissions.getReports));
    const canUpdateTask = dispatch(hasPermission(permissions.updateTask));
    // Either permission shows the red X
    const canUnassignTask = dispatch(
      hasPermission([permissions.removeUserFromTask, permissions.canDeleteTask]),
    );
    const numTasksToShow = isTruncated ? NUM_TASKS_SHOW_TRUNCATE : activeTasks.length;

    const colorsObjs = {
      'Assistant Manager': '#849ced', // blue
      Manager: '#90e766', // green
      Mentor: '#e9dd57', // yellow
    };

    function getTaskCreatorName(task) {
      if (!task) return 'Unknown';

      if (task.creatorName) return task.creatorName;
      if (task.createdByName) return task.createdByName;
      if (task.createdByEmail) return task.createdByEmail;

      const cb = task.createdBy;
      if (cb && typeof cb === 'object') {
        const first = (cb.firstName || cb.firstname || cb.givenName || '').trim();
        const last = (cb.lastName || cb.lastname || cb.familyName || '').trim();
        const full = [first, last]
          .filter(Boolean)
          .join(' ')
          .trim();
        return full || cb.email || 'Unknown';
      }

      // No more fallbacks (no owner/creator/strings)
      return 'Unknown';
    }

    function getInitials(name) {
      const initials = name
        .split(' ')
        .filter((n, index) => index === 0 || index === name.split(' ').length - 1)
        .map(n => n[0])
        .join('')
        .toUpperCase();
      return initials;
    }
    const handleTruncateTasksButtonClick = () => {
      if (!isTruncated) {
        ref.current?.scrollIntoView({ behavior: 'smooth' });
        setTimeout(() => {
          setIsTruncated(!isTruncated);
        }, 0);
      } else {
        setIsTruncated(!isTruncated);
      }
    };

    const handleOpenTaskChangeLog = task => {
      setSelectedTaskForChangeLog(task);
      setShowChangeLogModal(true);
    };

    const handleCloseTaskChangeLog = () => {
      setShowChangeLogModal(false);
      setSelectedTaskForChangeLog(null);
    };

    const openDetailModal = request => {
      dispatch(showTimeOffRequestModal(request));
    };

    const userGoogleDocLink = user.adminLinks?.reduce((targetLink, currentElement) => {
      let target = targetLink;
      if (currentElement.Name === 'Google Doc') {
        target = currentElement.Link;
      }
      return target;
    }, undefined);

    const followUpMouseoverText = task => {
      const progressPersantage = ((task.hoursLogged / task.estimatedHours) * 100).toFixed(2) || 0;
      if (progressPersantage < 50) {
        return messages.MOUSE_OVER_TEXT_UNDER_50;
      }
      if (progressPersantage >= 50 && progressPersantage < 75) {
        return messages.MOUSE_OVER_TEXT_BETWEEN_50_75;
      }
      if (progressPersantage >= 75 && progressPersantage < 90) {
        return messages.MOUSE_OVER_TEXT_BETWEEN_75_90;
      }
      return messages.MOUSE_OVER_TEXT_OVER_90;
    };

    return (
      <tr
        ref={ref}
        className={`${styles['table-row']} ${darkMode ? 'bg-yinmn-blue' : ''}`}
        key={user.personId}
      >
        <td className={styles['remove-padding']} colSpan={showHourColumns ? 9 : 6}>
          <div className={styles['row-content']}>
            {isTimeOffContentOpen && (
              <div className={styles['taking-time-off-content-div']}>
                <div>
                  <span className={styles['taking-time-off-content-text']}>
                    {onTimeOff
                      ? `${user.name} Is Not Available this Week`
                      : `${user.name} Is Not Available Next Week`}
                  </span>
                  <button
                    type="button"
                    className={styles['taking-time-off-content-btn']}
                    onClick={() => {
                      const request = onTimeOff
                        ? { ...onTimeOff, onVacation: true, name: user.name }
                        : { ...goingOnTimeOff, onVacation: false, name: user.name };
                      openDetailModal(request);
                    }}
                  >
                    Details ?
                  </button>
                </div>
                <button
                  className={styles['compress-time-off-detail-button']}
                  onClick={() => {
                    setIsTimeOffContentOpen(false);
                  }}
                  type="button"
                  aria-label="Compress time off detail"
                >
                  <FontAwesomeIcon icon={faCompressArrowsAlt} data-testid="icon" />
                </button>
              </div>
            )}
            <Table className={styles['no-bottom-margin']}>
              {/* Same column widths as the header table, so cells sit under their headers. */}
              <TaskTableColgroup showHourColumns={showHourColumns} />
              <tbody>
                <tr className="remove-child-borders">
                  {/* green if member has met committed hours for the week, red if not */}
                  <td
                    colSpan={1}
                    data-label="User Status"
                    className={`${darkMode ? 'bg-yinmn-blue' : ''}`}
                  >
                    <div style={{ display: 'flex', flexWrap: 'wrap', flexDirection: 'column' }}>
                      <div className={styles['member-links-wrapper']}>
                        <div className={styles['committed-hours-circle']}>
                          <div className={styles['icon-row']}>
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={handleDashboardAccess}
                              onKeyDown={e => {
                                if (e.key === 'Enter') handleDashboardAccess();
                              }}
                            >
                              <FontAwesomeIcon
                                style={{
                                  color:
                                    user.totaltangibletime_hrs >= user.weeklycommittedHours
                                      ? 'green'
                                      : 'red',
                                }}
                                icon={faCircle}
                                title="Click to jump to dashboard"
                                data-testid="icon"
                              />
                            </div>

                            <Link
                              to={`/timelog/${user.personId}#currentWeek`}
                              className={styles['timelog-info']}
                            >
                              <i
                                className="fa fa-clock-o"
                                aria-hidden="true"
                                style={{
                                  fontSize: 24,
                                  cursor: 'pointer',
                                  color: darkMode ? 'lightgray' : 'black',
                                }}
                                title="Click to see user's timelog"
                              />
                            </Link>
                            <p
                              style={{
                                fontSize: 16,
                                cursor: 'pointer',
                                color: darkMode ? 'lightgray' : 'black',
                                paddingTop: 15,
                              }}
                              title="Number of weeks this person has completed, based on the total weekly summaries they’ve submitted."
                            >
                              {user.weeklySummariesCount}
                            </p>
                          </div>
                          {user.role !== 'Volunteer' && (
                            <div
                              className="user-role"
                              style={{
                                fontSize: '14px',
                                color: darkMode ? 'lightgray' : 'gray',
                                textAlign: 'center',
                              }}
                            >
                              {user.role}
                            </div>
                          )}
                        </div>
                      </div>
                      {canUpdateTask && teamRoles && (
                        <div className={styles['name-wrapper']}>
                          {['Manager', 'Assistant Manager', 'Mentor'].map(role => {
                            const seenIds = new Set();
                            const uniqueRoleMembers = (teamRoles[role] || []).filter(elm => {
                              const key = `${elm.id}-${elm.name}`;
                              if (seenIds.has(key)) return false;
                              seenIds.add(key);
                              return true;
                            });

                            return uniqueRoleMembers.map(elm => {
                              const { name } = elm;
                              const initials = getInitials(name);
                              const bg = colorsObjs[role];
                              return (
                                <a
                                  key={`${role}-${elm.id}-${elm.name}`}
                                  title={`${role} : ${name}`}
                                  className={styles.name}
                                  href={`/userprofile/${elm.id}`}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  <span
                                    className={styles['name-initial']}
                                    style={{ backgroundColor: bg }}
                                  >
                                    {initials}{' '}
                                  </span>
                                </a>
                              );
                            });
                          })}
                        </div>
                      )}
                    </div>
                  </td>
                  <td
                    colSpan={2}
                    data-label="Team Member"
                    className={`${darkMode ? 'bg-yinmn-blue' : ''}`}
                    style={{ textAlign: 'center' }}
                  >
                    <Table
                      borderless
                      className={styles['team-member-tasks-subtable']}
                      style={{ margin: '0 auto', width: '100%' }}
                    >
                      <tbody>
                        <tr>
                          <td
                            colSpan={2}
                            className={styles['team-member-tasks-user-name']}
                            style={{ textAlign: 'center', alignItems: 'center' }}
                          >
                            <Link
                              className={styles['team-member-tasks-user-name-link']}
                              to={`/userprofile/${user.personId}`}
                              style={{
                                color:
                                  currentDate.isSameOrAfter(
                                    moment(user.timeOffFrom, 'YYYY-MM-DDTHH:mm:ss.SSSZ'),
                                  ) &&
                                  currentDate.isBefore(
                                    moment(user.timeOffTill, 'YYYY-MM-DDTHH:mm:ss.SSSZ'),
                                  )
                                    ? 'rgba(128, 128, 128, 0.5)'
                                    : darkMode && '#339CFF',
                                fontSize: '20px',
                              }}
                            >{`${user.name}`}</Link>
                            {showTeamCode && user.teamCode && <div>Team code: {user.teamCode}</div>}

                            <PronounsDisplay
                              userId={String(user.personId)}
                              pronouns={pronouns}
                              canEdit={isOwnRow}
                              isSelf={isOwnRow}
                              darkMode={darkMode}
                              onSaved={handlePronounsSaved}
                            />

                            {user.role !== 'Volunteer' ? (
                              <div
                                className="user-role"
                                style={{ fontSize: '14px', color: darkMode ? 'lightgray' : 'gray' }}
                              >
                                {user.role}
                              </div>
                            ) : (
                              <div></div>
                            )}

                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '6px',
                                marginTop: '4px',
                                marginLeft: '4px',
                              }}
                            >
                              {canGetWeeklySummaries && (
                                <div style={{ display: 'flex', alignItems: 'center' }}>
                                  <GoogleDocIcon link={userGoogleDocLink} />
                                </div>
                              )}

                              {canSeeReports && (
                                <>
                                  <Link
                                    to={`/peoplereport/${user?.personId}`}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      textDecoration: 'none',
                                    }}
                                  >
                                    <img
                                      src="/report_icon.png"
                                      alt="reportsicon"
                                      style={{
                                        width: '22px',
                                        height: '22px',
                                        marginTop: '-2px', // 🔧 fixes the slight vertical offset of the R icon
                                      }}
                                    />
                                  </Link>

                                  <Link
                                    to={`/peoplereport/${user?.personId}`}
                                    style={{
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      textDecoration: 'none',
                                    }}
                                  >
                                    <span
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        textAlign: 'center',
                                        background: '#0000FF',
                                        borderRadius: '50%',
                                        color: '#fff',
                                        height: '22px',
                                        width: '22px',
                                        fontSize: '14px',
                                        fontWeight: 'bold',
                                        marginLeft: '2px',
                                      }}
                                    >
                                      {completedTasks.length}
                                    </span>
                                  </Link>
                                </>
                              )}
                            </div>
                            <Warning
                              username={user.name}
                              nameOfUser={user}
                              userId={userId}
                              user={user}
                              userRole={userRole}
                              personId={user.personId}
                              displayUser={displayUser}
                              showTrackers={showTrackers}
                            />
                            <div
                              style={{ textAlign: 'center' }}
                              className={`${styles['team-clocks']} ${darkMode ? 'text-light' : ''}`}
                            >
                              {!showHourColumns && (
                                <div style={{ display: 'block', whiteSpace: 'nowrap' }}>
                                  <u className={darkMode ? styles.hoursCommittedDark : ''}>
                                    {user.weeklycommittedHours ? user.weeklycommittedHours : 0}
                                  </u>{' '}
                                  /
                                  <span className={styles.hoursDone}>
                                    {' '}
                                    {thisWeekHours ? thisWeekHours.toFixed(1) : 0}
                                  </span>{' '}
                                  /
                                  <span className={styles.hoursLeft}>
                                    {' '}
                                    {totalHoursRemaining.toFixed(1)}
                                  </span>
                                </div>
                              )}
                              <UserStateDisplay
                                userId={user.personId}
                                userName={user.name}
                                canEdit={displayUser?.email === 'jae@onecommunityglobal.org'}
                                canManage={isOwnerOrAdmin}
                                catalog={userStateCatalog}
                                onCatalogChange={onCatalogChange}
                                initialSelected={userStateSelection}
                                onSelectionChange={onSelectionChange}
                              />
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </Table>
                  </td>
                  {showHourColumns && (
                    <>
                      <td className={styles.taskHourColumn} data-label="Weekly Committed Hours">
                        {user.weeklycommittedHours || 0}
                      </td>
                      <td
                        className={styles.taskHourColumn}
                        data-label="Total Hours Completed This Week"
                      >
                        {thisWeekHours?.toFixed(1) || 0}
                      </td>
                      <td className={styles.taskHourColumn} data-label="Total Remaining Hours">
                        {totalHoursRemaining.toFixed(1)}
                      </td>
                    </>
                  )}
                  <td colSpan={3} className={`${darkMode ? 'bg-yinmn-blue' : ''}`}>
                    <div className={styles['grid-container']}>
                      {showTasks !== false && (
                        <Table borderless className={styles['team-member-tasks-subtable']}>
                          <tbody>
                            {user.tasks &&
                              activeTasks.slice(0, numTasksToShow).map(task => {
                                return (
                                  <tr
                                    key={`${task._id}`}
                                    className={`${styles['task-break']} ${
                                      darkMode ? 'bg-yinmn-blue' : ''
                                    }`}
                                  >
                                    <td
                                      data-label="Task(s)"
                                      className={`${styles['task-align']} ${
                                        darkMode ? 'bg-yinmn-blue text-light' : ''
                                      }`}
                                    >
                                      <div className={styles.taskColumnLayout}>
                                        {/* Task title */}
                                        <div className={styles['team-member-tasks-content']}>
                                          <Link
                                            className={styles['team-member-tasks-content-link']}
                                            to={task.projectId ? `/wbs/tasks/${task._id}` : '/'}
                                            data-testid={`${task.taskName}`}
                                            title={`${
                                              task.taskName
                                            } (Created by: ${getTaskCreatorName(task)})`}
                                            style={{ color: darkMode ? '#339CFF' : undefined }}
                                          >
                                            <span className={styles.taskTitle}>
                                              {`${task.num} ${task.taskName}`}
                                            </span>
                                          </Link>

                                          <CopyToClipboard
                                            writeText={task.taskName}
                                            message="Task Copied!"
                                          />
                                        </div>

                                        {/* Icons UNDER task name */}
                                        <div className={styles.taskIconsUnderName}>
                                          {task.taskNotifications.length > 0 &&
                                            task.taskNotifications.some(
                                              notification =>
                                                Object.prototype.hasOwnProperty.call(
                                                  notification,
                                                  'userId',
                                                ) && notification.userId === user.personId,
                                            ) && (
                                              <FontAwesomeIcon
                                                className={styles['team-member-tasks-bell']}
                                                title="Task Info Changes"
                                                icon={faBell}
                                                onClick={() => {
                                                  const taskNotificationId = task.taskNotifications.filter(
                                                    taskNotification =>
                                                      taskNotification.userId === user.personId,
                                                  );
                                                  handleOpenTaskNotificationModal(
                                                    user.personId,
                                                    task,
                                                    taskNotificationId,
                                                  );
                                                }}
                                              />
                                            )}

                                          {isAllowedToResolveTasks && (
                                            <FontAwesomeIcon
                                              className={styles['team-member-tasks-done']}
                                              icon={faCheckCircle}
                                              title="Mark as Done"
                                              onClick={() => {
                                                handleMarkAsDoneModal(user.personId, task);
                                                handleTaskModalOption('Checkmark');
                                              }}
                                            />
                                          )}

                                          {canUnassignTask && (
                                            <FontAwesomeIcon
                                              className={styles['team-member-task-remove']}
                                              icon={faTimesCircle}
                                              title="Remove User from Task"
                                              onClick={() => {
                                                handleRemoveFromTaskModal(user.personId, task);
                                                handleTaskModalOption('XMark');
                                              }}
                                            />
                                          )}

                                          <TeamMemberTaskIconsInfo />
                                        </div>

                                        {/* Review button under the task name (no separate Status column) */}
                                        <div className={styles.taskReviewUnderName}>
                                          <ReviewButton
                                            user={user}
                                            userId={userId}
                                            task={task}
                                            updateTask={updateTaskStatus}
                                          />
                                        </div>
                                      </div>
                                    </td>

                                    {/*
                                      Always render the Progress cell (even when there's no
                                      hours data) so the column count for every row matches the
                                      "Task(s) / Progress" header exactly.
                                    */}
                                    <td
                                      data-label="Progress"
                                      className={`${styles['team-task-progress']} ${
                                        darkMode ? 'bg-yinmn-blue text-light' : ''
                                      }`}
                                    >
                                      {task.hoursLogged != null && task.estimatedHours != null && (
                                        <div className={styles['progress-wrapper']}>
                                          <div className={styles['team-task-progress-container']}>
                                            <div
                                              data-testid={`times-${task.taskName}`}
                                              className={`${darkMode ? 'text-light ' : ''} ${
                                                canSeeFollowUpCheckButton
                                                  ? styles['team-task-progress-time']
                                                  : styles['team-task-progress-time-volunteers']
                                              }`}
                                            >
                                              <p
                                                className={`${styles['progress-text']} ${
                                                  darkMode ? 'text-light' : ''
                                                }`}
                                              >
                                                {`${Number.parseFloat(
                                                  task.hoursLogged.toFixed(2),
                                                )} of ${Number.parseFloat(
                                                  task.estimatedHours.toFixed(2),
                                                )}`}
                                              </p>
                                            </div>
                                            <div className={styles['task-followup-icon']}>
                                              {canSeeFollowUpCheckButton && (
                                                <FollowupCheckButton
                                                  moseoverText={followUpMouseoverText(task)}
                                                  user={user}
                                                  task={task}
                                                />
                                              )}
                                              <div className={styles['followup-info-override']}>
                                                <FollowUpInfoModal />
                                                {isAllowedToSeeDeadlineCount && (
                                                  <span
                                                    className={styles['deadlineCount']}
                                                    title="Times this task's estimated hours were increased. Click to view the change history."
                                                    data-testid={`deadline-${task.taskName}`}
                                                    onClick={() => handleOpenTaskChangeLog(task)}
                                                    onKeyDown={e => {
                                                      if (e.key === 'Enter' || e.key === ' ') {
                                                        e.preventDefault();
                                                        handleOpenTaskChangeLog(task);
                                                      }
                                                    }}
                                                    role="button"
                                                    tabIndex={0}
                                                    style={{ cursor: 'pointer' }}
                                                  >
                                                    {taskCounts[task._id] ??
                                                      task.deadlineCount ??
                                                      0}
                                                  </span>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                          <Progress
                                            color={getProgressColor(
                                              task.hoursLogged,
                                              task.estimatedHours,
                                              true,
                                            )}
                                            value={getProgressValue(
                                              task.hoursLogged,
                                              task.estimatedHours,
                                            )}
                                            className={styles['team-task-progress-bar']}
                                          />
                                          {task.createdDatetime &&
                                            (() => {
                                              const days = Math.floor(
                                                (Date.now() - new Date(task.createdDatetime)) /
                                                  (1000 * 60 * 60 * 24),
                                              );
                                              let ageClass = styles['task-age-badge'];
                                              if (days <= 7)
                                                ageClass += ` ${styles['task-age-badge-new']}`;
                                              else if (days <= 30)
                                                ageClass += ` ${styles['task-age-badge-recent']}`;
                                              else if (days <= 90)
                                                ageClass += ` ${styles['task-age-badge-old']}`;
                                              else
                                                ageClass += ` ${styles['task-age-badge-very-old']}`;
                                              return (
                                                <div className={ageClass}>{days} Days Old</div>
                                              );
                                            })()}
                                        </div>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            {canTruncate && (
                              <tr key="truncate-button-row" className={styles['task-break']}>
                                <td className={styles['task-align']} colSpan={3}>
                                  <button
                                    type="button"
                                    onClick={handleTruncateTasksButtonClick}
                                    className={`${styles.truncateTasksBtn} ${
                                      darkMode ? 'text-light' : ''
                                    }`}
                                  >
                                    {isTruncated
                                      ? `Show All (${activeTasks.length}) Tasks`
                                      : 'Truncate Tasks'}
                                  </button>
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </Table>
                      )}
                      <Modal
                        isOpen={isDashboardModalOpen}
                        toggle={closeDashboardModal}
                        className={darkMode ? 'text-light dark-mode' : ''}
                      >
                        <ModalHeader
                          toggle={closeDashboardModal}
                          className={darkMode ? 'bg-space-cadet' : ''}
                        >
                          Jump to personal Dashboard
                        </ModalHeader>
                        <ModalBody className={darkMode ? 'bg-yinmn-blue' : ''}>
                          <p className="title-dashboard">
                            Are you sure you wish to view the dashboard for {user.name}?
                          </p>
                        </ModalBody>
                        <ModalFooter className={darkMode ? 'bg-yinmn-blue' : ''}>
                          <button className="btn btn-primary" onClick={showDashboard}>
                            Ok
                          </button>
                          <button className="btn btn-danger" onClick={closeDashboardModal}>
                            Cancel
                          </button>
                        </ModalFooter>
                      </Modal>
                      {showWhoHasTimeOff && (onTimeOff || goingOnTimeOff) && (
                        <button
                          type="button"
                          className={`${styles['expand-time-off-detail-button']} ${
                            isTimeOffContentOpen ? styles.hidden : ''
                          }`}
                          onClick={() => setIsTimeOffContentOpen(true)}
                          aria-label="Expand time off detail"
                        >
                          <FontAwesomeIcon icon={faExpandArrowsAlt} data-testid="icon" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              </tbody>
            </Table>
          </div>
        </td>
        {/* Task Change Log Modal */}
        {selectedTaskForChangeLog && (
          <TaskChangeLogModal
            isOpen={showChangeLogModal}
            toggle={handleCloseTaskChangeLog}
            task={selectedTaskForChangeLog}
            darkMode={darkMode}
          />
        )}
      </tr>
    );
  },
);
TeamMemberTask.propTypes = {
  user: PropTypes.shape({
    personId: PropTypes.string,
    name: PropTypes.string,
    role: PropTypes.string,
    tasks: PropTypes.array,
    totaltangibletime_hrs: PropTypes.number,
    weeklycommittedHours: PropTypes.number,
    weeklySummariesCount: PropTypes.number,
    adminLinks: PropTypes.array,
    timeOffFrom: PropTypes.string,
    timeOffTill: PropTypes.string,
  }).isRequired,
  userRole: PropTypes.string.isRequired,
  showTrackers: PropTypes.bool,
  showTasks: PropTypes.bool,
  userId: PropTypes.string.isRequired,
  displayUser: PropTypes.object,
  userStateCatalog: PropTypes.array,
  onCatalogChange: PropTypes.func,
  userStateSelection: PropTypes.array,
  onSelectionChange: PropTypes.func,
  expandAll: PropTypes.bool,
  matchingTasks: PropTypes.array,
  showTeamCode: PropTypes.bool,
  showHourColumns: PropTypes.bool,
  onPronounsSaved: PropTypes.func,
};

TeamMemberTask.displayName = 'TeamMemberTask';

export default TeamMemberTask;
