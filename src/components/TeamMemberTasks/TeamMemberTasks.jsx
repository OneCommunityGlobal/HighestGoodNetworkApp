// TeamMemberTasks.jsx
import { faClock } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import axios from 'axios';
import moment from 'moment';
import PropTypes from 'prop-types';
import React, { Fragment, startTransition, useCallback, useEffect, useState } from 'react';
import { MultiSelect } from 'react-multi-select-component';
import { connect, useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { Col, Row, Table } from 'reactstrap';
import { deleteTaskNotification, fetchTeamMembersTask } from '~/actions/task';
import EditableInfoModal from '~/components/UserProfile/EditableModal/EditableInfoModal';
import { hrsFilterBtnColorMap } from '~/constants/colors';
import { fetchAllFollowUps } from '../../actions/followUpActions';
import { getAllTimeOffRequests } from '../../actions/timeOffRequestAction';
import SkeletonLoading from '../common/SkeletonLoading';
import TimeEntry from '../Timelog/TimeEntry';
import { fetchTeamMembersTaskSuccess } from './actions';
import TaskCompletedModal from './components/TaskCompletedModal';
import DeadlineAdminSection from './DeadlineAdmin/DeadlineAdminSection';
import { TaskDifferenceModal } from './components/TaskDifferenceModal';
import styles from './style.module.css';
import TeamMemberTask from './TeamMemberTask';
import TaskTableColgroup from './TaskTableColgroup';

import { FaCalendarAlt, FaClock } from 'react-icons/fa';
import { ENDPOINTS } from '~/utils/URL';
import { permissions } from '../../utils/constants';
import hasPermission from '~/utils/permissions';
import filterVolunteerTasks from './filterVolunteerTasks';

const DEADLINE_FILTER_ROLES = new Set(['Administrator', 'Owner', 'Core Team']);
const TASK_THRESHOLDS = [50, 75, 90];

// One header button cycles the task view (Jae, 12/3): Expand All -> Truncate All -> Hide All.
// Each step's label is what the next click does; after Hide All the cycle restarts at Expand All.
const TASK_VIEW_STEPS = [
  { label: 'Expand All', expandAll: false, showTasks: true },
  { label: 'Truncate All', expandAll: true, showTasks: true },
  { label: 'Hide All', expandAll: false, showTasks: true },
  { label: 'Expand All', expandAll: false, showTasks: false },
];

const TeamMemberTasks = React.memo(props => {
  const {
    authUser,
    displayUser,
    usersWithTasks,
    usersWithTimeEntries,
    darkMode,
    filteredUserTeamIds,
  } = props;

  const [showTaskNotificationModal, setTaskNotificationModal] = useState(false);
  const [currentTaskNotifications, setCurrentTaskNotifications] = useState([]);
  const [finishLoading, setFinishLoading] = useState(false);
  const [clickedToShowModal, setClickedToShowModal] = useState(false);
  const [currentTask, setCurrentTask] = useState();
  const [currentUserId, setCurrentUserId] = useState('');
  const [tasks, setTasks] = useState();
  const [updatedTasks, setUpdatedTasks] = useState([]);
  const [showMarkAsDoneModal, setMarkAsDoneModal] = useState(false);
  const [teamList, setTeamList] = useState([]);
  const [timeEntriesList, setTimeEntriesList] = useState([]);
  const [selectedPeriod, setSelectedPeriod] = useState('');
  const [isTimeFilterActive, setIsTimeFilterActive] = useState(false);
  const [taskModalOption, setTaskModalOption] = useState('');
  const [showWhoHasTimeOff, setShowWhoHasTimeOff] = useState(true);
  const [showTrackers, setShowTrackers] = useState(false);

  const userOnTimeOff = useSelector(state => state.timeOffRequests.onTimeOff);
  const userGoingOnTimeOff = useSelector(state => state.timeOffRequests.goingOnTimeOff);

  const [teamNames, setTeamNames] = useState([]);
  const [teamCodes, setTeamCodes] = useState([]);
  const [colors, setColors] = useState([]);
  const [selectedTeamNames, setSelectedTeamNames] = useState([]);
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [selectedColors, setSelectedColors] = useState([]);
  const [warningFilter, setWarningFilter] = useState('all');
  const [thresholdFilter, setThresholdFilter] = useState('all');

  const [teamRoles, setTeamRoles] = useState();
  const [usersSelectedTeam] = useState([]);
  const [, setInnerWidth] = useState();
  const [controlUseEfffect] = useState(false);

  const [userStateCatalog, setUserStateCatalog] = useState([]);
  const [userStateSelections, setUserStateSelections] = useState({});
  const [selectionsLoaded, setSelectionsLoaded] = useState(false);
  const [taskViewStep, setTaskViewStep] = useState(0);
  const { label: taskViewLabel, expandAll, showTasks } = TASK_VIEW_STEPS[taskViewStep];

  useEffect(() => {
    axios
      .get(ENDPOINTS.USER_STATE_CATALOG)
      .then(res => setUserStateCatalog(res.data.items || []))
      .catch(() => setUserStateCatalog([]));
  }, []);

  // Fetch all selections in ONE call once teamList is ready
  useEffect(() => {
    if (usersWithTasks.length === 0) {
      setSelectionsLoaded(true);
      return;
    }
    const userIds = usersWithTasks.map(u => u.personId);
    axios
      .post(ENDPOINTS.USER_STATE_SELECTIONS_BATCH, { userIds })
      .then(res => {
        setUserStateSelections(res.data.selections || {});
        setSelectionsLoaded(true);
      })
      .catch(() => {
        setUserStateSelections({});
        setSelectionsLoaded(true);
      });
  }, [usersWithTasks]);

  // Keep width reactive without putting window.innerWidth in deps (which never triggers)
  useEffect(() => {
    const handleResize = () => setInnerWidth(window.innerWidth);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const dispatch = useDispatch();
  const canFilterDeadlines = useSelector(
    state =>
      DEADLINE_FILTER_ROLES.has(state.auth?.user?.role) ||
      hasPermission(permissions.viewAndInteractWithTaskDeadlinesBoxes)(dispatch, () => state),
  );
  const followUps = useSelector(state => state.userFollowUp?.followUps);
  const deadlineFilterActive =
    canFilterDeadlines && (warningFilter !== 'all' || thresholdFilter !== 'all');

  useEffect(() => {
    dispatch(getAllTimeOffRequests());
    dispatch(fetchAllFollowUps());
  }, [dispatch]);

  const closeMarkAsDone = () => {
    setClickedToShowModal(false);
    setMarkAsDoneModal(false);
    setCurrentUserId('');
  };

  const submitTasks = async taskInfo => {
    const url = ENDPOINTS.TASK_UPDATE(taskInfo.taskId);
    try {
      await axios.put(url, taskInfo.updatedTask);
    } catch (error) {
      toast.error('Failed to update task');
    }
  };

  const onUpdateTask = useCallback(
    (taskId, updatedTask) => {
      const newTask = { updatedTask, taskId };
      submitTasks(newTask);

      const newUsersWithTasks = usersWithTasks.map(userWithTasks => {
        if (userWithTasks.tasks.some(task => task._id === taskId)) {
          const hasResource = updatedTask.resources.some(
            resource => resource.userID === userWithTasks.personId,
          );

          if (hasResource) {
            return {
              ...userWithTasks,
              tasks: userWithTasks.tasks.map(task => (task._id === taskId ? updatedTask : task)),
            };
          }
          return {
            ...userWithTasks,
            tasks: userWithTasks.tasks.filter(task => task._id !== taskId),
          };
        }

        return userWithTasks;
      });

      dispatch(fetchTeamMembersTaskSuccess({ usersWithTasks: newUsersWithTasks }));
    },
    [dispatch, usersWithTasks],
  );

  const updateTaskStatus = useCallback(
    async (taskId, updatedTask) => {
      const newTask = { updatedTask, taskId };
      const url = ENDPOINTS.TASK_UPDATE_STATUS(newTask.taskId);

      try {
        await axios.put(url, newTask.updatedTask);
      } catch (error) {
        toast.error('Failed to update task');
      }

      const newUsersWithTasks = usersWithTasks.map(userWithTasks => {
        const hasTask = userWithTasks.tasks.some(task => task._id === taskId);
        if (!hasTask) return userWithTasks;

        const hasResource = updatedTask.resources.some(
          resource => resource.userID === userWithTasks.personId,
        );

        return {
          ...userWithTasks,
          tasks: hasResource
            ? userWithTasks.tasks.map(task => (task._id === taskId ? updatedTask : task))
            : userWithTasks.tasks.filter(task => task._id !== taskId),
        };
      });

      dispatch(fetchTeamMembersTaskSuccess({ usersWithTasks: newUsersWithTasks }));
    },
    [dispatch, usersWithTasks],
  );

  // Keep the saved pronouns in the store, so the row does not fall back to the
  // old value when it re-renders (for example after changing the time filter).
  const updateUserPronouns = useCallback(
    (personId, pronouns) => {
      const newUsersWithTasks = usersWithTasks.map(userWithTasks =>
        String(userWithTasks.personId) === String(personId)
          ? { ...userWithTasks, pronouns }
          : userWithTasks,
      );
      dispatch(fetchTeamMembersTaskSuccess({ usersWithTasks: newUsersWithTasks }));
    },
    [dispatch, usersWithTasks],
  );

  const handleOpenTaskNotificationModal = useCallback((userId, task, taskNotifications = []) => {
    setCurrentUserId(userId);
    setCurrentTask(task);
    setCurrentTaskNotifications(taskNotifications);
    setTaskNotificationModal(prev => !prev);
  }, []);

  const handleMarkAsDoneModal = useCallback((userId, task) => {
    setCurrentUserId(userId);
    setCurrentTask(task);
    setClickedToShowModal(true);
  }, []);

  const handleRemoveFromTaskModal = useCallback((userId, task) => {
    setCurrentUserId(userId);
    setCurrentTask(task);
    setClickedToShowModal(true);
  }, []);

  const handleTaskModalOption = useCallback(option => {
    setTaskModalOption(option);
  }, []);

  const handleTaskNotificationRead = (userId, taskId, taskNotificationId) => {
    if (currentUserId === authUser.userid) {
      dispatch(deleteTaskNotification(userId, taskId, taskNotificationId));
    }
    handleOpenTaskNotificationModal();
  };

  const getTimeEntriesForPeriod = async selectedPeriod => {
    if (Number.isNaN(Number.parseInt(selectedPeriod))) {
      setTimeEntriesList([]);
    } else {
      const xDaysAgo = moment()
        .tz('America/Los_Angeles')
        .subtract(Number.parseInt(selectedPeriod), 'days')
        .format('YYYY-MM-DD');

      const xDaysList = usersWithTimeEntries.filter(entry =>
        moment(entry.dateOfWork).isAfter(xDaysAgo),
      );
      setTimeEntriesList(xDaysList);
    }

    setFinishLoading(true);
  };

  const selectPeriod = period => {
    if (period === selectedPeriod) {
      setIsTimeFilterActive(false);
      setSelectedPeriod(null);
    } else {
      setIsTimeFilterActive(true);
      setSelectedPeriod(period);
    }
  };

  useEffect(() => {
    renderTeamsList(
      filteredUserTeamIds && filteredUserTeamIds.length > 0 ? filteredUserTeamIds : null,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredUserTeamIds]);

  const renderTeamsList = async team => {
    if (!team) {
      if (usersWithTasks.length > 0) {
        const sorted = [...usersWithTasks].sort((a, b) =>
          a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1,
        );

        const currentUserIndex = sorted.findIndex(user => user.personId === displayUser._id);

        if (sorted[currentUserIndex]?.tasks?.length) {
          sorted.unshift(...sorted.splice(currentUserIndex, 1));
        }
        setTeamList(sorted);
      }
    } else {
      if (selectedTeamNames.length > 0 || selectedCodes.length > 0 || selectedColors.length > 0) {
        setSelectedTeamNames([]);
        setSelectedCodes([]);
        setSelectedColors([]);
      }
      const usersTask = usersWithTasks.filter(item => filteredUserTeamIds.includes(item.personId));
      setTeamList(usersTask);
    }
  };

  const filteredTeamRoles = teams => {
    const roles = {};

    if (teamRoles) {
      teams.forEach(team => {
        if (teamRoles[team.teamName]) {
          Object.entries(teamRoles[team.teamName]).forEach(([role, { id, name }]) => {
            if (!roles[role]) roles[role] = [];
            roles[role].push({ id, name });
          });
        }
      });
    }

    return Object.keys(roles).length === 0 ? '' : roles;
  };

  const renderFilters = () => {
    const teamGroup = {};
    const teamCodeGroup = {};
    const colorGroup = {};
    const teamOptions = [];
    const teamCodeOptions = [];
    const colorOptions = [];
    const rolesGroup = {};

    if (usersWithTasks.length > 0) {
      usersWithTasks.forEach(user => {
        const teamNamesInTasks =
          user.teams !== undefined ? user.teams.map(team => team.teamName) : [];
        const code = user.teamCode || 'noCodeLabel';
        const color = user.weeklySummaryOption || 'noColorLabel';
        const { role } = user;

        teamNamesInTasks.forEach(name => {
          if (teamGroup[name]) teamGroup[name].push(user.personId);
          else teamGroup[name] = [user.personId];

          if (['Manager', 'Assistant Manager', 'Mentor'].includes(role)) {
            if (!rolesGroup[name]) rolesGroup[name] = {};
            rolesGroup[name][role] = { id: user.personId, name: user.name };
          }
        });

        if (teamCodeGroup[code]) teamCodeGroup[code].push(user.personId);
        else teamCodeGroup[code] = [user.personId];

        if (colorGroup[color]) colorGroup[color].push(user.personId);
        else colorGroup[color] = [user.personId];
      });

      Object.keys(teamGroup)
        .sort((a, b) => a.localeCompare(b))
        .forEach(name => {
          teamOptions.push({ value: name, label: `${name}` });
        });

      Object.keys(teamCodeGroup)
        .sort((a, b) => a.localeCompare(b))
        .forEach(code => {
          if (code !== 'noCodeLabel') teamCodeOptions.push({ value: code, label: `${code}` });
        });

      Object.keys(colorGroup)
        .sort((a, b) => a.localeCompare(b))
        .forEach(color => {
          if (color !== 'noColorLabel') colorOptions.push({ value: color, label: `${color}` });
        });

      setTeamNames(teamOptions);
      setTeamCodes(teamCodeOptions);
      setColors(colorOptions);
      setTeamRoles(rolesGroup);
    }
  };

  useEffect(() => {
    const initialFetching = async () => {
      await dispatch(fetchTeamMembersTask(displayUser._id));
    };
    initialFetching();
  }, [dispatch, displayUser]);

  useEffect(() => {
    if (clickedToShowModal) setMarkAsDoneModal(true);
  }, [clickedToShowModal]);

  useEffect(() => {
    if (usersWithTasks.length > 0) {
      renderTeamsList(
        !controlUseEfffect || usersSelectedTeam.length === 0 ? null : usersSelectedTeam,
      );
      closeMarkAsDone();
      if (['Administrator', 'Owner', 'Manager', 'Mentor'].some(role => role === displayUser.role)) {
        renderFilters();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usersWithTasks]);

  useEffect(() => {
    getTimeEntriesForPeriod(selectedPeriod);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedPeriod, usersWithTimeEntries]);

  const handleshowWhoHasTimeOff = () => {
    setShowWhoHasTimeOff(prev => !prev);
  };

  function handleShowTrackers() {
    setShowTrackers(prev => !prev);
  }

  const handleSelectTeamNames = event => {
    filteredUserTeamIds?.length > 0 && setTeamList(usersWithTasks);
    setSelectedTeamNames(event);
  };

  const handleSelectCodeChange = event => {
    filteredUserTeamIds?.length > 0 && setTeamList(usersWithTasks);
    setSelectedCodes(event);
  };

  const handleSelectColorChange = event => {
    filteredUserTeamIds?.length > 0 && setTeamList(usersWithTasks);
    setSelectedColors(event);
  };

  const filterByTeamName = name => selectedTeamNames.some(option => option.value === name);

  const filterByTeams = teams => {
    if (selectedTeamNames.length === 0) return true;
    let match = false;
    teams.forEach(team => {
      match = match || filterByTeamName(team.teamName);
    });
    return match;
  };

  const filterByColors = color => {
    if (selectedColors.length === 0) return true;
    return selectedColors.some(option => option.value === color);
  };

  const filterByTeamCodes = code => {
    if (selectedCodes.length === 0) return true;
    return selectedCodes.some(option => option.value === code);
  };

  const filterByUserFeatures = user => {
    if (selectedTeamNames.length === 0 && selectedCodes.length === 0 && selectedColors.length === 0)
      return true;

    return (
      filterByTeamCodes(user.teamCode) &&
      filterByColors(user.weeklySummaryOption) &&
      filterByTeams(user.teams)
    );
  };

  const visibleUsers = teamList.filter(filterByUserFeatures).flatMap(user => {
    if (!deadlineFilterActive) return [{ user }];
    const matchingTasks = filterVolunteerTasks(
      user,
      followUps?.[user.personId] || [],
      warningFilter,
      thresholdFilter,
    );
    return matchingTasks.length ? [{ user, matchingTasks }] : [];
  });

  const canSeeFilters = ['Administrator', 'Owner', 'Manager', 'Mentor'].some(
    role => role === displayUser.role,
  );

  return (
    <div
      data-testid="team-member-tasks-container"
      className={[
        styles.container,
        styles.p0,
        styles['team-member-tasks'],
        darkMode ? styles.darkContainer : '',
      ].join(' ')}
    >
      <DeadlineAdminSection darkMode={darkMode} />
      <header className={styles['header-box']}>
        <section className={[styles.dFlex, styles.flexColumn].join(' ')}>
          <h1 className={darkMode ? styles.textLight : ''}>Team Member Tasks</h1>
          <button
            type="button"
            className={`btn btn-sm ${styles.taskViewBtn} ${
              darkMode ? 'btn-outline-light' : 'btn-outline-secondary'
            }`}
            onClick={() =>
              startTransition(() => setTaskViewStep(step => (step === 3 ? 1 : step + 1)))
            }
          >
            {taskViewLabel}
          </button>
        </section>

        {finishLoading ? (
          <section
            className={[styles['hours-btn-container'], styles.flexWrap, styles.ml2].join(' ')}
          >
            <div className={styles['hours-btn-div']}>
              <button
                type="button"
                data-testid="show-time-off-btn"
                className={[
                  styles.m1,
                  styles['show-time-off-btn'],
                  darkMode ? styles.boxShadowDark : '',
                ].join(' ')}
                style={{ backgroundColor: showWhoHasTimeOff ? '#17a2b8' : 'white' }}
                onClick={handleshowWhoHasTimeOff}
                aria-label="Toggle time off view"
              >
                <FaCalendarAlt
                  data-testid="time-off-calendar-icon"
                  className={styles['show-time-off-calender-svg']}
                  fill={showWhoHasTimeOff ? 'white' : '#17a2b8'}
                  size="20px"
                />
                <FaClock
                  size="12px"
                  fill={showWhoHasTimeOff ? 'white' : '#17a2b8'}
                  className={styles['show-time-off-icon']}
                  data-testid="show-time-off-icon"
                />
              </button>

              {Object.entries(hrsFilterBtnColorMap).map(([days, color]) => (
                <button
                  key={days}
                  type="button"
                  className={[
                    styles.m1,
                    styles.responsiveBtnSize,
                    styles['circle-border'],
                    darkMode ? styles.boxShadowDark : styles.boxShadowLight,
                  ].join(' ')}
                  title={`Timelogs submitted in the past ${days} days`}
                  style={{
                    color:
                      selectedPeriod === days && isTimeFilterActive
                        ? `${darkMode ? color : 'white'}`
                        : `${darkMode ? 'white' : color}`,
                    backgroundColor:
                      selectedPeriod === days && isTimeFilterActive
                        ? `${darkMode ? 'white' : color}`
                        : `${darkMode ? color : 'white'}`,
                    border: `1px solid ${color}`,
                  }}
                  onClick={() => selectPeriod(days)}
                >
                  {days}
                  <br />
                  {days === '1' ? 'day' : 'days'}
                </button>
              ))}

              <EditableInfoModal
                areaName="TeamMemberTasksTimeFilterInfoPoint"
                areaTitle="Team Member Task Time Filter"
                fontSize={22}
                isPermissionPage
                role={authUser.role}
                darkMode={darkMode}
              />
            </div>
          </section>
        ) : (
          <SkeletonLoading
            template="TimelogFilter"
            data-testid="skeleton-loading-team-member-tasks-header"
          />
        )}
      </header>

      <TaskDifferenceModal
        isOpen={showTaskNotificationModal}
        taskNotifications={currentTaskNotifications}
        task={currentTask}
        userId={currentUserId}
        toggle={handleOpenTaskNotificationModal}
        onApprove={handleTaskNotificationRead}
        loggedInUserId={authUser.userid}
        darkMode={darkMode}
      />

      {currentUserId !== '' && (
        <TaskCompletedModal
          isOpen={showMarkAsDoneModal}
          updatedTasks={updatedTasks}
          setUpdatedTasks={setUpdatedTasks}
          setTasks={setTasks}
          tasks={tasks}
          submitTasks={submitTasks}
          popupClose={closeMarkAsDone}
          updateTask={onUpdateTask}
          userId={currentUserId}
          task={currentTask}
          setCurrentUserId={setCurrentUserId}
          setClickedToShowModal={setClickedToShowModal}
          taskModalOption={taskModalOption}
          darkMode={darkMode}
        />
      )}

      {(canSeeFilters || canFilterDeadlines) && (
        <Row className={styles.filtersRow}>
          <Col lg={{ size: 4 }} xs={{ size: 12 }} className={styles.filtersCol}>
            <span
              className={darkMode ? [styles.textLight, styles.responsiveFontSize].join(' ') : ''}
            >
              Select Team
            </span>
            <MultiSelect
              className={[
                styles.multiSelectFilter,
                styles.responsiveFontSize,
                darkMode ? styles.multiSelectDark : '',
              ].join(' ')}
              options={teamNames}
              value={selectedTeamNames}
              onChange={handleSelectTeamNames}
            />
          </Col>

          <Col lg={{ size: 4 }} xs={{ size: 12 }} className={styles.filtersCol}>
            <span
              className={darkMode ? [styles.textLight, styles.responsiveFontSize].join(' ') : ''}
            >
              Select Team Code
            </span>
            <MultiSelect
              className={[
                styles.multiSelectFilter,
                styles.responsiveFontSize,
                darkMode ? styles.multiSelectDark : '',
              ].join(' ')}
              options={teamCodes}
              value={selectedCodes}
              onChange={handleSelectCodeChange}
            />
          </Col>

          <Col lg={{ size: 4 }} xs={{ size: 12 }} className={styles.filtersCol}>
            <span
              className={darkMode ? [styles.textLight, styles.responsiveFontSize].join(' ') : ''}
            >
              Select Color
            </span>
            <MultiSelect
              className={[
                styles.multiSelectFilter,
                styles.responsiveFontSize,
                darkMode ? styles.multiSelectDark : '',
              ].join(' ')}
              options={colors}
              value={selectedColors}
              onChange={handleSelectColorChange}
            />
          </Col>
        </Row>
      )}
      {canFilterDeadlines && (
        <div className={styles.deadlineFilters} role="group" aria-label="Threshold">
          <span>Threshold:</span>
          <button
            type="button"
            aria-pressed={warningFilter === 'red'}
            onClick={() => setWarningFilter(warningFilter === 'red' ? 'all' : 'red')}
          >
            Red Box Only
          </button>
          {TASK_THRESHOLDS.map(threshold => (
            <button
              key={threshold}
              type="button"
              aria-pressed={thresholdFilter === String(threshold)}
              onClick={() =>
                setThresholdFilter(
                  thresholdFilter === String(threshold) ? 'all' : String(threshold),
                )
              }
            >
              {threshold}%
            </button>
          ))}
          <button
            type="button"
            aria-label="Warning"
            title="Time logged after a task was accepted as complete"
            aria-pressed={warningFilter === 'warning'}
            onClick={() => setWarningFilter(warningFilter === 'warning' ? 'all' : 'warning')}
          >
            <span aria-hidden="true">&#9888;</span>
          </button>
          <button
            type="button"
            aria-pressed={!deadlineFilterActive}
            onClick={() => {
              setWarningFilter('all');
              setThresholdFilter('all');
            }}
          >
            All
          </button>
        </div>
      )}

      <div
        className={`${styles['task_table-container']} ${
          deadlineFilterActive ? styles.filteredTaskResults : ''
        }`}
      >
        <Table
          className={[
            styles['task-table'],
            darkMode ? styles['dark-teammember-row'] : styles['light-teammember-row'],
          ].join(' ')}
        >
          {/* Same column widths as each member row (TeamMemberTask), so header and body align. */}
          <TaskTableColgroup showHourColumns={deadlineFilterActive} />

          {/*
            Only the outer sticky <thead> carries darkStickyHeader. The inner
            <thead>/<th> elements take their colors from `.dark-teammember-row th`
            so there are no mixed navy / blue patches in dark mode.

            NOTE: this <thead> intentionally does NOT use the `pc-component` class.
            That class is display:none at <= 768px, which hid the column headers on
            narrow windows. The headers now stay visible and get a compact layout
            from the "Small devices" media query in style.module.css.
          */}
          <thead
            className={darkMode ? styles.darkStickyHeader : ''}
            style={{ position: 'sticky', top: 0 }}
          >
            <tr>
              {/*
                Left half: mirrors the body row exactly — a 1/3 "User Status" column
                and a 2/3 "Team Member" column (name + clocks), so the headers sit
                directly above their content.
              */}
              <th colSpan={3} className={styles['header-left-cell']}>
                <Table
                  borderless
                  data-testid="team-member-tasks-subtable"
                  className={[
                    styles['team-member-tasks-subtable'],
                    darkMode ? styles.textLight : '',
                  ].join(' ')}
                >
                  <thead>
                    <tr>
                      <th className={styles['header-col-status']}>User Status</th>
                      <th className={styles['header-col-member']}>
                        <div className={styles['team-clocks-header-inner']}>
                          <span>Team Member</span>
                          {/*
                            Icon colors come from classes (not inline styles) because
                            `body.dark-mode * { color: #fff !important }` overrides inline
                            colors. The classes carry !important plus an extra selector.
                          */}
                          <div className={styles['team-clocks-icons-row']}>
                            <FontAwesomeIcon
                              className={styles.hoursCommitted}
                              icon={faClock}
                              title="Weekly Committed Hours"
                            />
                            /
                            <FontAwesomeIcon
                              className={styles.hoursDone}
                              icon={faClock}
                              title="Total Hours Completed this Week"
                            />
                            /
                            <FontAwesomeIcon
                              className={styles.hoursLeft}
                              icon={faClock}
                              title="Total Remaining Hours"
                            />
                          </div>
                          <div className={styles['team-clocks-buttons-row']}>
                            <button
                              type="button"
                              onClick={handleShowTrackers}
                              className={[
                                styles.m1,
                                styles.headerToggleBtn,
                                showTrackers ? styles.headerToggleBtnActive : '',
                                darkMode ? styles.boxShadowDark : styles.boxShadowLight,
                              ].join(' ')}
                            >
                              {showTrackers ? 'Hide Trackers' : 'Show Trackers'}
                            </button>
                          </div>
                        </div>
                      </th>
                    </tr>
                  </thead>
                </Table>
              </th>

              {deadlineFilterActive && (
                <>
                  <th scope="col" className={styles.taskHourColumn}>
                    Weekly Committed Hours
                  </th>
                  <th scope="col" className={styles.taskHourColumn}>
                    Total Hours Completed This Week
                  </th>
                  <th scope="col" className={styles.taskHourColumn}>
                    Total Remaining Hours
                  </th>
                </>
              )}
              <th colSpan={3} className={styles['team-member-tasks-headers']}>
                <Table
                  borderless
                  className={[
                    styles['team-member-tasks-subtable'],
                    darkMode ? styles.textLight : '',
                  ].join(' ')}
                >
                  <thead>
                    <tr>
                      <th className={styles['task-align']}>Task(s)</th>
                      <th className={styles['team-task-progress']}>Progress</th>
                    </tr>
                  </thead>
                </Table>
              </th>
            </tr>
          </thead>

          <tbody className={darkMode ? styles.darkTbody : ''}>
            {selectionsLoaded &&
            teamList.length > 0 &&
            (!deadlineFilterActive || visibleUsers.length > 0) ? (
              visibleUsers.map(({ user, matchingTasks }) => {
                const taskNode = (
                  <TeamMemberTask
                    key={isTimeFilterActive ? undefined : user.personId}
                    user={user}
                    matchingTasks={matchingTasks}
                    showTeamCode={deadlineFilterActive}
                    showHourColumns={deadlineFilterActive}
                    userPermission={props?.auth?.user?.permissions?.frontPermissions?.includes(
                      permissions.putReviewStatus,
                    )}
                    teamRoles={
                      user.teams !== undefined && user.teams.length > 0
                        ? filteredTeamRoles(user.teams)
                        : ''
                    }
                    handleOpenTaskNotificationModal={handleOpenTaskNotificationModal}
                    handleMarkAsDoneModal={handleMarkAsDoneModal}
                    handleRemoveFromTaskModal={handleRemoveFromTaskModal}
                    handleTaskModalOption={handleTaskModalOption}
                    userRole={displayUser.role}
                    updateTaskStatus={updateTaskStatus}
                    onPronounsSaved={updateUserPronouns}
                    userId={displayUser._id}
                    showWhoHasTimeOff={showWhoHasTimeOff}
                    showTrackers={showTrackers}
                    showTasks={deadlineFilterActive || showTasks}
                    onTimeOff={userOnTimeOff[user.personId]}
                    goingOnTimeOff={userGoingOnTimeOff[user.personId]}
                    displayUser={displayUser}
                    userStateCatalog={userStateCatalog}
                    onCatalogChange={setUserStateCatalog}
                    userStateSelection={userStateSelections[user.personId] || []}
                    onSelectionChange={(uid, updated) =>
                      setUserStateSelections(prev => ({ ...prev, [uid]: updated }))
                    }
                    expandAll={deadlineFilterActive || expandAll}
                  />
                );
                if (!isTimeFilterActive) {
                  return taskNode;
                }
                return (
                  <Fragment key={user.personId}>
                    {taskNode}

                    {timeEntriesList.length > 0 &&
                      timeEntriesList
                        .filter(timeEntry => timeEntry.personId === user.personId)
                        .map(timeEntry => (
                          <tr
                            className={styles['table-row']}
                            data-testid="table-row"
                            key={timeEntry._id}
                          >
                            <td colSpan={deadlineFilterActive ? 9 : 6} className={styles.p0}>
                              <TimeEntry
                                from="TaskTab"
                                data={timeEntry}
                                displayYear
                                key={timeEntry._id}
                                timeEntryUserProfile={timeEntry.userProfile}
                              />
                            </td>
                          </tr>
                        ))}
                  </Fragment>
                );
              })
            ) : selectionsLoaded && deadlineFilterActive ? (
              <tr>
                <td colSpan={9}>No tasks match the selected filters.</td>
              </tr>
            ) : (
              <SkeletonLoading
                template="TeamMemberTasks"
                data-testid="skeleton-loading-team-member-tasks-row"
              />
            )}
          </tbody>
        </Table>
      </div>
    </div>
  );
});

const userShape = PropTypes.shape({
  _id: PropTypes.string,
  role: PropTypes.string,
  userid: PropTypes.string,
  permissions: PropTypes.shape({
    frontPermissions: PropTypes.arrayOf(PropTypes.string),
  }),
});

TeamMemberTasks.propTypes = {
  authUser: userShape,
  displayUser: userShape,
  usersWithTasks: PropTypes.arrayOf(PropTypes.object),
  usersWithTimeEntries: PropTypes.arrayOf(PropTypes.object),
  darkMode: PropTypes.bool,
  filteredUserTeamIds: PropTypes.arrayOf(PropTypes.string),
  auth: PropTypes.shape({
    user: PropTypes.shape({
      permissions: PropTypes.shape({
        frontPermissions: PropTypes.arrayOf(PropTypes.string),
      }),
    }),
  }),
};

const mapStateToProps = state => ({
  authUser: state.auth.user,
  displayUser: state.userProfile,
  isLoading: state.teamMemberTasks.isLoading,
  usersWithTasks: state.teamMemberTasks.usersWithTasks,
  usersWithTimeEntries: state.teamMemberTasks.usersWithTimeEntries,
  darkMode: state.theme.darkMode,
});

TeamMemberTasks.displayName = 'TeamMemberTasks';

export default connect(mapStateToProps, null)(TeamMemberTasks);
