const APIEndpoint =
  process.env.REACT_APP_APIENDPOINT || 'http://localhost:4500/api';


export const ENDPOINTS = {

  APIEndpoint: () => APIEndpoint,
  JOB_APPLICATION_EMAIL_RECIPIENTS:`${APIEndpoint}/job-application-email-recipients`,
  USER_PROFILES: `${APIEndpoint}/userProfile`,
  USER_PROFILE: userId => `${APIEndpoint}/userprofile/${userId}`,
  HGN_FORMS: `${APIEndpoint}/form`,
  USER_PROFILE_FIXED: userId => `${APIEndpoint}/userProfile/${userId}`,
  USER_PROFILE_PROPERTY: userId => `${APIEndpoint}/userprofile/${userId}/property`,
  USER_PROFILE_PRONOUNS: userId => `${APIEndpoint}/userprofile/${userId}/pronouns`,
  USER_PAUSE: userId => `${APIEndpoint}/userProfile/${userId}/pause`,
  VERIFY_PRODUCTION_IDENTITY: `${APIEndpoint}/production-identity/verify`,
  UPDATE_REHIREABLE_STATUS: userId => `${APIEndpoint}/userprofile/${userId}/rehireable`,
  UPDATE_STATUS_NOTE: userId => `${APIEndpoint}/userProfile/${userId}/statusNote`,
  TOGGLE_VISIBILITY: userId => `${APIEndpoint}/userprofile/${userId}/toggleInvisibility`,
  USER_PROFILE_UPDATE: `${APIEndpoint}/userprofile/update`,
  ADD_BLUE_SQUARE: userId => `${APIEndpoint}/userprofile/${userId}/addInfringement`,

  TASKS_TRENDS: () => `${APIEndpoint}/tasks/trends`,
  TASKS_SUMMARY: () => `${APIEndpoint}/tasks/summary`,

  TOP_CONVERTED: (limit, startDate, endDate) => {
    const dateParams =
      startDate && endDate
        ? `&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
        : '';
    return `${APIEndpoint}/job-analytics/top-converted?limit=${limit}${dateParams}`;
  },
  LEAST_CONVERTED: (limit, startDate, endDate) => {
    const dateParams =
      startDate && endDate
        ? `&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
        : '';
    return `${APIEndpoint}/job-analytics/least-converted?limit=${limit}${dateParams}`;
  },
  MODIFY_BLUE_SQUARE: (userId, blueSquareId) =>
    `${APIEndpoint}/userprofile/${userId}/infringements/${blueSquareId}`,

  // Blue Square Email Triggers
  BLUE_SQUARE_RESEND_INFRINGEMENT_EMAILS: () =>
    `${APIEndpoint}/blueSquare/resend-infringement-emails-only`,
  BLUE_SQUARE_RESEND_WEEKLY_SUMMARY_EMAILS: () =>
    `${APIEndpoint}/blueSquare/resend-weekly-summary-emails`,
  USERS_ALLTEAMCODE_CHANGE: `${APIEndpoint}/AllTeamCodeChanges`,
  REPLACE_TEAM_CODE: `${APIEndpoint}/userProfile/replaceTeamCode`,

  USERS_REMOVE_PROFILE_IMAGE: `${APIEndpoint}/userProfile/profileImage/remove`,
  USERS_UPDATE_PROFILE_FROM_WEBSITE: `${APIEndpoint}/userProfile/profileImage/imagefromwebsite`,
  USER_PROFILE_BASIC_INFO: source => `${APIEndpoint}/userProfile/basicInfo/${source}`,
  // Single-user lookup contract: backend reads this as req.query.userId, not a path segment.
  USER_PROFILE_BASIC_INFO_BY_ID: userId => `${APIEndpoint}/userProfile/basicInfo?userId=${userId}`,
  USER_AUTOCOMPLETE: searchText => `${APIEndpoint}/userProfile/autocomplete/${searchText}`,
  SEARCH_USER: `${APIEndpoint}/users/search`,
  TOGGLE_BIO_STATUS: userId => `${APIEndpoint}/userProfile/${userId}/toggleBio`,

  INFO_COLLECTIONS: `${APIEndpoint}/informations`,
  INFO_COLLECTION: infoId => `${APIEndpoint}/informations/${infoId}`,
  USER_PROFILE_BY_NAME: userName => `${APIEndpoint}/userProfile/name/${userName}`,
  USER_PROFILE_BY_SINGLE_NAME: singleName => `${APIEndpoint}/userProfile/singleName/${singleName}`,
  USER_PROFILE_BY_FULL_NAME: fullName => `${APIEndpoint}/userProfile/fullName/${fullName}`,
  USER_TEAM: userId => `${APIEndpoint}/userprofile/teammembers/${userId}`,
  USER_REFRESH_TOKEN: userId => `${APIEndpoint}/refreshToken/${userId}`,
  USER_ALL_TEAM_CODE: `${APIEndpoint}/userProfile/teamCode/list`,
  LOGIN: `${APIEndpoint}/login`,
  PROJECTS: `${APIEndpoint}/projects`,
  PROJECTS_COMMITTED_HOURS: `${APIEndpoint}/projects/committed-hours`,
  TEAMS_COMMITTED_HOURS: `${APIEndpoint}/team/committed-hours`,
  ARCHIVEDPROJECTS: `${APIEndpoint}/archivedProjects`,
  TEAM: `${APIEndpoint}/team`,
  TEAM_DATA: teamId => `${APIEndpoint}/team/${teamId}`,
  TEAM_USERS: teamId => `${APIEndpoint}/team/${teamId}/users`,
  USER_PROJECTS: userId => `${APIEndpoint}/projects/user/${userId}`,
  JOB_ANALYTICS: `${APIEndpoint}/jobAnalytics/data`,
  JOB_ANALYTICS_REALTIME: `${APIEndpoint}/jobAnalytics/realtime`,
  PROJECT: `${APIEndpoint}/project/`,
  PROJECT_BY_ID: projectId => `${APIEndpoint}/project/${projectId}`,
  PROJECT_MEMBER_SEARCH: (projectId, query) =>
    `${APIEndpoint}/projects/${projectId}/users/search/${encodeURIComponent(query)}`,
  BADGE_COUNT: userId => `${APIEndpoint}/badge/badgecount/${userId}`,
  BADGE_COUNT_RESET: userId => `${APIEndpoint}/badge/badgecount/reset/${userId}`,
  PROJECT_MEMBER: projectId => `${APIEndpoint}/project/${projectId}/users`,
  PROJECT_MEMBER_SUMMARY: projectId => `${APIEndpoint}/project/${projectId}/users/summary`,
  PROJECT_MEMBER_ACTIVE: projectId =>
    `${APIEndpoint}/project/${projectId}/users?fields=_id,activeUserCount`,
  PROJECTS_WITH_ACTIVE_USERS: `${APIEndpoint}/projects/with-active-users`,
  UPDATE_PASSWORD: userId => `${APIEndpoint}/userprofile/${userId}/updatePassword`,
  FORCE_PASSWORD: `${APIEndpoint}/forcepassword`,
  LEADER_BOARD: userId => `${APIEndpoint}/dashboard/leaderboard/${userId}`,
  ORG_DATA: `${APIEndpoint}/dashboard/leaderboard/org/data`,
  TROPHY_ICON: (userId, trophyFollowedUp) =>
    `${APIEndpoint}/dashboard/leaderboard/trophyIcon/${userId}/${trophyFollowedUp}`,

  // Questionnaire endpoints
  QUESTIONNAIRE_STATUS: `${APIEndpoint}/hgnform/questionnaire/status`,
  QUESTIONNAIRE_CHECK_MODAL: userId => `${APIEndpoint}/dashboard/questionaire/checkModal/${userId}`,
  QUESTIONNAIRE_FEEDBACK_REQUEST: () => `${APIEndpoint}/dashboard/questionaire/feedbackrequest`,
  QUESTIONNAIRE_CLOSE_PERMANENTLY: () =>
    `${APIEndpoint}/dashboard/questionaire/checkUserFoundHelpSomewhere`,
  QUESTIONNAIRE_USER_NAMES_LIST: () => `${APIEndpoint}/dashboard/questionaire/userNamesList`,


  SERVER_TIME: `${APIEndpoint}/servertime`,
  TIME_ENTRIES_PERIOD: (userId, fromDate, toDate) =>
    `${APIEndpoint}/TimeEntry/user/${userId}/${fromDate}/${toDate}`,
  TIME_ENTRIES_USERS_HOURS_PERIOD: `${APIEndpoint}/TimeEntry/users/totalHours`,
  TIME_ENTRIES_USER_LIST: `${APIEndpoint}/TimeEntry/users`,
  TIME_ENTRIES_REPORTS: `${APIEndpoint}/TimeEntry/reports`,
  TIME_ENTRIES_REPORTS_TOTAL_PROJECT_REPORT: `${APIEndpoint}/TimeEntry/reports/projects`,
  TIME_ENTRIES_REPORTS_TOTAL_PEOPLE_REPORT: `${APIEndpoint}/TimeEntry/reports/people`,
  TIME_ENTRIES_LOST_USER_LIST: `${APIEndpoint}/TimeEntry/lostUsers`,
  TIME_ENTRIES_LOST_PROJ_LIST: `${APIEndpoint}/TimeEntry/lostProjects`,
  TIME_ENTRIES_LOST_TEAM_LIST: `${APIEndpoint}/TimeEntry/lostTeams`,
  TIME_ENTRY: () => `${APIEndpoint}/TimeEntry`,
  TIME_ENTRY_SPLIT: () => `${APIEndpoint}/TimeEntry/split`,
  TIME_ENTRY_SPLIT_RECEIPT: batchId => `${APIEndpoint}/TimeEntry/split/${encodeURIComponent(batchId)}`,
  TIME_ENTRY_CHANGE: timeEntryId => `${APIEndpoint}/TimeEntry/${timeEntryId}`,
  TIMELOG_TRACKING: userId => `${APIEndpoint}/timelogTracking/${userId}`,
  WBS_ALL: `${APIEndpoint}/wbs`,
  WBS: projectId => `${APIEndpoint}/wbs/${projectId}`,
  GET_WBS: wbsId => `${APIEndpoint}/wbsId/${wbsId}`,
  TASKS: (wbsId, level, mother) => `${APIEndpoint}/tasks/${wbsId}/${level}/${mother || '0'}`,
  TASK: wbsId => `${APIEndpoint}/task/${wbsId}`,
  TASK_IMPORT: wbsId => `${APIEndpoint}/task/import/${wbsId}`,
  TASK_WBS_DELETE: wbsId => `${APIEndpoint}/task/wbs/del/${wbsId}`,
  TASK_WBS: wbsId => `${APIEndpoint}/task/wbs/${wbsId}`,
  TASKS_UPDATE: `${APIEndpoint}/tasks/update`,
  TASKS_BY_USERID: userId => `${APIEndpoint}/tasks/user/${userId}`,
  RESOLVED_TASKS: (page, limit) => `${APIEndpoint}/tasks/resolved?page=${page}&limit=${limit}`,
  TASK_EXTENSIONS_THIS_WEEK: () => `${APIEndpoint}/tasks/extensions/this-week`,
  // TASKS_BY_userID: userId => `${APIEndpoint}/tasks/userProfile/${userId}`,
  TASK_DEL: (taskId, motherId) => `${APIEndpoint}/task/del/${taskId}/${motherId}`,
  GET_TASK: taskId => `${APIEndpoint}/task/${taskId}`,
  TASK_UPDATE: taskId => `${APIEndpoint}/task/update/${taskId}`,
  TASK_DELETE_BY_ID: (taskId, userId) => `${APIEndpoint}/task/deleteTask/${taskId}/${userId}`,
  TASK_UPDATE_STATUS: taskId => `${APIEndpoint}/task/updateStatus/${taskId}`,
  TASK_CHANGE_LOGS: taskId => `${APIEndpoint}/task/${taskId}/changeLogs`,
  DELETE_CHILDREN: taskId => `${APIEndpoint}/task/delete/children/${taskId}`,
  GET_USER_BY_NAME: name => `${APIEndpoint}/userprofile/name/${name}`,
  FIX_TASKS: wbsId => `${APIEndpoint}/tasks/${wbsId}`,
  UPDATE_PARENT_TASKS: wbsId => `${APIEndpoint}/task/updateAllParents/${wbsId}`,
  MOVE_TASKS: wbsId => `${APIEndpoint}/tasks/moveTasks/${wbsId}`,
  WEEKLY_SUMMARIES_REPORT: () => `${APIEndpoint}/reports/weeklysummaries`,
  WEEKLY_SUMMARIES_TEAM_CODES: () => `${APIEndpoint}/reports/weeklysummaries/teamcodes`,
  WEEKLY_SUMMARIES_BIO: () => `${APIEndpoint}/reports/weeklysummaries/bio`,
  WEEKLY_SUMMARIES_FILTERS: `${APIEndpoint}/weeklySummariesFilters`,
  WEEKLY_SUMMARIES_FILTER_BY_ID: filterId => `${APIEndpoint}/weeklySummariesFilters/${filterId}`,
  WEEKLY_SUMMARIES_FILTER_REPLACE_CODES: `${APIEndpoint}/weeklySummariesFilters/replaceTeamcodes`,
  WEEKLY_SUMMARIES_FILTER_REPLACE_INDIVIDUAL_CODES: `${APIEndpoint}/weeklySummariesFilters/replaceIndividualTeamcodes`,
  SAVE_SUMMARY_RECEPIENTS: userid => `${APIEndpoint}/reports/recepients/${userid}`,
  GET_SUMMARY_RECEPIENTS: () => `${APIEndpoint}/reports/getrecepients`,
  KITCHEN_REPORTS_EXPORT_PDF: () => `${APIEndpoint}/kitchenandinventory/reports/export/pdf`,
  KITCHEN_REPORTS_EXPORT_CSV: () => `${APIEndpoint}/kitchenandinventory/reports/export/csv`,
  GET_CURRENT_WARNINGS: () => `${APIEndpoint}/currentWarnings`,
  POST_NEW_WARNING: () => `${APIEndpoint}/currentWarnings`,
  UPDATE_WARNING_DESCRIPTION: warningId => `${APIEndpoint}/currentWarnings/${warningId}`,
  REORDER_WARNING_DESCRIPTIONS: () => `${APIEndpoint}/currentWarnings`,
  DELETE_WARNING_DESCRIPTION: warningId => `${APIEndpoint}/currentWarnings/${warningId}`,
  EDIT_WARNING_DESCRIPTION: () => `${APIEndpoint}/currentWarnings/edit`,
  GET_WARNINGS_BY_USER_ID: userId => `${APIEndpoint}/warnings/${userId}`,
  GET_SPECIAL_WARNINGS: userId => `${APIEndpoint}/warnings/${userId}/special`,
  POST_WARNINGS_BY_USER_ID: userId => `${APIEndpoint}/warnings/${userId}`,
  DELETE_WARNINGS_BY_USER_ID: userId => `${APIEndpoint}/warnings/${userId}`,
  AUTHORIZE_WEEKLY_SUMMARY_REPORTS: () =>
    `${APIEndpoint}/userProfile/authorizeUser/weeeklySummaries`,
  TOTAL_ORG_SUMMARY: (startDate, endDate, comparisonStartDate, comparisonEndDate) =>
    `${APIEndpoint}/reports/volunteerstats?startDate=${startDate}&endDate=${endDate}&comparisonStartDate=${comparisonStartDate ||
    ''}&comparisonEndDate=${comparisonEndDate || ''}`,
  VOLUNTEER_TRENDS: (timeFrame, offset, customStartDate, customEndDate) =>
    `${APIEndpoint}/reports/volunteertrends?timeFrame=${timeFrame}&offset=${offset}${customStartDate ? `&customStartDate=${customStartDate}` : ''
    }${customEndDate ? `&customEndDate=${customEndDate}` : ''}`,
  HOURS_TOTAL_ORG_SUMMARY: (startDate, endDate) =>
    `${APIEndpoint}/reports/overviewsummaries/taskandprojectstats?startDate=${startDate}&endDate=${endDate}`,
  VOLUNTEER_ROLES_TEAM_STATS: (endDate, activeMembersMinimum) =>
    `${APIEndpoint}/reports/teams?endDate=${endDate}&activeMembersMinimum=${activeMembersMinimum}`,

  POPUP_EDITORS: `${APIEndpoint}/popupeditors/`,
  POPUP_EDITOR_BY_ID: id => `${APIEndpoint}/popupeditor/${id}`,
  POPUP_EDITOR_BACKUP_BY_ID: id => `${APIEndpoint}/backup/popupeditor/${id}`,

  TEAM_MEMBERS: teamId => `${APIEndpoint}/team/${teamId}/users`,
  TEAM_BY_ID: teamId => `${APIEndpoint}/team/${teamId}`,
  APPLICANT_VOLUNTEER_RATIO: `${APIEndpoint}/applicant-volunteer-ratio`,
  USER_UNREAD_TASK_NOTIFICATIONS: userId => `${APIEndpoint}/tasknotification/user/${userId}`,
  // BADGE: () => `${APIEndpoint}/badge`,
  BADGE: () => `${APIEndpoint}/badge/getAllBadges`,
  BADGE_ASSIGN_MULTIPLE: `${APIEndpoint}/badge/assign`,
  BADGE_ASSIGN: userId => `${APIEndpoint}/badge/assign/${userId}`,
  BADGE_BY_ID: badgeId => `${APIEndpoint}/badge/${badgeId}`,
  ADMIN_LIST: () => `${APIEndpoint}/reports/getAdminList`,
  SEND_EMAIL_REPORT: () => `${APIEndpoint}/reports/sendEmailReport`,

  TEAM_MEMBER_TASKS: userId => `${ENDPOINTS.APIEndpoint()}/user/${userId}/teams/tasks`,
  CREATE_OR_UPDATE_TASK_NOTIFICATION: taskId =>
    `${ENDPOINTS.APIEndpoint()}/task/${taskId}/tasknotification`,
  DELETE_TASK_NOTIFICATION: taskNotificationId =>
    `${APIEndpoint}/tasknotification/${taskNotificationId}`,

  POPULARITY: (range, roles, start, end) => {
    let url = `${APIEndpoint}/popularity?`;
    if (range) url += `range=${range}&`;
    if (roles && roles.length > 0) {
      url += `roles=${encodeURIComponent(JSON.stringify(roles))}&`;
    }
    if (start) url += `start=${encodeURIComponent(start)}&`;
    if (end) url += `end=${encodeURIComponent(end)}&`;
    return url.slice(0, -1);
  },
  POPULARITY_ROLES: `${APIEndpoint}/popularity/roles`,

  ENHANCED_POPULARITY: (range, roles, start, end, includeLowVolume) => {
    let url = `${APIEndpoint}/popularity-enhanced/timeline?`;
    if (range) url += `range=${range}&`;
    if (roles && roles.length > 0) {
      url += `roles=${encodeURIComponent(roles.join(','))}&`;
    }
    if (start) url += `start=${encodeURIComponent(start)}&`;
    if (end) url += `end=${encodeURIComponent(end)}&`;
    if (includeLowVolume !== undefined) url += `includeLowVolume=${includeLowVolume}&`;
    return url.slice(0, -1);
  },
  ENHANCED_POPULARITY_ROLES: `${APIEndpoint}/popularity-enhanced/roles-enhanced`,
  ENHANCED_POPULARITY_PAIRS: roles =>
    `${APIEndpoint}/popularity-enhanced/role-pairs?roles=${encodeURIComponent(roles.join(','))}`,

  // titles endpoints
  TITLES: () => `${APIEndpoint}/title`,
  // TITLES: () => `${APIEndpoint}/title/deleteAll`,
  TITLE_BY_ID: titleId => `${APIEndpoint}/title/${titleId}`,
  CREATE_NEW_TITLE: () => `${APIEndpoint}/title`,
  EDIT_OLD_TITLE: () => `${APIEndpoint}/title/update`,
  DELETE_TITLE_BY_ID: titleId => `${APIEndpoint}/title/${titleId}`,
  REORDER_TITLES: () => `${APIEndpoint}/title/order`,

  DELETE_TASK_NOTIFICATION_BY_USER_ID: (taskId, userId) =>
    `${APIEndpoint}/tasknotification/${userId}/${taskId}`,
  TASK_EDIT_SUGGESTION: () => `${APIEndpoint}/taskeditsuggestion`,
  REJECT_TASK_EDIT_SUGGESTION: taskEditSuggestionId =>
    `${APIEndpoint}/taskeditsuggestion/${taskEditSuggestionId}`,

  // Student Tasks (Education Portal)
  STUDENT_TASKS: () => `${APIEndpoint}/student/tasks`,
  STUDENT_TASK_MARK_DONE: taskId => `${APIEndpoint}/student/tasks/${taskId}/mark-done`,
  STUDENT_TASK_LOG_HOURS: taskId => `${APIEndpoint}/student/tasks/${taskId}/log-hours`,

  // Intermediate Tasks (Education Portal)
  INTERMEDIATE_TASKS: () => `${APIEndpoint}/educator/intermediate-tasks`,
  INTERMEDIATE_TASK_BY_ID: id => `${APIEndpoint}/educator/intermediate-tasks/${id}`,
  INTERMEDIATE_TASKS_BY_PARENT: taskId => `${APIEndpoint}/educator/tasks/${taskId}/intermediate`,

  TIMER_SERVICE: new URL('/timer-service', APIEndpoint.replace('http', 'ws')).toString(),
  TIMEZONE_LOCATION: location => `${APIEndpoint}/timezone/${location}`,

  ROLES: () => `${APIEndpoint}/roles`,
  ROLES_BY_ID: roleId => `${APIEndpoint}/roles/${roleId}`,

  MONTHS_PLEDGED: (startDate, endDate, roles) => {
    let url = `${APIEndpoint}/analytics/months-pledged?`;
    if (startDate) url += `startDate=${encodeURIComponent(startDate)}&`;
    if (endDate) url += `endDate=${encodeURIComponent(endDate)}&`;
    if (roles && roles.length > 0) url += `roles=${encodeURIComponent(roles.join(','))}&`;
    return url;
  },

  INJURIES_DISTRIBUTION: (projectId, startDate, endDate, groupBy = 'severity') => {
    let url = `${APIEndpoint}/injuries/distribution`;
    const params = new URLSearchParams();
    if (projectId && projectId !== 'all') params.append('projectId', projectId);
    if (startDate) params.append('startDate', startDate);
    if (endDate) params.append('endDate', endDate);
    if (groupBy) params.append('groupBy', groupBy);
    const queryString = params.toString();
    return queryString ? `${url}?${queryString}` : url;
  },
  INJURY_PROJECTS: () => `${APIEndpoint}/injuries/projects`,

  PRESETS: () => `${APIEndpoint}/rolePreset`,
  PRESETS_BY_ID: roleNameOrPresetId => `${APIEndpoint}/rolePreset/${roleNameOrPresetId}`,

  OWNERMESSAGE: () => `${APIEndpoint}/ownerMessage`,
  OWNER_MESSAGE_HISTORY: (page, limit) => `${APIEndpoint}/ownerMessageLogs?page=${page}&limit=${limit}`,

  AI_PROMPT: () => `${APIEndpoint}/dashboard/aiPrompt`,
  COPIED_AI_PROMPT: userId => `${APIEndpoint}/dashboard/aiPrompt/copied/${userId}`,
  INTERACT_WITH_GPT: `${APIEndpoint}/interactWithGPT`,
  SETUP_NEW_USER: () => `${APIEndpoint}/getInitialSetuptoken`,
  VALIDATE_TOKEN: () => `${APIEndpoint}/validateToken`,
  SETUP_NEW_USER_PROFILE: () => `${APIEndpoint}/ProfileInitialSetup`,
  ALL_MAP_LOCATIONS: () => `${APIEndpoint}/mapLocations`,
  GET_SETUP_INVITATION: () => `${APIEndpoint}/getSetupInvitation`,
  REFRESH_SETUP_INVITATION_TOKEN: () => `${APIEndpoint}/refreshSetupInvitationToken`,
  CANCEL_SETUP_INVITATION_TOKEN: () => `${APIEndpoint}/cancelSetupInvitationToken`,
  // emails endpoint
  POST_EMAILS: `${APIEndpoint}/send-emails`,
  BROADCAST_EMAILS: `${APIEndpoint}/broadcast-emails`,
  EMAIL_OUTBOX: `${APIEndpoint}/email-outbox`,
  EMAIL_OUTBOX_BY_ID: emailId => `${APIEndpoint}/email-outbox/${emailId}`,
  RESEND_EMAIL: `${APIEndpoint}/resend-email`,
  RETRY_EMAIL: emailId => `${APIEndpoint}/retry-email/${emailId}`,
  PROCESS_PENDING_AND_STUCK_EMAILS: `${APIEndpoint}/process-pending-and-stuck-emails`,
  UPDATE_EMAIL_SUBSCRIPTION: `${APIEndpoint}/update-email-subsriptions`,
  NON_HGN_EMAIL_SUBSCRIPTION: `${APIEndpoint}/add-non-hgn-email-subscription`,
  CONFIRM_EMAIL_SUBSCRIPTION: `${APIEndpoint}/confirm-non-hgn-email-subscription`,
  REMOVE_EMAIL_SUBSCRIPTION: `${APIEndpoint}/remove-non-hgn-email-subscription`,

  PERMISSION_MANAGEMENT_UPDATE: () => `${APIEndpoint}/permission-management`,

  // reasons endpoints
  CREATEREASON: () => {
    return `${APIEndpoint}/reason/`;
  },
  GETALLUSERREASONS: userId => {
    return `${APIEndpoint}/reason/${userId}`;
  },
  GETSINGLEREASONBYID: userId => {
    return `${APIEndpoint}/reason/single/${userId}`;
  },
  PATCHUSERREASONBYID: userId => {
    return `${APIEndpoint}/reason/${userId}`;
  },
  DELETEUSERREASONBYID: userId => {
    return `${APIEndpoint}/reason/${userId}`;
  },

  MOUSEOVERTEXT: () => `${APIEndpoint}/mouseoverText`,
  MOUSEOVERTEXT_BY_ID: mouseoverTextId => `${APIEndpoint}/mouseoverText/${mouseoverTextId}`,
  PERMISSION_CHANGE_LOGS: userId => `${APIEndpoint}/permissionChangeLogs/${userId}`,

  GET_TOTAL_COUNTRY_COUNT: () => `${APIEndpoint}/getTotalCountryCount`,

  ANALYTICS_AVAILABLE_ROLES: () => `${APIEndpoint}/analytics/roles`,

  // Country Application Map Chart endpoints
  COUNTRY_APPLICATION_DATA: (params = {}) => {
    let url = `${APIEndpoint}/analytics/country-applications`;
    const queryParams = new URLSearchParams();

    if (params.roles && params.roles.length > 0) {
      queryParams.append('roles', params.roles.join(','));
    }
    // Include ALL so the API uses filter=all; omit timeFrame when startDate/endDate define the range
    if (params.timeFrame) {
      queryParams.append('timeFrame', params.timeFrame);
    }
    if (params.startDate) {
      queryParams.append('startDate', params.startDate);
    }
    if (params.endDate) {
      queryParams.append('endDate', params.endDate);
    }
    if (params.customDateRange) {
      queryParams.append('customDateRange', 'true');
    }

    const queryString = queryParams.toString();
    return queryString ? `${url}?${queryString}` : url;
  },

  GET_ALL_FOLLOWUPS: () => `${APIEndpoint}/followup`,

  SET_USER_FOLLOWUP: (userId, taskId) => `${APIEndpoint}/followup/${userId}/${taskId}`,
  GET_PROJECT_BY_PERSON: searchName => `${APIEndpoint}/userProfile/projects/${searchName}`,

  MEETING_POST: () => `${APIEndpoint}/meetings/new`,
  MEETING_GET: (startTime, endTime) =>
    `${APIEndpoint}/meetings?startTime=${startTime}&endTime=${endTime}`,
  MEETING_MARK_READ: (meetingId, recipient) =>
    `${APIEndpoint}/meetings/markRead/${meetingId}/${recipient}`,
  MEETING_GET_BY_PARTICIPANT: userId => `${APIEndpoint}/meetings/participant/${userId}`,
  MEETING_CALENDAR: meetingId => `${APIEndpoint}/meeting/${meetingId}/calendar`,

  FAQS: `${APIEndpoint}/faqs`,
  FAQ_BY_ID: faqId => `${APIEndpoint}/faqs/${faqId}`,
  SEARCH_FAQS: searchQuery => `${APIEndpoint}/faqs/search?q=${searchQuery}`,
  LOG_UNANSWERED_QUESTION: `${APIEndpoint}/faqs/log-unanswered`,
  ADD_FAQ: `${APIEndpoint}/faqs`,
  EDIT_FAQ: faqId => `${APIEndpoint}/faqs/${faqId}`,
  DELETE_FAQ: faqId => `${APIEndpoint}/faqs/${faqId}`,
  FAQ_HISTORY: faqId => `${APIEndpoint}/faqs/${faqId}/history`,
  UNANSWERED_FAQS: `${APIEndpoint}/faqs/unanswered`,
  DELETE_UNANSWERED_FAQ: faqId => `${APIEndpoint}/faqs/unanswered/${faqId}`,

  // bm dashboard endpoints
  BM_LOGIN: `${APIEndpoint}/bm/login`,
  BM_MATERIAL_TYPES: `${APIEndpoint}/bm/invtypes/materials`,
  BM_MATERIAL_TYPE: `${APIEndpoint}/bm/invtypes/material`,
  BM_MOST_WASTED_MATERIALS: `${APIEndpoint}/bm/materials/most-wasted`,
  BM_MATERIALS: `${APIEndpoint}/bm/materials`,
  BM_MATERIAL_COST_ESTIMATE: matTypeId => `${APIEndpoint}/bm/materials/cost-estimate/${matTypeId}`,
  BM_CONSUMABLES: `${APIEndpoint}/bm/consumables`,
  BM_UPDATE_CONSUMABLES: `${APIEndpoint}/bm/updateConsumablesRecord`,
  BM_UPDATE_HISTORY: itemType => `${APIEndpoint}/bm/${itemType}/updateHistory`,
  BM_CONSUMABLE_TYPES: `${APIEndpoint}/bm/invtypes/consumables`,
  BM_CONSUMABLES_PURCHASE: `${APIEndpoint}/bm/consumables/purchase`,
  BM_UPDATE_CONSUMABLE_STATUS: `${APIEndpoint}/bm/updateConsumableStatus`,
  BM_REUSABLE_TYPES: `${APIEndpoint}/bm/invtypes/reusables`,
  BM_REUSABLES: `${APIEndpoint}/bm/reusables`,
  BM_PURCHASE_REUSABLES: `${APIEndpoint}/bm/reusables/purchase`,
  BM_EQUIPMENT_TYPES: `${APIEndpoint}/bm/invtypes/equipments`,
  BM_EQUIPMENT_PURCHASE: `${APIEndpoint}/bm/equipment/purchase`,
  BM_EQUIPMENT_LOGS: `${APIEndpoint}/bm/equipments/logRecords`,
  BM_PROJECTS: `${APIEndpoint}/bm/projects`,
  BM_PROJECTS_WITH_LOCATION: `${APIEndpoint}/bm/projects/location`,
  BM_PROJECT_EXPENSE_BY_ID: projectId => `${APIEndpoint}/bm/project/${projectId}/expenses`,
  BM_PROJECT_BUDGET: projectId => `${APIEndpoint}/bm/project/${projectId}/budget`,
  BM_PROJECT_BY_ID: projectId => `${APIEndpoint}/bm/project/${projectId}`,
  BM_WEEKLY_PROJECT_SUMMARY_PROJECT_STATUS: `${APIEndpoint}/bm/weekly-project-summary/project-status`,
  BM_WEEKLY_PROJECT_SUMMARY_FINANCIAL_OVERVIEW: `${APIEndpoint}/bm/weekly-project-summary/financial-overview`,
  BM_DELETE_INVENTORTY_TYPE_BY_ID: id => `${APIEndpoint}/bm/invtypes/${id}`,
  BM_UPDATE_INVENTORY_TYPE_BY_ID: id => `${APIEndpoint}/bm/invtypes/${id}`,
  BM_PROJECT_MATERIALS_COST: `${APIEndpoint}/material-costs`,
  BM_MATERIAL_COST_CORRELATION: `${APIEndpoint}/bm/materials/cost-correlation`,
  BM_UPDATE_MATERIAL: `${APIEndpoint}/bm/updateMaterialRecord`,
  BM_UPDATE_MATERIAL_BULK: `${APIEndpoint}/bm/updateMaterialRecordBulk`,
  BM_UPDATE_MATERIAL_STATUS: `${APIEndpoint}/bm/updateMaterialStatus`,
  BM_MATERIAL_STOCK_OUT_RISK: `${APIEndpoint}/bm/materials/stock-out-risk`,
  BM_EXPENDITURE_PROJECTS: `${APIEndpoint}/bm/expenditure/projects`,
  BM_EXPENDITURE_PIE: projectId => `${APIEndpoint}/bm/expenditure/${projectId}/pie`,
  BM_UPDATE_REUSABLE: `${APIEndpoint}/bm/updateReusableRecord`,
  BM_UPDATE_REUSABLE_BULK: `${APIEndpoint}/bm/updateReusableRecordBulk`,
  BM_TOOL_TYPES: `${APIEndpoint}/bm/invtypes/tools`,
  BM_TOOLS_PURCHASE: `${APIEndpoint}/bm/tools/purchase`,
  BM_UPDATE_TOOL_STATUS: `${APIEndpoint}/bm/updateToolStatus`,
  POST_LESSON: `${APIEndpoint}/bm/lessons/new`,
  BM_LESSONS: `${APIEndpoint}/bm/lessons`,
  BM_LESSON_TAGS_FREQUENT: `${APIEndpoint}/bm/lessons/tags/frequent`,
  BM_LESSONS_LEARNT: `${APIEndpoint}/bm/lessons-learnt`,
  BM_LESSON: `${APIEndpoint}/bm/lesson/`,
  BM_LESSON_LIKES: lessonId => `${APIEndpoint}/bm/lesson/${lessonId}/like`,
  BM_EXTERNAL_TEAM: `${APIEndpoint}/bm/externalTeam`,
  BM_INJURY_CREATE: `${APIEndpoint}/bm/injuries`,
  BM_INVENTORY_UNITS: `${APIEndpoint}/bm/inventoryUnits`,
  BM_INVENTORY_UNIT_BY_ID: unitId => `${APIEndpoint}/bm/inventoryUnits/${unitId}`,
  BM_INVTYPE_ROOT: `${APIEndpoint}/bm/invtypes`,
  BM_INVTYPE_BY_ID: typeId => `${APIEndpoint}/bm/invtypes/${typeId}`,
  BM_TOOLS: `${APIEndpoint}/bm/tools/`,
  BM_TOOL_BY_ID: singleToolId => `${APIEndpoint}/bm/tools/${singleToolId}`,
  BM_TOOL_PROJECTS: `${APIEndpoint}/bm/tools-stoppage-reason/projects`,
  BM_TOOLS_STOPPAGE_BY_PROJECT: (projectId, startDate, endDate) => {
    let url = `${APIEndpoint}/bm/projects/${projectId}/tools-stoppage-reason`;
    const params = [];
    if (startDate) params.push(`startDate=${startDate}`);
    if (endDate) params.push(`endDate=${endDate}`);
    if (params.length > 0) url += `?${params.join('&')}`;
    return url;
  },
  BM_TOOL_AVAILABILITY: (toolId = '', projectId = '') =>
    `${APIEndpoint}/tools/availability?toolId=${toolId}&projectId=${projectId}`,
  // Tool replacement / breakdown susceptibility chart (backend PR #2037)
  TOOL_REPLACEMENTS: `${APIEndpoint}/tools/replacements`,
  BM_LOG_TOOLS: `${APIEndpoint}/bm/tools/log`,
  BM_TOOL_UTILIZATION: `${APIEndpoint}/tools/utilization`,
  BM_TOOL_UTILIZATION_INSIGHTS: `${APIEndpoint}/tools/utilization/insights`,
  BM_TOOL_UTILIZATION_EXPORT: `${APIEndpoint}/tools/utilization/export`,
  BM_EQUIPMENT_BY_ID: singleEquipmentId => `${APIEndpoint}/bm/equipment/${singleEquipmentId}`,
  BM_EQUIPMENT_STATUS_UPDATE: (equipmentId) => `${APIEndpoint}/bm/equipment/${equipmentId}/status`,
  BM_EQUIPMENTS: `${APIEndpoint}/bm/equipments`,
  BM_RENTAL_RETURN: itemId => `${APIEndpoint}/bm/rentals/${itemId}/return`,
  BM_RENTAL_EXTEND: itemId => `${APIEndpoint}/bm/rentals/${itemId}/extend`,
  BM_RENTAL_REMINDER: itemId => `${APIEndpoint}/bm/rentals/${itemId}/reminder`,
  BM_INVTYPE_TYPE: type => `${APIEndpoint}/bm/invtypes/${type}`,
  BM_ISSUE_CHART: `${APIEndpoint}/bm/issue/issue-chart`,
  BM_EQUIPMENT_INVTYPE: `${APIEndpoint}/bm/invtypes/equipment`,
  BM_REUSABLES_INVTYPE: `${APIEndpoint}/bm/invtypes/reusables`,
  BM_ISSUE_FORM: `${APIEndpoint}/bm/issue/add`,
  BM_INJURY_CATEGORY_BREAKDOWN: `${APIEndpoint}/bm/injuries/category-breakdown`,
  BM_INJURY_SEVERITIES: `${APIEndpoint}/bm/injuries/injury-severities`,
  BM_INJURY_TYPES: `${APIEndpoint}/bm/injuries/injury-types`,
  BM_INJURY_PROJECTS: `${APIEndpoint}/bm/injuries/project-injury`,
  BM_INJURY_TREND: `${APIEndpoint}/bm/injuries/trend-data`,
  BM_INJURY_OVER_TIME: `${APIEndpoint}/bm/injuries/over-time`,
  BM_INJURY_ISSUE: `${APIEndpoint}/bm/issues`,
  BM_INJURY_SEVERITY: `${APIEndpoint}/bm/injuries/severity-by-project`,
  BM_RENTAL_CHART: `${APIEndpoint}/bm/rentalChart`,
  BM_RENTAL_COST_OVER_TIME: `${APIEndpoint}/bm/rentals/cost-over-time`,
  BM_TOOLS_COST_BREAKDOWN: `${APIEndpoint}/bm/tools/cost-breakdown`,
  BM_TOOLS_RETURNED_LATE: `${APIEndpoint}/bm/tools/returned-late`,
  BM_TOOLS_RETURNED_LATE_PROJECTS: `${APIEndpoint}/bm/tools/returned-late/projects`,

  // Project cost tracking endpoints
  PROJECT_COST_IDS: `${APIEndpoint}/bm/projects-cost/ids`,
  PROJECT_COSTS_BY_ID: (projectId, categories, fromDate, toDate) => {
    let url = `${APIEndpoint}/bm/projects/${projectId}/costs`;
    const params = [];
    if (categories) params.push(`categories=${categories}`);
    if (fromDate) params.push(`fromDate=${fromDate}`);
    if (toDate) params.push(`toDate=${toDate}`);
    if (params.length > 0) url += `?${params.join('&')}`;
    return url;
  },
  TOOLS_AVAILABILITY_PROJECTS: `${APIEndpoint}/bm/tools-availability/projects`,
  BM_COST_BREAKDOWN: (projectId, startDate, endDate, categoryDetail) => {
    let url = `${APIEndpoint}/costs/breakdown`;
    const params = [];
    if (projectId) params.push(`projectId=${projectId}`);
    if (startDate) params.push(`startDate=${startDate}`);
    if (endDate) params.push(`endDate=${endDate}`);
    if (categoryDetail) params.push('categoryDetail=true');
    if (params.length > 0) url += `?${params.join('&')}`;
    return url;
  },
  TOOLS_AVAILABILITY_BY_PROJECT: (projectId, startDate, endDate) => {
    let url = `${APIEndpoint}/bm/projects/${projectId}/tools-availability`;
    const params = [];
    if (startDate) params.push(`startDate=${startDate}`);
    if (endDate) params.push(`endDate=${endDate}`);
    if (params.length > 0) url += `?${params.join('&')}`;
    return url;
  },
  BM_TAGS: `${APIEndpoint}/bm/tags`,
  BM_TAG_COUNTS: `${APIEndpoint}/bm/tags/counts`,
  BM_TAG_ADD: `${APIEndpoint}/bm/tags`,
  BM_TAGS_DELETE: `${APIEndpoint}/bm/tags`,

  BM_LONGEST_OPEN_ISSUES: `${APIEndpoint}/bm/issues/longest-open`,
  BM_MOST_EXPENSIVE_ISSUES: `${APIEndpoint}/bm/issues/most-expensive`,

  BM_ORGS_WITH_LOCATION: `${APIEndpoint}/bm/orgLocation`,
  ORG_DETAILS: projectId => `${APIEndpoint}/bm/orgLocation/${projectId}`,
  BM_PROJECT_MEMBERS: projectId => `${APIEndpoint}/bm/project/${projectId}/users`,
  KNOWLEDGE_EVOLUTION: `${APIEndpoint}/student/knowledge-evolution`,
  BM_UPDATE_NAME_AND_UNIT: invtypeId => `${APIEndpoint}/bm/invtypes/material/${invtypeId}`,
  BM_ITEM_UPDATE_HISTORY: invtypeId => `${APIEndpoint}/bm/invtypes/${invtypeId}/history`,

  PROJECT_GLOBAL_DISTRIBUTION: `${APIEndpoint}/projectglobaldistribution`,

  // bm time logger endpoints
  TIME_LOGGER_START: (projectId, memberId) =>
    `${APIEndpoint}/bm/timelogger/${projectId}/${memberId}/start`,
  TIME_LOGGER_PAUSE: (projectId, memberId) =>
    `${APIEndpoint}/bm/timelogger/${projectId}/${memberId}/pause`,
  TIME_LOGGER_STOP: (projectId, memberId) =>
    `${APIEndpoint}/bm/timelogger/${projectId}/${memberId}/stop`,
  TIME_LOGGER_LOGS: (projectId, memberId) =>
    `${APIEndpoint}/bm/timelogger/${projectId}/${memberId}/logs`,
  TIME_LOGGER_ALL_LOGS: projectId =>
    `${APIEndpoint}/bm/timelogger/${projectId}/logs`,

  GET_TIME_OFF_REQUESTS: () => `${APIEndpoint}/getTimeOffRequests`,
  ADD_TIME_OFF_REQUEST: () => `${APIEndpoint}/setTimeOffRequest`,
  UPDATE_TIME_OFF_REQUEST: id => `${APIEndpoint}/updateTimeOffRequest/${id}`,
  DELETE_TIME_OFF_REQUEST: id => `${APIEndpoint}/deleteTimeOffRequest/${id}`,
  BLUE_SQUARE_EMAIL_BCC: () => `${APIEndpoint}/AssignBlueSquareEmail`,
  DELETE_BLUE_SQUARE_EMAIL_BCC: id => `${APIEndpoint}/AssignBlueSquareEmail/${id}`,

  ADD_BLUE_SQUARE_EMAIL_CC: userId => `${APIEndpoint}/assignCCEmail/${userId}`,
  DELETE_BLUE_SQUARE_EMAIL_CC: (userId, email) => `${APIEndpoint}/removeCCEmail/${userId}/${email}`,

  WEEKLY_SUMMARY_EMAIL_BCC: () => `${APIEndpoint}/AssignWeeklySummaryEmail`,
  DELETE_WEEKLY_SUMMARY_EMAIL_BCC: id => `${APIEndpoint}/AssignWeeklySummaryEmail/${id}`,
  UPDATE_WEEKLY_SUMMARY_EMAIL_BCC: id => `${APIEndpoint}/AssignWeeklySummaryEmail/${id}`,

  HGN_FORM_GET_QUESTION: `${APIEndpoint}/questions`,
  HGN_FORM_UPDATE_QUESTION: id => `${APIEndpoint}/questions/${id}`,
  HGN_FORM_SUBMIT: `${APIEndpoint}/hgnform`,
  HGN_FORM_ACCESS: `${APIEndpoint}/hgnform/access`,
  HGN_FORM_UPDATE_USER_SKILLS_FOLLOWUP_SUBMIT: `${APIEndpoint}/skills/profile/updateFollowUp/`,
  SKILLS_PROFILE_UPDATE_YEARS_OF_EXPERIENCE: userId => `${APIEndpoint}/skills/profile/updateYearsOfExperience/${userId}`,
  // HGN Skills Dashboard
  SKILLS_PROFILE: userId => `${APIEndpoint}/skills/profile/${userId}`,
  // User State Indicator endpoints
  USER_STATE_CATALOG: `${APIEndpoint}/userstate/catalog`,
  USER_STATE_CATALOG_REORDER: `${APIEndpoint}/userstate/catalog/reorder`,
  USER_STATE_CATALOG_ITEM: key => `${APIEndpoint}/userstate/catalog/${key}`,
  USER_STATE_SELECTION: userId => `${APIEndpoint}/userstate/selection/${userId}`,
  USER_STATE_SELECTIONS_BATCH: `${APIEndpoint}/userstate/selections/batch`,
  USER_STATE_CATALOG_USAGE: key => `${APIEndpoint}/userstate/catalog/${key}/usage`,

  HGN_FORM_GET_TEAM_MEMBERS_BY_SKILL: skill => `${APIEndpoint}/userProfile/skills/${skill}`,
  HGN_FORM_GET_TEAM_MEMBERS_BY_SKILL_FALLBACK: skill => `${APIEndpoint}/team-skills/${skill}`,

  GET_JOB: jobId => `${APIEndpoint}/jobs/${jobId}`,

  CREATE_JOB_FORM: `${APIEndpoint}/jobforms`,
  UPDATE_JOB_FORM: `${APIEndpoint}/jobforms`,
  GET_JOB_FORM: formId => `${APIEndpoint}/jobforms/${formId}`,
  GET_ALL_JOB_FORMS: `${APIEndpoint}/jobforms/all`,
  /** Admin/Owner only — never call from the public apply UI. */
  GET_FORM_RESPONSES: formID => `${APIEndpoint}/jobforms/${formID}/responses`,
  SUBMIT_JOB_APPLICATION: formId =>
  `${APIEndpoint}/jobforms/${formId}/responses`,
  /** Owner/Admin CRM: paginated JobApplications across forms. */
  JOB_APPLICATIONS_SUMMARY: `${APIEndpoint}/jobforms/applications/summary`,
  JOB_APPLICATIONS_LIST: ({ page, limit, q, formId, from, to, sort } = {}) => {
    const params = new URLSearchParams();
    if (page) params.set('page', page);
    if (limit) params.set('limit', limit);
    if (q) params.set('q', q);
    if (formId) params.set('formId', formId);
    if (from) params.set('from', from);
    // Date inputs send YYYY-MM-DD. Send the end of that UTC day so the To date is inclusive.
    if (to) {
      const toValue = /^\d{4}-\d{2}-\d{2}$/.test(String(to).trim())
        ? `${String(to).trim()}T23:59:59.999Z`
        : to;
      params.set('to', toValue);
    }
    if (sort) params.set('sort', sort);
    const qs = params.toString();
    const baseUrl = `${APIEndpoint}/jobforms/applications`;
    return qs ? `${baseUrl}?${qs}` : baseUrl;
  },
  JOB_APPLICATION_DETAIL: applicationId =>
    `${APIEndpoint}/jobforms/applications/${applicationId}`,
  /** Owner/Admin CRM: create / update / delete a JobApplication. */
  CREATE_JOB_APPLICATION: `${APIEndpoint}/jobforms/applications`,
  UPDATE_JOB_APPLICATION: applicationId =>
    `${APIEndpoint}/jobforms/applications/${applicationId}`,
  DELETE_JOB_APPLICATION: applicationId =>
    `${APIEndpoint}/jobforms/applications/${applicationId}`,
  /** Public: distinct job titles for the apply-page position dropdown. */
  GET_JOB_POSITIONS: `${APIEndpoint}/jobs/positions`,

  ADD_QUESTION: formId => `${APIEndpoint}/jobforms/${formId}/questions`,
  UPDATE_QUESTION: (formId, questionIndex) =>
    `${APIEndpoint}/jobforms/${formId}/questions/${questionIndex}`,
  DELETE_QUESTION: (formId, questionIndex) =>
    `${APIEndpoint}/jobforms/${formId}/questions/${questionIndex}`,
  REORDER_QUESTIONS: formId => `${APIEndpoint}/jobforms/${formId}/questions/reorder`,
  DELETE_JOB_FORM: formId => `${APIEndpoint}/jobforms/${formId}`,
  IMPORT_QUESTIONS: formId => `${APIEndpoint}/jobforms/${formId}/import-questions`,

  // Question Sets APIs
  QUESTION_SETS: `${APIEndpoint}/question-sets`,
  QUESTION_SET_BY_ID: id => `${APIEndpoint}/question-sets/${id}`,
  QUESTION_SETS_BY_CATEGORY: category => `${APIEndpoint}/question-sets/category/${category}`,
  CLONE_QUESTION_SET: id => `${APIEndpoint}/question-sets/${id}/clone`,

  GET_ALL_TEMPLATES: `${APIEndpoint}/templates`,
  CREATE_TEMPLATE: `${APIEndpoint}/templates`,
  GET_TEMPLATE_BY_ID: id => `${APIEndpoint}/templates/${id}`,
  UPDATE_TEMPLATE: id => `${APIEndpoint}/templates/${id}`,
  DELETE_TEMPLATE: id => `${APIEndpoint}/templates/${id}`,

  // Email Template endpoints
  EMAIL_TEMPLATES: `${APIEndpoint}/email-templates`,
  EMAIL_TEMPLATE_BY_ID: id => `${APIEndpoint}/email-templates/${id}`,
  EMAIL_TEMPLATE_PREVIEW: id => `${APIEndpoint}/email-templates/${id}/preview`,
  EMAIL_TEMPLATE_VALIDATE: id => `${APIEndpoint}/email-templates/${id}/validate`,
  // Removed: Template sending is handled by emailController endpoints after processing variables client-side

  JOB_NOTIFICATION_LIST: `${APIEndpoint}/job-notification-list/`,

  MESSAGING_SERVICE: new URL('/messaging-service', APIEndpoint.replace('http', 'ws')).toString(),
  // lb dashboard endpoints
  LB_REGISTER: `${APIEndpoint}/lbdashboard/register`,
  LB_LOGIN: `${APIEndpoint}/lbdashboard/login`,
  LB_ADMIN_USERS_BASE: `${APIEndpoint}/lbdashboard/admin/users`,
  LB_ADMIN_USERS: (page = 1, limit = 10, search = '') => {
    const params = new URLSearchParams();
    if (page) params.append('page', page);
    if (limit) params.append('limit', limit);
    const trimmedSearch = search ? String(search).trim() : '';
    if (trimmedSearch) params.append('search', trimmedSearch);
    const qs = params.toString();
    return qs
      ? `${APIEndpoint}/lbdashboard/admin/users?${qs}`
      : `${APIEndpoint}/lbdashboard/admin/users`;
  },
  LB_ADMIN_USER_BY_ID: userId => `${APIEndpoint}/lbdashboard/admin/users/${userId}`,
  LB_FETCH_WISHLIST: userId => `${APIEndpoint}/lb/wishlist?userId=${userId}`,
  LB_ADD_TO_WISHLIST: `${APIEndpoint}/lb/wishlist/add`,
  LB_REMOVE_FROM_WISHLIST: listingId => `${APIEndpoint}/lb/wishlist/remove/${listingId}`,

  // Phase 2 summary dashboard
  SUPPLIER_PERFORMANCE: (projectId, startDate, endDate) =>
    `${APIEndpoint}/suppliers/performance?projectId=${projectId}&startDate=${startDate}&endDate=${endDate}`,
  SUPPLIER_PROJECTS: `${APIEndpoint}/suppliers/projects`,

  // event endpoint
  EVENTS: `${APIEndpoint}/events`,
  EVENT_BY_ID: eventId => `${APIEndpoint}/events/${eventId}`,
  EVENTS_BY_ID: activityId => `${APIEndpoint}/events/${activityId}`,
  REGISTER_FOR_EVENT: activityId => `${APIEndpoint}/events/${activityId}/register`,
  EVENT_TYPES: `${APIEndpoint}/events/types`,
  EVENT_LOCATIONS: `${APIEndpoint}/events/locations`,
  EVENT_ATTENDANCE_STATS: `${APIEndpoint}/events/attendance/stats`,
  ATTENDANCE: `${APIEndpoint}/attendance`,
  ATTENDANCE_BY_EVENT: eventId => `${APIEndpoint}/attendance/event/${eventId}`,
  ATTENDANCE_SUMMARY: eventId => `${APIEndpoint}/attendance/event/${eventId}/summary`,
  ATTENDANCE_BY_ID: attendanceId => `${APIEndpoint}/attendance/${attendanceId}`,
  ATTENDANCE_SEED: eventId => `${APIEndpoint}/attendance/event/${eventId}/seed`,
  ATTENDANCE_MOCK: eventId => `${APIEndpoint}/attendance/event/${eventId}/mock`,
  ATTENDANCE_CHECK_IN: eventId => `${APIEndpoint}/attendance/event/${eventId}/check-in`,
  ATTENDANCE_CHECK_IN_CODES: eventId => `${APIEndpoint}/attendance/event/${eventId}/check-in-codes`,
  ATTENDANCE_MY_CHECK_IN_CODE: eventId =>
    `${APIEndpoint}/attendance/event/${eventId}/my-check-in-code`,
  EVENT_FAQS: eventId => `${APIEndpoint}/events/${eventId}/faqs`,
  EVENT_FAQ_BY_ID: (eventId, faqId) => `${APIEndpoint}/events/${eventId}/faqs/${faqId}`,
  EVENT_MANAGED_RESOURCES: eventId => `${APIEndpoint}/events/${eventId}/managed-resources`,
  EVENT_MANAGED_RESOURCE_BY_ID: (eventId, resourceId) =>
    `${APIEndpoint}/events/${eventId}/managed-resources/${resourceId}`,
  EVENT_POPULARITY: (startDate, endDate) => {
    const params = [];
    if (startDate) params.push(`startDate=${encodeURIComponent(startDate)}`);
    if (endDate) params.push(`endDate=${encodeURIComponent(endDate)}`);
    const queryString = params.length ? `?${params.join('&')}` : '';
    return `${APIEndpoint}/events/popularity${queryString}`;
  },
  EVENT_ENGAGEMENT: (startDate, endDate, format) => {
    const params = [];
    if (startDate) params.push(`startDate=${encodeURIComponent(startDate)}`);
    if (endDate) params.push(`endDate=${encodeURIComponent(endDate)}`);
    if (format) params.push(`format=${encodeURIComponent(format)}`);
    const queryString = params.length ? `?${params.join('&')}` : '';
    return `${APIEndpoint}/events/engagement${queryString}`;
  },
  EVENT_VALUE: (startDate, endDate) => {
    const params = [];
    if (startDate) params.push(`startDate=${encodeURIComponent(startDate)}`);
    if (endDate) params.push(`endDate=${encodeURIComponent(endDate)}`);
    const queryString = params.length ? `?${params.join('&')}` : '';
    return `${APIEndpoint}/events/value${queryString}`;
  },
  EVENT_FORMAT_COMPARISON: (startDate, endDate) => {
    const params = [];
    if (startDate) params.push(`startDate=${encodeURIComponent(startDate)}`);
    if (endDate) params.push(`endDate=${encodeURIComponent(endDate)}`);
    const queryString = params.length ? `?${params.join('&')}` : '';
    return `${APIEndpoint}/events/format-comparison${queryString}`;
  },
  LB_SEND_MESSAGE: `${APIEndpoint}/lb/messages`,
  LB_READ_MESSAGE: `${APIEndpoint}/lb/messages/conversation`,
  LB_UPDATE_MESSAGE_STATUS: `${APIEndpoint}/lb/messages/statuses`,
  LB_EXISTING_CHATS: `${APIEndpoint}/lb/messages/existing-chats`,
  LB_SEARCH_USERS: `${APIEndpoint}/lb/messages/search-users`,
  LB_GET_USER_PREFERENCES: `${APIEndpoint}/lb/preferences`,
  LB_UPDATE_USER_PREFERENCES: `${APIEndpoint}/lb/preferences`,
  LB_MARK_MESSAGES_AS_READ: `${APIEndpoint}/lb/messages/mark-as-read`,
  LB_BID_OVERVIEW: listingId => `${APIEndpoint}/lb/listOverview/${listingId}`,
  LB_SUBMIT_BID: listingId => `${APIEndpoint}/lb/bidoverview/placeBid/${listingId}`,
  LB_VILLAGES: `${APIEndpoint}/villages`,
  LB_VILLAGE_BY_ID: id => `${APIEndpoint}/villages/${id}`,

  // Injuries endpoints
  INJURIES: `${APIEndpoint}/injuries`,

  NOTIFICATIONS: `${APIEndpoint}/notification`,
  MSG_NOTIFICATION: `${APIEndpoint}/lb/notifications`,

  DROPBOX_DELETE: `${APIEndpoint}/dropbox/delete-folder`,
  DROPBOX_TEAM_FOLDERS: `${APIEndpoint}/dropbox/team-folders`,
  DROPBOX_CHECK_ACCESS: `${APIEndpoint}/dropbox/check-access`,
  GITHUB_REMOVE: `${APIEndpoint}/github/remove`,
  SENTRY_REMOVE: `${APIEndpoint}/sentry/remove`,

  SENTRY_ADD: `${APIEndpoint}/sentry/invite`,
  GITHUB_ADD: `${APIEndpoint}/github/invite`,
  DROPBOX_ADD: `${APIEndpoint}/dropbox/invite`,
  SLACK_ADD: `${APIEndpoint}/slack/invite`,
  DROPBOX_CREATE_ADD: `${APIEndpoint}/dropbox/create-folder-and-invite`,
  ACCESS_MANAGEMENT: `${APIEndpoint}/accessManagement`,

  // CP dashboard endpoints
  CP_NOSHOW: `${APIEndpoint}/communityportal/sendFollowUpEmail`,

  // community portal
  CP_NOSHOW_VIZ_LOCATION: `${APIEndpoint}/communityportal/reports/participation/location`,
  CP_NOSHOW_VIZ_AGEGROUP: `${APIEndpoint}/communityportal/reports/participation/age-group`,
  CP_NOSHOW_VIZ_PROPORTION: `${APIEndpoint}/communityportal/reports/participation/proportions`,
  CP_NOSHOW_VIZ_PERIOD: `${APIEndpoint}/communityportal/reports/participation/data`,
  CP_ATTENDENCE_VIZ_DAY: `${APIEndpoint}/communityportal/reports/participation/by-day`,
  CP_NOSHOW_VIZ_UNIQUE_EVENTTYPES: `${APIEndpoint}/communityportal/reports/participation/unique-eventTypes`,
  CP_ADD_EVENT_FEEDBACK: `${APIEndpoint}/communityportal/activities/eventFeedback`,

  LB_LISTINGS: `${APIEndpoint}/lb/getListings`,
  LB_LISTINGS_BASE: `${APIEndpoint}/lb`,
  LB_WINNING_VS_AVERAGE_BIDS: `${APIEndpoint}/lb/bidDeadlines/winningVsAverage`,
  LB_LISTING_GET_BY_ID: `${APIEndpoint}/lb/listing/getById`,
  LB_LISTING_AVAILABILITY: `${APIEndpoint}/lb/listing/availability`,
  LB_LISTING_BOOK: `${APIEndpoint}/lb/listing/availability/booking`,
  HELP_CATEGORIES: `${APIEndpoint}/help-categories`,
  HELP_REQUEST_CREATE: `${APIEndpoint}/helprequest/create`,
  HELP_REQUEST_ELIGIBILITY: `${APIEndpoint}/helprequest/eligibility`,
  APPLICANT_SOURCES: `${APIEndpoint}/applicant-analytics/applicant-sources`,

  OPT_STATUS_BREAKDOWN: (startDate, endDate, role) => {
    let url = `${APIEndpoint}/analytics/opt-status`;
    const params = [];

    if (startDate) params.push(`startDate=${startDate}`);
    if (endDate) params.push(`endDate=${endDate}`);
    if (role) params.push(`role=${role}`);

    return params.length > 0 ? `${url}?${params.join("&")}` : url;
  },



  // job analytics
  HOURS_PLEDGED: `${APIEndpoint}/analytics/hours-pledged`,
  JOB_HITS_AND_APPLICATIONS: `${APIEndpoint}/analytics/job-hits-and-applications`,

  // Saved Filters endpoints
  SAVED_FILTERS: () => `${APIEndpoint}/savedFilters`,
  SAVED_FILTER_BY_ID: filterId => `${APIEndpoint}/savedFilters/${filterId}`,
  UPDATE_SAVED_FILTERS_TEAM_CODES: () => `${APIEndpoint}/savedFilters/updateTeamCodes`,
  UPDATE_SAVED_FILTERS_INDIVIDUAL_TEAM_CODE: () =>
    `${APIEndpoint}/savedFilters/updateIndividualTeamCode`,

  // Job Analytics endpoint
  JOB_ANALYTICS_QUERY: (startDate, endDate, roles, granularity) => {
    const params = [
      startDate && endDate
        ? `startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`
        : null,

      roles && roles !== 'All' ? `roles=${encodeURIComponent(roles)}` : null,

      granularity ? `granularity=${encodeURIComponent(granularity)}` : null,
    ].filter(Boolean);

    const qs = params.length ? `?${params.join('&')}` : '';

    return `${APIEndpoint}/job-analytics-router${qs}`;
  },

  JOB_ANALYTICS_ROLES: `${APIEndpoint.replace('/api', '')}/job-analytics/roles`,
  JOB_ANALYTICS_EXPERIENCE_BREAKDOWN: `${APIEndpoint}/applicant-analytics/experience-breakdown`,

  // pr dashboard endpoints
  PROMOTION_ELIGIBILITY: `${APIEndpoint}/promotion-eligibility`,
  PROMOTION_PENDING: `${APIEndpoint}/promotion-pending`,
  PROMOTE_MEMBERS: `${APIEndpoint}/promote-members`,
  REVIEWER_GROUPS: `${APIEndpoint}/reviewer-groups`,

  // LinkedIn autoposter endpoints
  LINKEDIN_POST: `${APIEndpoint}/postToLinkedIn`,
  LINKEDIN_SCHEDULED_POSTS: `${APIEndpoint}/scheduledPosts`,
  LINKEDIN_SCHEDULED_POST_BY_ID: postId => `${APIEndpoint}/scheduledPosts/${postId}`,
  MASTODON_POST: `${APIEndpoint}/mastodon/createPin`,
  MASTODON_SCHEDULED_POSTS: `${APIEndpoint}/mastodon/schedule`,
  MASTODON_SCHEDULED_POST_BY_ID: postId => `${APIEndpoint}/mastodon/schedule/${postId}`,
  MASTODON_POST_HISTORY: limit => `${APIEndpoint}/mastodon/history?limit=${limit}`,

  // actual cost endpoints
  ACTUAL_COST_BREAKDOWN: projectId => `${APIEndpoint}/projects/${projectId}/actual-cost-breakdown`,
  MATERIAL_UTILIZATION: () => `${APIEndpoint}/materials/utilization`,
  DISTINCT_PROJECTS: () => `${APIEndpoint}/materials/distinct-projects`,
  DISTINCT_MATERIALS: () => `${APIEndpoint}/materials/distinct-materials`,

  //pull requests analysis
  PR_REVIEWS_INSIGHTS: `${APIEndpoint}/analytics/pr-review-insights`,
  POPULAR_PRS: duration => `${APIEndpoint}/analytics/popular-prs?duration=${duration}`,
  GITHUB_REVIEW_SUMMARY: (duration, sort = 'desc', team) => {
    const params = new URLSearchParams({
      duration,
      sort,
    });
    if (team) {
      params.set('team', team);
    }
    return `${APIEndpoint}/analytics/review-summary?${params.toString()}`;
  },
  PR_GRADING_CONFIG: `${APIEndpoint}/pr-grading-config`,
  PR_GRADING_SYNC_REVIEWERS: `${APIEndpoint}/pr-grading-config/sync-reviewers`,
  WEEKLY_GRADING: `${APIEndpoint}/weekly-grading`,
  WEEKLY_GRADING_SAVE: `${APIEndpoint}/weekly-grading/save`,
  WEEKLY_GRADING_DELETE_REVIEWER: `${APIEndpoint}/weekly-grading/reviewer`,

  PM_EDUCATORS: () => `${APIEndpoint}/pm/educators`,
  PM_EDUCATOR_STUDENTS: (educatorId) => `${APIEndpoint}/pm/educators/${encodeURIComponent(educatorId)}/students`,
  PM_NOTIFICATIONS: () => `${APIEndpoint}/pm/notifications`,

  // Education Portal endpoints
  PROGRESS_EDUCATOR_STUDENT: studentId => `${APIEndpoint}/progress/educator/student-progress/${studentId}`,
  EDUCATION_TASKS_BY_STUDENT: studentId => `${APIEndpoint}/education-tasks/student/${studentId}`,
  EDUCATION_TASK: taskId => `${APIEndpoint}/education-tasks/${taskId}`,
  EDUCATION_TASK_STATUS: taskId => `${APIEndpoint}/education-tasks/${taskId}/status`,
  TASK_COMMENTS_STUDENT: taskId => `${APIEndpoint}/student/tasks/${taskId}/comments`,
  TASK_COMMENTS_EDUCATOR: taskId => `${APIEndpoint}/educator/tasks/${taskId}/comments`,
  TASK_COMMENT_DELETE: (taskId, commentId) => `${APIEndpoint}/student/tasks/${taskId}/comments/${commentId}`,

  STUDENT_PROFILE: `${APIEndpoint}/student/profile`,
  STUDENT_SUBJECT_TASKS: subjectId => `${APIEndpoint}/student/profile/subject/${subjectId}`,
  EDUCATOR_ASSIGN_ATOMS: () => `${APIEndpoint}/educator/assign-atoms`,
  EDUCATOR_STUDENTS: () => `${APIEndpoint}/educator/students`,
  EDUCATOR_ANNOUNCEMENTS: () => `${APIEndpoint}/educator/announcements`,
  EDUCATOR_ANNOUNCEMENT: announcementId =>
    `${APIEndpoint}/educator/announcements/${encodeURIComponent(announcementId)}`,
  STUDENT_ANNOUNCEMENTS: () => `${APIEndpoint}/student/announcements`,
  EDUCATOR_GROUPS: () => `${APIEndpoint}/educator/groups`,
  EDUCATOR_GROUP: groupId => `${APIEndpoint}/educator/groups/${encodeURIComponent(groupId)}`,
  EDUCATOR_GROUP_MEMBERS: groupId =>
    `${APIEndpoint}/educator/groups/${encodeURIComponent(groupId)}/members`,

  LESSON_PLANS: `${APIEndpoint}/education/lesson-plans`,
  LESSON_PLAN_DRAFTS_STUDENT: () => `${APIEndpoint}/student/lesson-plan-drafts`,
  LESSON_PLAN_DRAFTS_EDUCATOR: () => `${APIEndpoint}/educator/lesson-plan-drafts`,
  LESSON_PLAN_DRAFT_UPDATE: (draftId) => `${APIEndpoint}/educator/lesson-plan-drafts/${draftId}`,
  SAVE_INTEREST: `${APIEndpoint}/education/student/saved-interests`,
  GET_SAVED: `${APIEndpoint}/education/student/saved-interests`,
  REMOVE_INTEREST: `${APIEndpoint}/education/student/saved-interests`,
  CHECK_IF_SAVED: `${APIEndpoint}/education/student/saved-interests/check`,
  // Kitchen and Inventory
  KITCHEN_PROCESSING_PROJECTS: `${APIEndpoint}/kitchenandinventory/processing`,

  EDUCATOR_STUDENT_REPORT: studentId => `${APIEndpoint}/educator/report/student/${studentId}`,
  EDUCATOR_REPORT_CLASSES: `${APIEndpoint}/educator/reports/classes`,
  EDUCATOR_CLASS_REPORT: classId => `${APIEndpoint}/educator/reports/class/${classId}`,
  EDUCATOR_INSIGHTS: () => `${APIEndpoint}/educator/insights`,
  EDUCATOR_REPORT_EXPORT: (type, format, params = {}) => {
    const { studentId, classId, startDate, endDate } = params;
    let url = `${APIEndpoint}/educator/reportdownload/export?type=${type}&format=${format}`;
    if (studentId) url += `&studentId=${studentId}`;
    if (classId) url += `&classId=${classId}`;
    if (startDate) url += `&startDate=${encodeURIComponent(startDate)}`;
    if (endDate) url += `&endDate=${encodeURIComponent(endDate)}`;
    return url;
  },

  HGN_FORM_RESPONSES: () => `${APIEndpoint}/hgnform`,
  HGN_SKILLS_SUMMARY: `${APIEndpoint}/hgnform/skills-summary`,
  HGN_SKILLS_SUMMARY_UPDATE: userId => `${APIEndpoint}/hgnform/skills-summary/${userId}`,
  KI_CALENDAR_EVENTS: (month, year) => `${APIEndpoint}/kitchenandinventory/calendar?month=${month}&year=${year}`,
  KI_INVENTORY_ITEMS: `${APIEndpoint}/kitchenandinventory/inventory/items`,
  KI_INVENTORY_ITEM: itemId => `${APIEndpoint}/kitchenandinventory/inventory/items/${itemId}`,
  KI_INVENTORY_STORED_QUANTITY: `${APIEndpoint}/kitchenandinventory/inventory/items/storedQuantity`,
  KI_INVENTORY_STATS: `${APIEndpoint}/kitchenandinventory/inventory/items/stats`,
  KI_INVENTORY_PRESERVED: `${APIEndpoint}/kitchenandinventory/inventory/items/ingredients/preserved`,

  // Help Request & Feedback Modal endpoints
  HGN_FORM_RANKED: `${APIEndpoint}/hgnform/ranked`,
  HGN_COMMUNITY_MEMBERS: `${APIEndpoint}/hgnHelp/community`,
  HELP_REQUEST_CHECK_MODAL: userId => `${APIEndpoint}/helprequest/check-modal/${userId}`,
  FEEDBACK_CLOSE_PERMANENTLY: `${APIEndpoint}/feedback/close-permanently`,
  FEEDBACK_SUBMIT: `${APIEndpoint}/feedback/submit`,
  // application time analytics
  APPLICATION_TIME_DATA: (startDate, roles) => {
    let url = `${APIEndpoint}/analytics/application-time?`;
    if (startDate) url += `startDate=${encodeURIComponent(startDate)}&`;
    if (roles && roles.length > 0) url += `roles=${encodeURIComponent(roles.join(','))}`;
    return url.slice(0);
  },
  APPLICATION_TIME_DATA_ROLES: `${APIEndpoint}/analytics/application-time/roles`,
  YOUTUBE_AUTOPOSTER_AUTH_URL: `${APIEndpoint}/youtube/auth-url`,
  YOUTUBE_AUTOPOSTER_STATUS_URL: `${APIEndpoint}/youtube/status`,
  YOUTUBE_AUTOPOSTER_DISCONNECT_URL: `${APIEndpoint}/youtube/disconnect`,
  YOUTUBE_AUTOPOSTER_CATEGORIES_URL: (regionCode = 'US') =>
    `${APIEndpoint}/youtube/categories?regionCode=${encodeURIComponent(regionCode)}`,
  YOUTUBE_AUTOPOSTER_UPLOAD_URL: `${APIEndpoint}/youtube/upload`,
};

export const ApiEndpoint = APIEndpoint;
