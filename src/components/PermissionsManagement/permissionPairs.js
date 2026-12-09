import RoutePermissions from '../../utils/routePermissions';

/**
 * Permissions that need another permission to work, from the "Also needs" notes in
 * Permissions.json.
 *
 * all: needs every listed permission. any: needs at least one of them.
 * partial: only part of the permission needs it, so saves are not checked for it.
 */
export const PERMISSION_NEEDS = Object.freeze({
  // Reports
  totalValidWeeklySummaries: { all: ['getWeeklySummaries'] },
  highlightEligibleBios: { all: ['getWeeklySummaries'] },
  editTeamCode: { all: ['getWeeklySummaries'], partial: true },
  manageSummariesFilters: { all: ['getWeeklySummaries'] },
  getJobReports: { any: ['getReports', 'getWeeklySummaries'] },

  // User Management
  deleteUserProfile: { all: ['getUserProfiles'] },
  changeUserStatus: { all: ['setFinalDay'] },
  interactWithPauseUserButton: { all: ['putUserProfile'], partial: true },
  addInfringements: { all: ['putUserProfile'] },
  editInfringements: { all: ['putUserProfile'] },
  deleteInfringements: { all: ['putUserProfile'] },
  putUserProfileImportantInfo: { all: ['putUserProfile'], partial: true },
  updateSummaryRequirements: { all: ['putUserProfile'] },
  updatePassword: { all: ['getUserProfiles'], partial: true },
  setFinalDay: { all: ['changeUserStatus'] },

  // Tracking Management
  issueBlueSquare: { all: ['issueTrackingWarnings', 'addInfringements'] },
  deleteWarning: { all: ['issueTrackingWarnings'] },

  // Badge Management
  seeBadges: { all: ['getWeeklySummaries'], partial: true },
  modifyBadgeAmount: { all: ['assignBadges'] },
  assignBadges: { all: ['getUserProfiles'], partial: true },

  // Project Management
  deleteProject: { all: ['putProject'], partial: true },
  assignProjectToUsers: { all: ['getUserProfiles', 'getProjectMembers'] },

  // Tasks: Import Tasks needs a permission that opens the WBS page
  importTask: { any: [...RoutePermissions.workBreakdownStructure] },
  resolveTask: { all: ['updateTask'] },

  // Teams
  assignTeamToUsers: { any: ['getUserProfiles', 'putUserProfile'] },

  // Timelog
  deleteTimeEntry: { all: ['putUserProfileImportantInfo'], partial: true },
  deleteTimeEntryOwn: { all: ['deleteTimeEntry'], partial: true },
  postTimeEntry: { all: ['putUserProfileImportantInfo', 'editTimeEntryDescription'] },
  deleteTimeEntryOthers: { all: ['deleteTimeEntry'] },

  // Meetings
  scheduleMeetings: { all: ['getUserProfiles'] },

  // Permissions Management
  postRole: { all: ['putRole'] },
  deleteRole: { all: ['putRole'] },
  putUserProfilePermissions: { all: ['getUserProfiles'] },

  // Quick Setup Functions
  addNewTitle: { all: ['getWeeklySummaries'], partial: true },
  assignTitle: { all: ['putUserProfileImportantInfo', 'editTeamCode'] },
  editTitle: { all: ['getWeeklySummaries'] },

  // Misc
  accessHgnSkillsDashboard: { all: ['getUserProfiles'] },
  updateUserSkillsProfileFollowUp: { all: ['accessHgnSkillsDashboard'] },
  manage_user_state_indicator: { all: ['getWeeklySummaries'] },

  // Job Form Management
  createFormQuestions: { all: ['manageJobForms'] },
  editFormQuestions: { all: ['manageJobForms'] },
  deleteFormQuestions: { all: ['manageJobForms'] },
});

/** What a permission needs, or null if it needs nothing else. */
export function getNeeds(key) {
  return PERMISSION_NEEDS[key] || null;
}

/** The permissions that need this one: { key, any } where any means "one of several". */
export function getNeededBy(key) {
  return Object.entries(PERMISSION_NEEDS)
    .filter(([, needs]) => (needs.all || needs.any).includes(key))
    .map(([neededByKey, needs]) => ({ key: neededByKey, any: Boolean(needs.any) }));
}

/**
 * Finds permissions in the list that are missing what they need.
 * Partial entries are skipped. Returns [{ key, missing, any }].
 */
export function findMissingNeeds(keys) {
  const has = new Set(keys || []);
  return Object.entries(PERMISSION_NEEDS)
    .filter(([key, needs]) => has.has(key) && !needs.partial)
    .map(([key, needs]) => {
      if (needs.any) {
        return needs.any.some(needed => has.has(needed))
          ? null
          : { key, missing: needs.any, any: true };
      }
      const missing = needs.all.filter(needed => !has.has(needed));
      return missing.length ? { key, missing, any: false } : null;
    })
    .filter(Boolean);
}
