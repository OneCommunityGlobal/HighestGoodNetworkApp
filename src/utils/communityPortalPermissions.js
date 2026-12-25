/**
 * Community Portal (Phase 3) role checks used to shape the UI. These only decide what controls
 * to show; the backend enforces the same rules and returns 403 for anything else.
 */

// Mirrors HGNRest src/constants/communityPortalRoles.js (ATTENDANCE_CORRECTION_ROLES).
export const ATTENDANCE_CORRECTION_ROLES = Object.freeze(['Owner', 'Administrator']);

export const canCorrectAttendance = role => ATTENDANCE_CORRECTION_ROLES.includes(role);
