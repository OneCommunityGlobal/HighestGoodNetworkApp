import _ from 'lodash';

export const getPeopleReportData = state => ({
  auth: state.auth,
  userProfile: state.userProfile,
  userTask: state.userTask,
  infringements: state.userProfile.infringements,
  user: _.get(state, 'user', {}),
  timeEntries: state.timeEntries,
  userProjects: state.userProjects,
  allProjects: _.get(state, 'allProjects'),
  allTeams: state,
  isAssigned: state.isAssigned,
  isActive: state.isActive,
  priority: state.priority,
  status: state.status,
  hasFilter: state.hasFilter,
  allClassification: state.allClassification,
  classification: state.classification,
  users: state.users,
  classificationList: state.classificationList,
  priorityList: state.priorityList,
  statusList: state.statusList,
  tangibleHoursReportedThisWeek: Number.parseFloat(state.userProfile.tangibleHoursReportedThisWeek) || 0,
  darkMode: state.theme.darkMode,
});

export const peopleTasksPieChartViewData = (state) => {
  const userProjects = state.userProjects;
  const timeEntries = state.timeEntries;
  const userId = state.userProfile?._id;

  const period = Array.isArray(timeEntries?.period) ? timeEntries.period : [];

  const allUserEntries = period.filter(
    e => (e.personId ?? e.userId) === userId
  );

  const completedUserEntries = allUserEntries.filter(e => e.isActive === true);

  const projectHours = {};
  const projectNames = {};

  allUserEntries.forEach(entry => {
    const { projectId, taskId, projectName } = entry;
    if (!projectId || taskId) return;
    const time = (entry.hours || 0) + (entry.minutes || 0) / 60;
    projectHours[projectId] = (projectHours[projectId] || 0) + time;
    if (projectName) projectNames[projectId] = projectName;
  });

  const hoursLoggedToProjectsOnly = Object.entries(projectHours).map(([projectId, totalTime]) => {
    const project = (userProjects?.projects || []).find(p => p.projectId === projectId);
    return {
      projectId,
      projectName: project?.projectName || projectNames[projectId] || `Unknown (${projectId.slice(-6)})`,
      totalTime,
    };
  });

  const userTasks = state.userTask?.tasks || [];

  const taskHours = Object.create(null);
  allUserEntries.forEach(entry => {
    if (entry.taskId == null) return;
    const { taskId: taskKey, projectId, relatedWorkLinks } = entry;
    const taskName = entry.taskName || `Task in "${entry.projectName || 'Unknown Project'}"`;

    if (!taskHours[taskKey]) {
      taskHours[taskKey] = { totalTime: 0, projectId, taskName };
    }
    const task = taskHours[taskKey];
    if (Array.isArray(relatedWorkLinks) && relatedWorkLinks.length && !task.relatedWorkLinks) {
      task.relatedWorkLinks = relatedWorkLinks;
    }
    task.totalTime += (entry.hours || 0) + (entry.minutes || 0) / 60;
  });

  const tasksArray = Object.keys(taskHours).map(taskId => {
    const t = taskHours[taskId];
    return {
      projectId: taskId,
      projectName: t.taskName,
      totalTime: t.totalTime,
      relatedWorkLinks: t.relatedWorkLinks,
    };
  });

  const tasksWithLoggedHoursById = tasksArray;
  const tasksLegend = tasksArray;

  return {
    hoursLoggedToProjectsOnly,
    tasksWithLoggedHoursById,
    tasksLegend,
    showTasksPieChart: tasksWithLoggedHoursById.length > 0,
    showProjectsPieChart: hoursLoggedToProjectsOnly.some(p => p.totalTime > 0),
    displayedTasksWithLoggedHoursById: {},
    displayedTasksLegend: {},
    showViewAllTasksButton: false,
  };
};
