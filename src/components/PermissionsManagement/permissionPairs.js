import RoutePermissions from '../../utils/routePermissions';
import { listPermissionChanges } from './permissionChanges';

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

/**
 * The permissions that need this one: { key, any, partial }. any means "one of several",
 * partial means only part of that permission needs this one.
 */
export function getNeededBy(key) {
  return Object.entries(PERMISSION_NEEDS)
    .filter(([, needs]) => (needs.all || needs.any).includes(key))
    .map(([neededByKey, needs]) => ({
      key: neededByKey,
      any: Boolean(needs.any),
      partial: Boolean(needs.partial),
    }));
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

/**
 * Like findMissingNeeds, but only for this change: a permission added without what it
 * needs, or a needed permission removed while one that needs it stays. Older gaps are left.
 */
export function findMissingNeedsForChange(saved, draft) {
  const { added, removed } = listPermissionChanges(saved, draft);
  return findMissingNeeds(draft).filter(
    ({ key, missing }) => added.includes(key) || missing.some(needed => removed.includes(needed)),
  );
}

/** One sentence per missing need, e.g. "Delete Users also needs See All Users." */
export function describeMissingNeeds(missing, labelOf = key => key) {
  return missing.map(({ key, missing: needed, any }) =>
    any
      ? `${labelOf(key)} also needs one of: ${needed.map(labelOf).join('; ')}.`
      : `${labelOf(key)} also needs ${needed.map(labelOf).join(' and ')}.`,
  );
}

/** Hover-note lines for one permission: what it needs and what needs it. */
export function describeNeeds(key, labelOf = name => name) {
  const lines = [];
  const needs = getNeeds(key);
  if (needs) {
    const names = needs.any
      ? needs.any.map(labelOf).join('; ')
      : needs.all.map(labelOf).join(' and ');
    const part = needs.partial ? ' (for part of it)' : '';
    lines.push(`${needs.any ? 'Needs one of' : 'Needs'}: ${names}${part}`);
  }
  const neededBy = getNeededBy(key).map(({ key: byKey, any, partial }) => {
    const option = any ? ' (one of several options)' : '';
    const part = partial ? ' (for part of it)' : '';
    return `${labelOf(byKey)}${option}${part}`;
  });
  if (neededBy.length) lines.push(`Needed by: ${neededBy.join('; ')}`);
  return lines;
}
