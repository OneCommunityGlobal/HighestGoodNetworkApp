import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';
import { useLocation, useParams } from 'react-router-dom';
import styles from './JobApplicationForm.module.css';
import OneCommunityImage from '../../../assets/images/logo2.png';
import axios from 'axios';
import { ENDPOINTS } from '../../../utils/URL';
import { useSelector } from 'react-redux';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { validatePhone } from '../../../utils/phoneValidation';
import moment from 'moment-timezone';
import TurnstileWidget from './TurnstileWidget';
import { getTurnstileSiteKey } from './turnstile';
import {
  getUploadSizeError,
  isJobApplicationFileUploadQuestion,
  validateWebsiteSocial,
} from './jobApplicationQuestionUtils';
import JobApplicationDynamicQuestion from './JobApplicationDynamicQuestion';
import JobApplicationProfileFields from './JobApplicationProfileFields';
import {
  getApplicantVisibleQuestions,
  getQuestionLabelText,
  normalizeFixedFields,
} from '../jobFormQuestionUtils';
import { checkEmail } from '../../../utils/emailValidation';
import {
  ensurePositionOption,
  findFormByPositionSlug,
  findPositionBySlug,
  publicApplyRequestConfig,
  titleHintFromSlug,
} from './jobApplicationPublicApi';

export { validateWebsiteSocial };
export { formatTimeZoneLabel, getTimeZoneOptions } from './jobApplicationQuestionUtils';

function normalizeTitleKey(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Heuristic: job board title vs saved form title (spacing, punctuation, singular/plural). */
function titlesLikelyMatch(jobTitle, formTitle) {
  const a = normalizeTitleKey(jobTitle);
  const b = normalizeTitleKey(formTitle);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.includes(b) || b.includes(a)) return true;
  const stripTrailingS = x =>
    x.length > 3 && x.endsWith('s') && !x.endsWith('ss') ? x.slice(0, -1) : x;
  const sa = stripTrailingS(a);
  const sb = stripTrailingS(b);
  if (sa === sb) return true;
  if (sa.includes(sb) || sb.includes(sa)) return true;
  return false;
}

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'our',
  'your',
  'are',
  'you',
  'role',
  'a',
  'an',
  'to',
  'of',
  'in',
]);

function tokenizeTitle(s) {
  return normalizeTitleKey(s)
    .split(/\s+/)
    .filter(w => w.length > 1 && !STOPWORDS.has(w));
}

/** Match when most significant words from the job board appear in the saved form title. */
function findFormByTokenOverlap(formsArr, jobTitle) {
  const tokens = tokenizeTitle(jobTitle);
  if (!tokens.length || !formsArr?.length) return null;
  const need =
    tokens.length >= 4
      ? Math.max(2, Math.ceil(tokens.length * 0.5))
      : Math.max(1, Math.ceil(tokens.length * 0.45));

  let best = null;
  let bestOverlap = -1;
  for (const f of formsArr) {
    const nk = normalizeTitleKey(f.title || '');
    let overlap = 0;
    for (const t of tokens) {
      if (nk.includes(t)) overlap++;
    }
    if (overlap > bestOverlap) {
      bestOverlap = overlap;
      best = f;
    }
  }
  return bestOverlap >= need ? best : null;
}

/**
 * When both job and a form mention the same role family (e.g. "developer") and only one form fits,
 * use it so ?jobTitle= from the board still resolves without noisy toasts.
 */
function findFormByDeveloperFamily(formsArr, jobTitle) {
  const j = normalizeTitleKey(jobTitle);
  if (!j.includes('developer') && !j.includes('engineer')) return null;
  const candidates = formsArr.filter(f => {
    const t = normalizeTitleKey(f.title || '');
    return (
      (j.includes('developer') && t.includes('developer')) ||
      (j.includes('engineer') && t.includes('engineer'))
    );
  });
  if (candidates.length !== 1) return null;
  return candidates[0];
}

/**
 * Map roles like "Office Coordinator" and "Environmental Planner" to a Management/Administrative form
 * when an exact match is not found. Does not treat bare "admin" as enough to include a form title
 * (that incorrectly pulled in "ADMIN OF PR REVIEW TEAM AND FRONTEND TESTER").
 */
export function findFormByManagementFamily(formsArr, jobTitle) {
  const j = normalizeTitleKey(jobTitle);
  if (
    !/\bcoordinator\b/.test(j) &&
    !/\bplanner\b/.test(j) &&
    !/\bmanager\b/.test(j) &&
    !/\bmanagement\b/.test(j) &&
    !/\badministrative\b/.test(j) &&
    !/\badmin\b/.test(j)
  ) {
    return null;
  }

  const softwareLikeTitle = t =>
    /\bfrontend\b/.test(t) ||
    /\btester\b/.test(t) ||
    /\breact\b/.test(t) ||
    /\bjavascript\b/.test(t) ||
    /\bpr review\b/.test(t) ||
    /\breview team\b/.test(t);

  const candidates = formsArr.filter(f => {
    const t = normalizeTitleKey(f.title || '');
    if (!t || softwareLikeTitle(t)) return false;
    // Prefer real admin/management forms — bare "admin" alone matches PR-review software titles.
    return /\bmanagement\b/.test(t) || /\bmanager\b/.test(t) || /\badministrative\b/.test(t);
  });

  if (!candidates.length) return null;
  if (candidates.length === 1) return candidates[0];

  const score = form => {
    const t = normalizeTitleKey(form.title || '');
    if (t.includes('administrative assistant')) return 400;
    if (/\badministrative\b/.test(t)) return 300;
    if (t === 'management' || t === 'job application management') return 200;
    if (/\bmanagement\b/.test(t)) return 150;
    if (/\bmanager\b/.test(t)) return 100;
    return 0;
  };

  return [...candidates].sort((a, b) => {
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return String(a.title || '').localeCompare(String(b.title || ''));
  })[0];
}

/**
 * Match a job listing title to a saved applicant-facing form (titles may differ slightly).
 * Retired / internal forms are never matched. A fuzzy step that matches more than one form is
 * treated as no match, so an ambiguous title (e.g. "T.A.S.T") falls back with a warning
 * instead of a silent guess.
 */
export function findFormForJobTitle(formsArr, jobTitle, { includeManagementFamily = true } = {}) {
  if (!jobTitle || !formsArr?.length) return null;
  const candidates = formsArr.filter(isApplicantFacingForm);
  if (!candidates.length) return null;
  const t = String(jobTitle)
    .trim()
    .toLowerCase();
  const exact = candidates.find(f => (f.title || '').trim().toLowerCase() === t);
  if (exact) return exact;
  const key = normalizeTitleKey(jobTitle);
  const normalized = key && candidates.find(f => normalizeTitleKey(f.title) === key);
  if (normalized) return normalized;
  const bySubstring = candidates.filter(f => {
    const ft = (f.title || '').trim().toLowerCase();
    return ft && (t.includes(ft) || ft.includes(t));
  });
  if (bySubstring.length) return bySubstring.length === 1 ? bySubstring[0] : null;
  const byLikely = candidates.filter(f => titlesLikelyMatch(jobTitle, f.title));
  if (byLikely.length) return byLikely.length === 1 ? byLikely[0] : null;
  const family =
    findFormByTokenOverlap(candidates, jobTitle) ||
    findFormByDeveloperFamily(candidates, jobTitle) ||
    null;
  if (family) return family;
  if (!includeManagementFamily) return null;
  return findFormByManagementFamily(candidates, jobTitle);
}

/** True when the only way this job title maps to the form is the management-family heuristic. */
export function isManagementFamilySoftMatch(formsArr, jobTitle, matchedForm) {
  if (!matchedForm || !jobTitle) return false;
  const without = findFormForJobTitle(formsArr, jobTitle, { includeManagementFamily: false });
  if (without) return false;
  const management = findFormByManagementFamily(
    (formsArr || []).filter(isApplicantFacingForm),
    jobTitle,
  );
  if (!management) return false;
  return String(management._id || management.id) === String(matchedForm._id || matchedForm.id);
}

/** Role clicked on the job board: React Router state or ?jobTitle= (a bare slug is resolved later). */
function getJobTitleFromNavigation(location) {
  const fromState = location.state?.jobTitle;
  if (fromState != null && String(fromState).trim()) return String(fromState).trim();
  const q = new URLSearchParams(location.search || '');
  const fromQuery = q.get('jobTitle') || q.get('role');
  if (fromQuery != null && String(fromQuery).trim()) return String(fromQuery).trim();
  return '';
}

function getFormIdFromNavigation(location) {
  const fromState = location.state?.formId;
  if (fromState != null && String(fromState).trim()) return String(fromState).trim();
  const q = new URLSearchParams(location.search || '');
  const fromQuery = q.get('formId');
  if (fromQuery != null && String(fromQuery).trim()) return String(fromQuery).trim();
  return '';
}

/** Skip retired / internal ATS templates when picking applicant forms. */
export function isApplicantFacingForm(form) {
  const title = String(form?.title || '')
    .trim()
    .toUpperCase();
  if (!title) return false;
  if (title.startsWith('[RETIRED]')) return false;
  if (title.includes('APPLIED THROUGH SITE')) return false;
  if (title.includes('TEST CREATE FORM')) return false;
  return true;
}

/** Default questionnaire when a job listing has no dedicated form. */
export function findDefaultSoftwareForm(formsArr) {
  if (!formsArr?.length) return null;
  const activeForms = formsArr.filter(isApplicantFacingForm);
  const preferredTitles = ['SEEKING SOFTWARE POSITION', 'Software Developer', 'Software Engineer'];
  for (const title of preferredTitles) {
    const exact = activeForms.find(
      f =>
        String(f.title || '')
          .trim()
          .toLowerCase() === title.toLowerCase(),
    );
    if (exact) return exact;
  }
  return (
    findFormForJobTitle(activeForms, 'SEEKING SOFTWARE POSITION') ||
    findFormForJobTitle(activeForms, 'Software Developer') ||
    findFormForJobTitle(activeForms, 'Software Engineer') ||
    activeForms.find(f => f.questions?.length) ||
    activeForms[0] ||
    null
  );
}

/** Slug lookup restricted to applicant-facing forms. */
export function findApplicantFormBySlug(formsArr, positionSlug) {
  return findFormByPositionSlug((formsArr || []).filter(isApplicantFacingForm), positionSlug);
}

export function pickInitialForm(formsArr, navState, positionSlug) {
  if (!formsArr?.length) return null;

  if (navState?.formId) {
    const byId = formsArr.find(f => String(f._id || f.id) === String(navState.formId));
    if (byId) return byId;
  }

  if (positionSlug) {
    const bySlug = findApplicantFormBySlug(formsArr, positionSlug);
    if (bySlug) return bySlug;
  }

  if (navState?.jobTitle) {
    const matched = findFormForJobTitle(formsArr, navState.jobTitle);
    if (matched) return matched;
    // No dedicated form for this job listing — use the default software questionnaire.
    return findDefaultSoftwareForm(formsArr);
  }

  if (positionSlug) {
    return findDefaultSoftwareForm(formsArr);
  }

  return null;
}

function parseFormsResponse(res) {
  return Array.isArray(res.data.forms) ? res.data.forms : [];
}

function resolveNavigationJobTitle(jobDataFromRedirect, location) {
  return (
    (jobDataFromRedirect?.jobTitle && String(jobDataFromRedirect.jobTitle).trim()) ||
    getJobTitleFromNavigation(location)
  );
}

function warnDefaultFormFallback(title, form) {
  toast.warn(
    `No form is linked to "${title}". Showing the default software engineer application ("${form.title}") — pick another role from the dropdown if this is not the right questionnaire.`,
    { autoClose: false, closeOnClick: false, toastId: 'job-title-mismatch-warning' },
  );
}

function warnManagementFamilyMatch(title, form) {
  toast.warn(
    `No exact form for "${title}". Showing "${form.title}" — pick another role from the dropdown if this is not the right questionnaire.`,
    { autoClose: false, closeOnClick: false, toastId: 'job-title-management-family-warning' },
  );
}

function notifyInitialFormSelection(
  navTitle,
  formMatch,
  chosen,
  managementFamilySoftMatch = false,
) {
  if (!navTitle) return;
  if (managementFamilySoftMatch && formMatch) {
    warnManagementFamilyMatch(navTitle, formMatch);
    return;
  }
  if (formMatch) return;
  if (chosen) {
    warnDefaultFormFallback(navTitle, chosen);
    return;
  }
  toast.warn('No application form is available. Please contact support or try again later.', {
    toastId: 'job-title-mismatch-no-form',
  });
}

/** Case-insensitive match against position dropdown options. */
function matchPositionOption(options, title) {
  const t = String(title || '').trim();
  if (!t || !options?.length) return '';
  const found = options.find(
    o =>
      String(o)
        .trim()
        .toLowerCase() === t.toLowerCase(),
  );
  return found || '';
}

/**
 * Nearest dropdown position for a typed query (e.g. "CAD" → "CAD Designer").
 * Prefers exact, then prefix, then substring; ties break to the shortest title.
 */
function findNearestPositionOption(options, query) {
  const q = String(query || '')
    .trim()
    .toLowerCase();
  if (!q || !options?.length) return '';

  const exact = matchPositionOption(options, query);
  if (exact) return exact;

  const ranked = options
    .map(option => {
      const title = String(option || '').trim();
      const lower = title.toLowerCase();
      if (!lower) return null;
      let score = 0;
      if (lower.startsWith(q)) score = 3;
      else if (lower.split(/[^a-z0-9]+/).some(part => part.startsWith(q))) score = 2;
      else if (lower.includes(q)) score = 1;
      else return null;
      return { title, score, length: title.length };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.length - b.length);

  return ranked[0]?.title || '';
}

function getInitialFormState(chosen, navTitle) {
  const displayTitle = (navTitle && String(navTitle).trim()) || chosen?.title || '';
  if (!chosen) {
    // Still surface the navigated/typed job in the dropdown even when no form matched yet.
    return {
      selectedJob: displayTitle,
      filteredForm: null,
      answers: [],
      bannerJobTitle: displayTitle,
      jobTitleInput: displayTitle || null,
    };
  }
  // Prefer the job the applicant clicked so the position dropdown matches the deep link.
  return {
    selectedJob: displayTitle,
    filteredForm: chosen,
    answers: initialAnswersForQuestions(getVisibleQuestionsForForm(chosen)),
    bannerJobTitle: displayTitle,
    jobTitleInput: navTitle || null,
  };
}

async function loadActivePositions() {
  try {
    const positionsRes = await axios.get(ENDPOINTS.GET_JOB_POSITIONS, publicApplyRequestConfig());
    return Array.isArray(positionsRes.data?.positions)
      ? positionsRes.data.positions.filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

async function loadJobForms(formId) {
  if (formId && isMongoObjectId(formId)) {
    try {
      const single = await axios.get(ENDPOINTS.GET_JOB_FORM(formId), publicApplyRequestConfig());
      const form = single.data?.form || single.data;
      if (form) return [form];
    } catch {
      /* Fall through to /all */
    }
  }
  const res = await axios.get(ENDPOINTS.GET_ALL_JOB_FORMS, publicApplyRequestConfig());
  return parseFormsResponse(res);
}

export function buildInitialSelection({
  formsArr,
  positions,
  navTitle: explicitTitle,
  positionSlug,
  routerLocation,
  formId,
}) {
  const baseOptions = positions.length
    ? positions
    : formsArr
        .filter(isApplicantFacingForm)
        .map(f => f.title)
        .filter(Boolean);
  const slugMatch = positionSlug ? findApplicantFormBySlug(formsArr, positionSlug) : null;
  // A bare /apply/<slug> link carries no title — map the slug back to the real position title.
  const navTitle =
    explicitTitle ||
    (positionSlug
      ? findPositionBySlug(baseOptions, positionSlug) ||
        slugMatch?.title ||
        titleHintFromSlug(positionSlug)
      : '');
  const navState = {
    ...routerLocation.state,
    jobTitle: navTitle || routerLocation.state?.jobTitle,
    formId: formId || routerLocation.state?.formId,
  };
  const formMatch = slugMatch || (navTitle ? findFormForJobTitle(formsArr, navTitle) : null);
  const chosen = pickInitialForm(formsArr, navState, positionSlug);
  const managementFamilySoftMatch =
    !slugMatch &&
    Boolean(navTitle) &&
    Boolean(formMatch) &&
    isManagementFamilySoftMatch(formsArr, navTitle, formMatch);
  notifyInitialFormSelection(navTitle, formMatch, chosen, managementFamilySoftMatch);

  // Show a real position or form title, never the raw query / slug: near-miss titles select the
  // matched position. If the listing has no linked form (fallback to default software), select
  // that form's title so the dropdown/page heading match the questionnaire on screen.
  const usedDefaultFormFallback = Boolean(navTitle) && !formMatch && Boolean(chosen);
  const matchedTitle = formMatch ? formMatch.title : chosen?.title;
  const bannerTitle = usedDefaultFormFallback
    ? matchPositionOption(baseOptions, matchedTitle) || matchedTitle || ''
    : matchPositionOption(baseOptions, navTitle) ||
      matchPositionOption(baseOptions, matchedTitle) ||
      matchedTitle ||
      '';
  const options = ensurePositionOption(baseOptions, bannerTitle);
  const initial = getInitialFormState(chosen, bannerTitle);
  const selected =
    matchPositionOption(options, initial.selectedJob || bannerTitle) ||
    initial.selectedJob ||
    bannerTitle ||
    '';

  return { options, initial, selected, bannerTitle };
}

function getQuestionType(q) {
  return String(q.questionType || q.type || '').toLowerCase();
}

function formatFileSize(bytes) {
  if (bytes == null || bytes === 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getQuestionLabel(q, idx) {
  const cleaned = getQuestionLabelText(q);
  if (!cleaned) return `Question ${idx + 1}`;
  return cleaned;
}

/**
 * Custom questions typed/labelled as phone get the shared phone validation
 * (#5952) on blur and submit, same as the profile phone field.
 */
function isPhoneQuestion(q) {
  return (
    ['phone', 'tel'].includes(q ? getQuestionType(q) : '') ||
    normalizeTitleKey(getQuestionLabelText(q)) === 'best phone number to reach you at'
  );
}

function isQuestionRequired(q) {
  if (!q || typeof q !== 'object') return false;
  return (
    q.isRequired === true ||
    q.required === true ||
    q.mandatory === true ||
    String(q.isRequired).toLowerCase() === 'true' ||
    String(q.required).toLowerCase() === 'true'
  );
}

function getVisibleQuestionsForForm(form) {
  if (!form?.questions) return [];
  return getApplicantVisibleQuestions(form.questions);
}

function initialAnswersForQuestions(questions) {
  return (questions ?? []).map(() => '');
}

function normalizeCheckboxAnswerArray(prev) {
  if (Array.isArray(prev)) return [...prev];
  if (prev !== '' && prev != null) return [String(prev)];
  return [];
}

function answerValueToPrefillString(value) {
  if (Array.isArray(value)) return value.filter(Boolean).join(', ');
  if (value == null || value === '') return '';
  return String(value);
}

function parseNumericInput(value) {
  return value ? Number.parseFloat(value) : 0;
}

function isAnswerEmpty(answer, q) {
  const t = getQuestionType(q);
  if (t === 'checkbox') {
    if (Array.isArray(answer)) return answer.length === 0;
    return !String(answer ?? '').trim();
  }
  return !String(answer ?? '').trim();
}

function missingRequiredQuestionLabel(q, idx, answers, questionFiles) {
  if (!isQuestionRequired(q)) return null;
  if (isJobApplicationFileUploadQuestion(q)) {
    return questionFiles[idx] ? null : getQuestionLabel(q, idx);
  }
  return isAnswerEmpty(answers[idx], q) ? getQuestionLabel(q, idx) : null;
}

function isHoursPerWeekQuestion(label) {
  const text = String(label || '').toLowerCase();

  // Schedule / availability prompts mention hours but expect text answers.
  if (/\b(availability|available)\b/.test(text)) return false;
  if (/\bweekly\s+deadline\b/.test(text)) return false;

  return (
    /hours?\s*(per|a|\/)\s*week\b/.test(text) ||
    /\bhow\s+many\s+hours\b/.test(text) ||
    /\bvolunteer\s+hours?\b/.test(text) ||
    (/\bcommit\b/.test(text) && /\bhours?\b/.test(text))
  );
}

function isIndividualOrgQuestionLabel(label) {
  const labelLower = String(label || '').toLowerCase();
  return labelLower.includes('individual') && labelLower.includes('organization');
}

function validateHoursPerWeekAnswer(label, answer) {
  const trimmed = String(answer ?? '').trim();
  if (!trimmed) return null;
  if (!/^\d+$/.test(trimmed)) return `${label} (must be a number)`;
  const num = Number(trimmed);
  if (num <= 0 || num > 168) return `${label} (must be between 1 and 168)`;
  return null;
}

/** Live error for the hours-per-week answer: digits only, and a week has only 168 hours. */
export function getHoursPerWeekFieldError(value) {
  const str = Array.isArray(value) ? '' : String(value ?? '').trim();
  if (!str) return '';
  if (!/^\d+$/.test(str)) return 'Only numbers are allowed';
  const hours = Number(str);
  if (hours < 1 || hours > 168) {
    return 'Please enter between 1 and 168 hours per week (a week has 168 hours).';
  }
  return '';
}

/** Free-text answer. The hours-per-week question gets a single-line number field instead. */
function TextAnswerField({
  label,
  placeholder,
  answer,
  error,
  required,
  headingId,
  onAnswerChange,
}) {
  const value = Array.isArray(answer) ? '' : answer || '';
  const className = `${styles.inputField} ${error ? styles.inputFieldError : ''}`;
  const handleChange = e => onAnswerChange(e.target.value);

  return (
    <>
      {isHoursPerWeekQuestion(label) ? (
        <input
          type="text"
          inputMode="numeric"
          maxLength={3}
          placeholder="e.g., 10"
          value={value}
          onChange={handleChange}
          required={required}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-labelledby={headingId}
          className={className}
        />
      ) : (
        <textarea
          placeholder={placeholder || 'Type your response here'}
          value={value}
          onChange={handleChange}
          rows={5}
          required={required}
          aria-required={required}
          aria-invalid={Boolean(error)}
          aria-labelledby={headingId}
          className={className}
        />
      )}
      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
    </>
  );
}

TextAnswerField.propTypes = {
  label: PropTypes.string.isRequired,
  placeholder: PropTypes.string,
  answer: PropTypes.oneOfType([PropTypes.string, PropTypes.array]),
  error: PropTypes.string,
  required: PropTypes.bool,
  headingId: PropTypes.string.isRequired,
  onAnswerChange: PropTypes.func.isRequired,
};

function validateName(name, label = 'Name') {
  const trimmed = String(name || '').trim();

  if (!trimmed) return `${label} is required.`;
  if (trimmed.length < 2) return `${label} must be at least 2 characters.`;
  if (trimmed.length > 100) return `${label} must not exceed 100 characters.`;

  if (!/^[\p{L}\s'-]+$/u.test(trimmed)) {
    return `${label} may contain only letters, spaces, hyphens, and apostrophes.`;
  }

  return '';
}

function validateEmail(email) {
  return checkEmail(email).error;
}

function validateLocation(location) {
  const trimmed = String(location || '').trim();

  if (!trimmed) return 'Location is required.';

  if (trimmed.length > 100 || !/^[\p{L}\s,.'-]{3,100}$/u.test(trimmed)) {
    return 'Please enter a valid location (e.g., Charlotte, NC).';
  }

  return '';
}

function validateTimeZone(timeZone) {
  const trimmed = String(timeZone || '').trim();

  if (!trimmed) return 'Time zone is required.';

  if (!moment.tz.zone(trimmed)) {
    return 'Please select a valid time zone.';
  }

  return '';
}

function assignFieldError(errors, key, message) {
  if (message) errors[key] = message;
}

function getProfileValidationErrors({
  firstName,
  lastName,
  applicantEmail,
  phone,
  location,
  timeZone,
  websiteSocial,
  fixedFields,
}) {
  const flags = normalizeFixedFields(fixedFields);
  const errors = {};

  if (flags.includePersonalInfo) {
    assignFieldError(errors, 'firstName', validateName(firstName, 'First name'));
    assignFieldError(errors, 'lastName', validateName(lastName, 'Last name'));
    assignFieldError(errors, 'applicantEmail', validateEmail(applicantEmail));
  }

  if (flags.includeBasicInfo) {
    assignFieldError(errors, 'phone', validatePhone(phone, { required: true }));
    assignFieldError(errors, 'location', validateLocation(location));
    assignFieldError(errors, 'timeZone', validateTimeZone(timeZone));
    assignFieldError(errors, 'websiteSocial', validateWebsiteSocial(websiteSocial));
  }

  return errors;
}

function getTodayDateString() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

export function isStartDateQuestion(label) {
  const lower = String(label || '').toLowerCase();
  return lower.includes('start') && lower.includes('date');
}

/** A desired start date can't be before today (dates are YYYY-MM-DD, so they compare as strings). */
export function validateStartDateAnswer(value) {
  const date = String(value || '').trim();
  if (!date) return '';
  if (date < getTodayDateString()) return 'Desired start date cannot be in the past.';
  return '';
}

/** Inline hours-per-week message for the red field error under the input. */
function hoursPerWeekInlineError(answer) {
  const trimmed = String(answer ?? '').trim();
  if (!trimmed) return 'This field is required.';
  if (!/^\d+$/.test(trimmed)) return 'Must be a number.';
  return 'Must be between 1 and 168.';
}

/** First applicable inline error for one dynamic question (required → phone → hours → start date). */
function questionFieldErrorFor(q, idx, answers, questionFiles) {
  if (missingRequiredQuestionLabel(q, idx, answers, questionFiles)) {
    return 'This field is required.';
  }
  if (isPhoneQuestion(q)) {
    return validatePhone(answers[idx], { required: isQuestionRequired(q) }) || '';
  }
  const label = getQuestionLabel(q, idx);
  if (isHoursPerWeekQuestion(label) && validateHoursPerWeekAnswer(label, answers[idx])) {
    return hoursPerWeekInlineError(answers[idx]);
  }
  if (isStartDateQuestion(label)) {
    return validateStartDateAnswer(answers[idx]) || '';
  }
  return '';
}

/** Build per-question inline errors (shown under each field in red). */
function collectQuestionFieldErrors({ visibleQuestions, answers, questionFiles }) {
  const errors = {};
  visibleQuestions.forEach((q, idx) => {
    const message = questionFieldErrorFor(q, idx, answers, questionFiles);
    if (message) errors[idx] = message;
  });
  return errors;
}

/**
 * Flat missing-field list used by resume-requirement tests (#5660).
 * Resume is mandatory for every role, independent of template questions.
 */
export function collectMissingRequiredFields({
  profileErrors,
  visibleQuestions,
  answers,
  questionFiles,
  resumeFile,
}) {
  const missing = Object.values(profileErrors || {});
  if (!resumeFile) missing.push('Resume');
  for (const [idx, q] of visibleQuestions.entries()) {
    const label = getQuestionLabel(q, idx);
    const requiredLabel = missingRequiredQuestionLabel(q, idx, answers, questionFiles);
    if (requiredLabel) missing.push(requiredLabel);
    if (isPhoneQuestion(q)) {
      const error = validatePhone(answers[idx], { required: isQuestionRequired(q) });
      if (error && !requiredLabel) missing.push(`${label}: ${error}`);
    }
    if (isHoursPerWeekQuestion(label)) {
      const hoursError = validateHoursPerWeekAnswer(label, answers[idx]);
      if (hoursError) missing.push(hoursError);
    }
    if (isStartDateQuestion(label)) {
      const startDateError = validateStartDateAnswer(answers[idx]);
      if (startDateError) missing.push(startDateError);
    }
  }
  return missing;
}

function hasAnyValidationErrors({ profileErrors, questionErrors, resumeError }) {
  return (
    Object.keys(profileErrors || {}).length > 0 ||
    Object.keys(questionErrors || {}).length > 0 ||
    Boolean(resumeError)
  );
}

function serializeAnswerForSubmit(q, idx, answers, questionFiles) {
  if (!isJobApplicationFileUploadQuestion(q)) return answers[idx];
  const file = questionFiles[idx];
  if (!file) return '';
  return {
    fileName: file.name,
    size: file.size,
    mimeType: file.type,
  };
}

/** Shown for every role when API text is missing or only a placeholder (e.g. "desc …"). */
const GENERIC_ROLE_DESCRIPTION = `One Community is a nonprofit focused on sustainability and open collaboration. Volunteers work remotely with teammates in different time zones, contribute to shared goals, and stay aligned using tools like Slack and Zoom.

We look for reliable, self-motivated people who want to grow their skills while supporting a mission-driven project. Every open role follows that same volunteer structure: specific tasks depend on the position title, but clear communication, quality of work, and teamwork apply to everyone on the team.`;

function normalizeApiJobDescription(raw, title) {
  if (raw == null) return '';
  let s = String(raw).trim();
  if (!s) return '';
  s = s.replace(/^desc\s*:?\s*/i, '').trim();
  if (!s) return '';
  const t = String(title || '')
    .trim()
    .toLowerCase();
  const sl = s.toLowerCase();
  if (t && (sl === t || sl === `desc ${t}`)) return '';
  if (t && sl.replace(/\s+/g, ' ') === t.replace(/\s+/g, ' ')) return '';
  return s;
}

function getJobDescriptionForModal(form) {
  const extra = normalizeApiJobDescription(form?.description, form?.title);
  if (!extra) return GENERIC_ROLE_DESCRIPTION;
  return `${GENERIC_ROLE_DESCRIPTION}\n\nAdditional details:\n${extra}`;
}

function getCategoryFromRole(roleTitle) {
  const t = String(roleTitle || '').toLowerCase();
  if (/(engineer|developer|software|frontend|back ?end|full ?stack|devops|qa|test)/.test(t)) {
    return 'Engineering';
  }
  if (/(design|ux|ui|graphic|visual)/.test(t)) return 'Design';
  if (/(marketing|social|seo|content|copywriter|communications)/.test(t)) return 'Marketing';
  if (/(finance|account|bookkeep|budget)/.test(t)) return 'Finance';
  return 'General';
}

function JobApplicationRoleDescriptionModal({ title, form, onClose }) {
  return (
    <div className={styles.popupOverlay}>
      <div className={styles.popupContent}>
        <button className={styles.popupCloseBtn} onClick={onClose} aria-label="Close" type="button">
          &times;
        </button>
        <div className={styles.jobDescHeader}>
          <div className={styles.jobDescTitle}>{title}</div>
          <div className={styles.jobDescTags}>
            <span className={`${styles.tagPill} ${styles.tagPillStrong}`}>
              {getCategoryFromRole(title)}
            </span>
            <span className={styles.tagPill}>Remote</span>
          </div>
        </div>
        <div className={styles.jobDescBody}>
          <div className={styles.jobDescSectionTitle}>About the role</div>
          <div className={styles.jobDescText}>{getJobDescriptionForModal(form)}</div>
          <div className={styles.jobDescFooter}>
            <button type="button" className={styles.gotItBtn} onClick={onClose}>
              Got it
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

JobApplicationRoleDescriptionModal.propTypes = {
  title: PropTypes.string,
  form: PropTypes.shape({
    title: PropTypes.string,
    description: PropTypes.string,
  }).isRequired,
  onClose: PropTypes.func.isRequired,
};

JobApplicationRoleDescriptionModal.defaultProps = {
  title: '',
};

function isValidId(id) {
  if (!id || typeof id !== 'string') return false;
  return /^[a-zA-Z0-9_-]+$/.test(id) && id.length <= 100;
}

/** Mongo ObjectId — used so position slugs are never treated as job/form ids. */
function isMongoObjectId(id) {
  return typeof id === 'string' && /^[a-fA-F0-9]{24}$/.test(id);
}

const REQUIREMENT_ITEMS = [
  { id: 'reactExperience', label: '1+ years of Full-Time ReactJS Experience' },
  { id: 'twoMonthsCommitment', label: 'Minimum of 2 Months Commitment' },
  { id: 'javascriptExperience', label: '1+ years of Full-Time JavaScript Experience' },
  { id: 'timeZoneLocation', label: 'Time Zone and Location Matches' },
  { id: 'tenHoursPerWeek', label: 'Minimum of 10 hours of work a week' },
];

function FileUploadField({
  id,
  label,
  accept,
  file,
  onChange,
  onClear,
  inputRef,
  optional = false,
  required = false,
  error = '',
}) {
  const errorId = `${id}-error`;
  const statusText = file ? `${file.name} (${formatFileSize(file.size)})` : 'No file selected';
  const statusClass = file ? styles.fileStatusSelected : styles.fileStatusEmpty;

  return (
    <div className={styles.fileUploadField}>
      {label && (
        <span className={styles.fieldLabel}>
          {label}
          {!optional && required ? (
            <>
              <span className={styles.requiredMark} aria-hidden="true">
                {' '}
                *
              </span>
              <span className={styles.visuallyHidden}> (required)</span>
            </>
          ) : null}
        </span>
      )}
      <div className={styles.fileUploadRow}>
        <label htmlFor={id} className={styles.uploadButton}>
          <span>Choose file</span>
          <input
            id={id}
            ref={inputRef}
            type="file"
            accept={accept}
            onChange={onChange}
            className={styles.hiddenFileInput}
            required={required && !file}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
          />
        </label>
        <span className={`${styles.fileStatus} ${statusClass}`} aria-live="polite">
          {statusText}
        </span>
        {file && (
          <button type="button" className={styles.clearFileBtn} onClick={onClear}>
            Remove
          </button>
        )}
      </div>
      {error && (
        <p id={errorId} className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

FileUploadField.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string,
  accept: PropTypes.string,
  file: PropTypes.shape({
    name: PropTypes.string,
    size: PropTypes.number,
  }),
  onChange: PropTypes.func.isRequired,
  onClear: PropTypes.func,
  inputRef: PropTypes.oneOfType([PropTypes.func, PropTypes.shape({ current: PropTypes.any })]),
  optional: PropTypes.bool,
  required: PropTypes.bool,
  error: PropTypes.string,
};

FileUploadField.defaultProps = {
  label: '',
  accept: '.pdf,.doc,.docx,.png,.jpg,.jpeg',
  file: null,
  onClear: undefined,
  inputRef: undefined,
  optional: false,
  required: false,
  error: '',
};

function JobPositionSelect({ value, options, onChange }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const titles = Array.isArray(options) ? options.filter(Boolean) : [];
  const matched = matchPositionOption(titles, value);
  const label = matched || value || 'Select a position';
  const valueKey = String(value || '')
    .trim()
    .toLowerCase();

  useEffect(() => {
    if (!open) return undefined;
    const onDoc = event => {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    };
    const onKey = event => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = next => {
    onChange(next);
    setOpen(false);
  };

  return (
    <div className={styles.jobSelectWrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.jobSelect}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select a position"
        onClick={() => setOpen(isOpen => !isOpen)}
      >
        <span className={styles.jobSelectLabel}>{label}</span>
      </button>
      {open && (
        <ul className={styles.jobSelectMenu} role="listbox" aria-label="Positions">
          <li
            role="option"
            aria-selected={!valueKey}
            className={!valueKey ? styles.jobSelectOptionActive : undefined}
          >
            <button type="button" onClick={() => choose('')}>
              Select a position
            </button>
          </li>
          {titles.map(title => {
            const selected =
              String(title)
                .trim()
                .toLowerCase() === valueKey;
            return (
              <li
                key={title}
                role="option"
                aria-selected={selected}
                className={selected ? styles.jobSelectOptionActive : undefined}
              >
                <button type="button" onClick={() => choose(title)}>
                  {title}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

JobPositionSelect.propTypes = {
  value: PropTypes.string,
  options: PropTypes.arrayOf(PropTypes.string),
  onChange: PropTypes.func.isRequired,
};

JobPositionSelect.defaultProps = {
  value: '',
  options: [],
};

function JobApplicationForm() {
  const routerLocation = useLocation();
  const { positionSlug } = useParams();

  const [forms, setForms] = useState([]);
  const [positionOptions, setPositionOptions] = useState([]);
  const [selectedJob, setSelectedJob] = useState('');
  const [answers, setAnswers] = useState([]);
  const [jobTitleInput, setJobTitleInput] = useState('');
  const [filteredForm, setFilteredForm] = useState(null);
  const [showDescription, setShowDescription] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [applicantEmail, setApplicantEmail] = useState('');
  const [applicantLocation, setApplicantLocation] = useState('');
  const [timeZone, setTimeZone] = useState('');
  const [phone, setPhone] = useState('');
  const [companyPosition, setCompanyPosition] = useState('');
  const [websiteSocial, setWebsiteSocial] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  const [questionFiles, setQuestionFiles] = useState({});
  const [resumeFileError, setResumeFileError] = useState('');
  const [questionFileErrors, setQuestionFileErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [hasAcceptedTerms, setHasAcceptedTerms] = useState(false);
  const [termsError, setTermsError] = useState('');
  const termsInputRef = useRef(null);
  const resumeInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const questionFileInputRefs = useRef({});
  /** Shown in the page title — the role the user clicked, not only the matched DB form name. */
  const [bannerJobTitle, setBannerJobTitle] = useState('');
  const [jobDataFromRedirect, setJobDataFromRedirect] = useState(null);
  const [jobLookupStatus, setJobLookupStatus] = useState('idle');
  const [fullTimeYears, setFullTimeYears] = useState('');
  const [monthsVolunteer, setMonthsVolunteer] = useState('');
  const [hoursPerWeek, setHoursPerWeek] = useState('');
  const [roleSkills, setRoleSkills] = useState('');
  /** Owner/Admin: optional manual toggles on top of auto-calculated requirement flags. */
  const [requirementPreviewOverrides, setRequirementPreviewOverrides] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [emailSuggestion, setEmailSuggestion] = useState(null);
  // Bot protection: time the form opened, optional Turnstile token, and a server-side submit error
  const mountedAtRef = useRef(Date.now());
  const turnstileRef = useRef(null);
  const turnstileSiteKey = getTurnstileSiteKey();
  const [turnstileToken, setTurnstileToken] = useState('');
  const [submitError, setSubmitError] = useState('');
  const locationTimezone = [applicantLocation.trim(), timeZone.trim()].filter(Boolean).join(' | ');

  const darkMode = useSelector(state => state.theme?.darkMode);
  const authRole = useSelector(state => state?.auth?.user?.role);
  const isAdmin = ['administrator', 'owner', 'admin'].includes(
    String(authRole || '').toLowerCase(),
  );

  /*
   * Match html/body/#root to the page strip. Global #root is white; dark mode uses !important —
   * route class + :global rules in the module CSS set backgrounds with !important while mounted.
   */
  useEffect(() => {
    const c = 'job-application-route';
    const root = document.getElementById('root');
    document.documentElement.classList.add(c);
    document.body.classList.add(c);
    root?.classList.add(c);
    return () => {
      document.documentElement.classList.remove(c);
      document.body.classList.remove(c);
      root?.classList.remove(c);
    };
  }, []);

  const visibleQuestions = useMemo(() => getVisibleQuestionsForForm(filteredForm), [filteredForm]);
  const profileFixedFields = useMemo(() => normalizeFixedFields(filteredForm?.fixedFields), [
    filteredForm,
  ]);
  const showPersonalInfo = profileFixedFields.includePersonalInfo;
  const showBasicInfo = profileFixedFields.includeBasicInfo;
  // #5660: resume is mandatory whenever the basic-info section is shown.
  const resumeRequired = showBasicInfo;

  const applyQuestionnairePreFill = data => {
    if (!data) return;
    if (data.name) {
      const [firstPart, ...restParts] = String(data.name)
        .trim()
        .split(/\s+/);
      setFirstName(firstPart || '');
      setLastName(restParts.join(' '));
    }
    if (data.email) setApplicantEmail(data.email);
    if (data.location) {
      setApplicantLocation(data.location);
    } else if (data.locationTimezone) {
      setApplicantLocation(data.locationTimezone);
    }
    if (data.timeZone || data.timezone) {
      setTimeZone(data.timeZone || data.timezone);
    }
    if (data.phone) setPhone(data.phone);
    if (data.fullTimeYears) setFullTimeYears(data.fullTimeYears);
    if (data.monthsVolunteer) setMonthsVolunteer(data.monthsVolunteer);
    if (data.hoursPerWeek) setHoursPerWeek(data.hoursPerWeek);
    if (data.roleSkills) setRoleSkills(data.roleSkills);
  };

  const fetchUserQuestionnaireData = async referralId => {
    try {
      const response = await axios.get(
        `${ENDPOINTS.GET_USER_QUESTIONNAIRE}/${referralId}`,
        publicApplyRequestConfig(),
      );
      if (response.data) {
        applyQuestionnairePreFill(response.data);
      }
    } catch (error) {
      console.error('Error fetching user questionnaire data:', error);
    }
  };

  const fetchJobData = async jobId => {
    setJobLookupStatus('loading');
    try {
      const response = await axios.get(
        `${ENDPOINTS.APIEndpoint()}/jobs/${jobId}`,
        publicApplyRequestConfig(),
      );
      const job = response.data?.job || response.data;
      if (job) {
        setJobDataFromRedirect({
          jobId: job._id,
          jobTitle: job.title,
          jobDescription: job.description || '',
          requirements: job.requirements || [],
          category: job.category || 'General',
          jobDetailsLink: job.jobDetailsLink || '',
        });
        if (job.title) {
          setJobTitleInput(job.title);
        }
        setJobLookupStatus('loaded');
      } else {
        setJobLookupStatus('not-found');
      }
    } catch (error) {
      console.error('Error fetching job data:', error);
      if (error.response?.status === 404) {
        setJobLookupStatus('not-found');
      } else {
        setJobLookupStatus('error');
      }
    }
  };

  useEffect(() => {
    const searchParams = new URLSearchParams(routerLocation.search);
    const referralId = searchParams.get('ref') || searchParams.get('referral');
    const jobIdParam = searchParams.get('jobId');
    const jobId = jobIdParam && isMongoObjectId(jobIdParam) ? jobIdParam : null;

    if (referralId && isValidId(referralId)) {
      void fetchUserQuestionnaireData(referralId);
    }

    if (routerLocation.state) {
      setJobLookupStatus('idle');
      setJobDataFromRedirect(routerLocation.state);
      if (routerLocation.state.jobTitle) {
        setJobTitleInput(routerLocation.state.jobTitle);
      }
    } else if (jobId) {
      void fetchJobData(jobId);
    } else if (positionSlug && isMongoObjectId(positionSlug)) {
      void fetchJobData(positionSlug);
    } else if (positionSlug) {
      const hint = titleHintFromSlug(positionSlug);
      if (hint) setJobTitleInput(hint);
    }
  }, [routerLocation.state, routerLocation.search, routerLocation.pathname, positionSlug]);

  useEffect(() => {
    let cancelled = false;

    async function fetchForms() {
      try {
        const formId = getFormIdFromNavigation(routerLocation);
        const [positions, formsArr] = await Promise.all([
          loadActivePositions(),
          loadJobForms(formId),
        ]);
        if (cancelled) return;

        setForms(formsArr);
        const navTitle = resolveNavigationJobTitle(jobDataFromRedirect, routerLocation);
        const { options, initial, selected, bannerTitle } = buildInitialSelection({
          formsArr,
          positions,
          navTitle,
          positionSlug,
          routerLocation,
          formId,
        });

        setPositionOptions(options);
        setSelectedJob(selected);
        setFilteredForm(initial.filteredForm);
        setAnswers(initial.answers);
        setBannerJobTitle(initial.bannerJobTitle || selected || bannerTitle);
        if (initial.jobTitleInput) setJobTitleInput(initial.jobTitleInput);
        else if (selected || bannerTitle) setJobTitleInput(selected || bannerTitle);
      } catch {
        if (!cancelled) {
          setForms([]);
          setPositionOptions([]);
          setSelectedJob('');
          setFilteredForm(null);
          setAnswers([]);
          toast.error('Failed to load job forms.');
        }
      }
    }

    void fetchForms();
    return () => {
      cancelled = true;
    };
  }, [routerLocation.key, jobDataFromRedirect, positionSlug]);

  useEffect(() => {
    if (!selectedJob) return;
    let form = findFormForJobTitle(forms, selectedJob);
    if (!form) {
      form = findDefaultSoftwareForm(forms);
      if (form) {
        warnDefaultFormFallback(selectedJob, form);
        // Keep dropdown / page title aligned with the questionnaire actually shown.
        setSelectedJob(form.title);
        setBannerJobTitle(form.title);
        setJobTitleInput(form.title);
      }
    }
    if (!form) return;
    setFilteredForm(form);
    const qs = getVisibleQuestionsForForm(form);
    setAnswers(initialAnswersForQuestions(qs));
    setQuestionFiles({});
    setQuestionFileErrors({});
    questionFileInputRefs.current = {};
    setFieldErrors({});
  }, [selectedJob, forms]);

  // If the title input was filled from navigation but selectedJob stayed empty (e.g. no form
  // title match), sync the dropdown to the matching /jobs/positions option.
  useEffect(() => {
    if (selectedJob || !jobTitleInput.trim() || !positionOptions.length) return;
    const match = matchPositionOption(positionOptions, jobTitleInput);
    if (!match) return;
    setSelectedJob(match);
    setBannerJobTitle(match);
  }, [jobTitleInput, positionOptions, selectedJob]);

  const handleJobChange = next => {
    setSelectedJob(next);
    if (!next) {
      setBannerJobTitle('');
      setFilteredForm(null);
      setAnswers([]);
      setQuestionFiles({});
      setQuestionFileErrors({});
      questionFileInputRefs.current = {};
      setFieldErrors({});
      return;
    }
    setBannerJobTitle(next);
    setJobTitleInput(next);
  };

  const handleJobTitleInputChange = e => {
    setJobTitleInput(e.target.value);
  };

  const handleGoClick = () => {
    const raw = jobTitleInput.trim();
    if (!raw) {
      toast.info('Enter a job title.');
      return;
    }
    // Partial search (e.g. "CAD") should pick the nearest dropdown position.
    const positionMatch = findNearestPositionOption(positionOptions, raw);
    const lookupTitle = positionMatch || raw;
    let form = findFormForJobTitle(forms, lookupTitle);
    if (!form && lookupTitle !== raw) form = findFormForJobTitle(forms, raw);
    const usedDefaultSoftware = !form;
    if (!form) form = findDefaultSoftwareForm(forms);

    if (positionMatch || form) {
      if (usedDefaultSoftware && form) {
        // Load the default software form and select that title so the UI matches the questions.
        setSelectedJob(form.title);
        setBannerJobTitle(form.title);
        setJobTitleInput(form.title);
        warnDefaultFormFallback(raw, form);
      } else {
        const dropdownJob = positionMatch || form.title;
        setSelectedJob(dropdownJob);
        setBannerJobTitle(dropdownJob);
        setJobTitleInput(dropdownJob);
        if (form && isManagementFamilySoftMatch(forms, lookupTitle, form)) {
          warnManagementFamilyMatch(raw, form);
        }
      }
    } else {
      toast.info('No position matches that search. Pick one from the dropdown.');
    }
  };

  const setPhoneError = (key, value, required = true) => {
    const error = validatePhone(value, { required });
    setFieldErrors(prev => {
      const next = { ...prev };
      if (error) next[key] = error;
      else delete next[key];
      return next;
    });
  };

  const handleAnswerChange = (idx, value, label) => {
    const newAnswers = [...answers];
    newAnswers[idx] = value;
    setAnswers(newAnswers);

    if (isPhoneQuestion(visibleQuestions[idx]) && fieldErrors[idx]) {
      setPhoneError(idx, value, isQuestionRequired(visibleQuestions[idx]));
    }

    if (isHoursPerWeekQuestion(label)) {
      const hoursError = getHoursPerWeekFieldError(value);
      setFieldErrors(prev => {
        const next = { ...prev };
        if (hoursError) next[idx] = hoursError;
        else delete next[idx];
        return next;
      });
    }
  };

  /** Custom phone questions validate on blur too, same as the profile phone field (#5952). */
  const handlePhoneAnswerBlur = idx => {
    const q = visibleQuestions[idx];
    if (!isPhoneQuestion(q)) return;
    setPhoneError(idx, answers[idx], isQuestionRequired(q));
  };

  /** Checkbox question with multiple options: toggle selection in an array stored at answers[idx]. */
  const toggleCheckboxOption = (idx, opt) => {
    const prev = answers[idx];
    const arr = normalizeCheckboxAnswerArray(prev);
    const i = arr.indexOf(opt);
    if (i >= 0) arr.splice(i, 1);
    else arr.push(opt);
    handleAnswerChange(idx, arr);
  };

  const isCheckboxOptionChecked = (answer, opt) => {
    if (Array.isArray(answer)) return answer.includes(opt);
    return answer === opt;
  };

  // Copy answers for typical prompts into requirement evaluation state (avoids duplicating those fields in the UI).
  useEffect(() => {
    if (!visibleQuestions.length) return;
    visibleQuestions.forEach((q, idx) => {
      const label = (q.label || q.questionText || '').toLowerCase();
      const v = answers[idx];
      const str = answerValueToPrefillString(v);
      if (!str.trim()) return;

      if (/(skill|what skills|experience do you|possess\?)/i.test(label)) setRoleSkills(str);
      else if (/hours per week|volunteer hours|commit to/i.test(label)) setHoursPerWeek(str);
      else if (/how long|wish to volunteer|in months/i.test(label)) setMonthsVolunteer(str);
      else if (/full.?time|years of.*experience|full time experience/i.test(label))
        setFullTimeYears(str);
    });
  }, [answers, visibleQuestions]);

  const handleKnowMoreClick = () => {
    setShowDescription(true);
  };

  const handleCloseDescription = () => {
    setShowDescription(false);
  };

  const handleResumeChange = e => {
    const f = e.target.files?.[0] || null;

    if (!f) {
      setResumeFile(null);
      return;
    }

    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];

    if (!allowedTypes.includes(f.type)) {
      setResumeFile(null);
      setResumeFileError('');
      if (resumeInputRef.current) resumeInputRef.current.value = '';
      toast.error('Invalid file type. Please upload PDF or DOC/DOCX.');
      return;
    }

    const sizeError = getUploadSizeError(f);
    setResumeFileError(sizeError);
    if (sizeError) {
      setResumeFile(null);
      if (resumeInputRef.current) resumeInputRef.current.value = '';
      return;
    }

    setResumeFile(f);
    toast.success(`Resume selected: ${f.name}`);
  };

  const clearResumeFile = () => {
    setResumeFile(null);
    setResumeFileError('');
    if (resumeInputRef.current) resumeInputRef.current.value = '';
  };

  const setQuestionFileError = (idx, message) => {
    setQuestionFileErrors(prev => {
      const next = { ...prev };
      if (message) next[idx] = message;
      else delete next[idx];
      return next;
    });
  };

  const handleQuestionFileChange = (idx, e) => {
    const f = e.target.files?.[0] || null;
    const sizeError = getUploadSizeError(f);
    setQuestionFileError(idx, sizeError);
    if (sizeError) {
      const ref = questionFileInputRefs.current[idx];
      if (ref) ref.value = '';
      setQuestionFiles(prev => ({ ...prev, [idx]: null }));
      return;
    }
    setQuestionFiles(prev => ({ ...prev, [idx]: f }));
  };

  const clearQuestionFile = idx => {
    setQuestionFiles(prev => {
      const next = { ...prev };
      delete next[idx];
      return next;
    });
    setQuestionFileError(idx, '');
    const ref = questionFileInputRefs.current[idx];
    if (ref) ref.value = '';
  };

  const evaluateRequirements = (data = {}) => {
    const {
      fullTimeYears: years = '',
      monthsVolunteer: months = '',
      hoursPerWeek: hours = '',
      roleSkills: skills = '',
      locationTimezone: timezone = '',
    } = data;

    const reactKeywords = ['react', 'reactjs', 'react.js'];
    const skillsLower = (skills || '').toLowerCase();
    const yearsNum = parseNumericInput(years);
    const monthsNum = parseNumericInput(months);
    const hoursNum = parseNumericInput(hours);

    return {
      reactExperience:
        yearsNum >= 1 || reactKeywords.some(keyword => skillsLower.includes(keyword)),
      twoMonthsCommitment: monthsNum >= 2,
      javascriptExperience: yearsNum >= 1,
      timeZoneLocation: Boolean(timezone?.trim()),
      tenHoursPerWeek: hoursNum >= 10,
    };
  };

  const requirementsForDisplay = useMemo(() => {
    const computed = evaluateRequirements({
      fullTimeYears,
      monthsVolunteer,
      hoursPerWeek,
      roleSkills,
      locationTimezone,
    });
    const merged = { ...computed };
    Object.entries(requirementPreviewOverrides).forEach(([id, val]) => {
      if (val !== undefined) merged[id] = val;
    });
    return merged;
  }, [
    fullTimeYears,
    monthsVolunteer,
    hoursPerWeek,
    roleSkills,
    locationTimezone,
    requirementPreviewOverrides,
  ]);

  const toggleRequirementPreview = useCallback(
    id => {
      setRequirementPreviewOverrides(prev => {
        const computed = evaluateRequirements({
          fullTimeYears,
          monthsVolunteer,
          hoursPerWeek,
          roleSkills,
          locationTimezone,
        });
        const current = prev[id] === undefined ? computed[id] : prev[id];
        return { ...prev, [id]: !current };
      });
    },
    [fullTimeYears, monthsVolunteer, hoursPerWeek, roleSkills, locationTimezone],
  );

  const validateBeforeSubmit = () => {
    const profileErrors = getProfileValidationErrors({
      firstName,
      lastName,
      applicantEmail,
      phone,
      location: applicantLocation,
      timeZone,
      websiteSocial,
      fixedFields: profileFixedFields,
    });

    const questionErrors = collectQuestionFieldErrors({
      visibleQuestions,
      answers,
      questionFiles,
    });

    const resumeError = resumeRequired && !resumeFile ? 'Resume is required.' : '';

    return { profileErrors, questionErrors, resumeError };
  };

  const focusFirstValidationError = ({ profileErrors, questionErrors, resumeError }) => {
    if (profileErrors.firstName) {
      document.getElementById('jaf-applicant-first-name')?.focus();
      return;
    }
    if (profileErrors.lastName) {
      document.getElementById('jaf-applicant-last-name')?.focus();
      return;
    }
    if (profileErrors.applicantEmail) {
      emailInputRef.current?.focus();
      return;
    }
    if (profileErrors.location) {
      document.getElementById('jaf-location')?.focus();
      return;
    }
    if (profileErrors.timeZone) {
      document.getElementById('jaf-timezone')?.focus();
      return;
    }
    if (profileErrors.phone) {
      document.getElementById('jaf-phone')?.focus();
      return;
    }
    if (resumeError) {
      resumeInputRef.current?.focus();
      return;
    }
    const firstQuestionIdx = Object.keys(questionErrors)
      .map(Number)
      .sort((a, b) => a - b)[0];
    if (firstQuestionIdx != null && !Number.isNaN(firstQuestionIdx)) {
      const formKey = filteredForm?._id
        ? `${filteredForm._id}-q-${firstQuestionIdx}`
        : `q-${firstQuestionIdx}`;
      document.getElementById(`${formKey}-heading`)?.scrollIntoView?.({
        behavior: 'smooth',
        block: 'center',
      });
    }
  };

  const resetFormAfterSubmit = () => {
    setHasAcceptedTerms(false);
    setTermsError('');
    setFirstName('');
    setLastName('');
    setApplicantEmail('');
    setApplicantLocation('');
    setTimeZone('');
    setPhone('');
    setCompanyPosition('');
    setWebsiteSocial('');
    setResumeFile(null);
    setResumeFileError('');
    if (resumeInputRef.current) resumeInputRef.current.value = '';
    setQuestionFiles({});
    setQuestionFileErrors({});
    questionFileInputRefs.current = {};
    setFullTimeYears('');
    setMonthsVolunteer('');
    setHoursPerWeek('');
    setRoleSkills('');
    setAnswers(initialAnswersForQuestions(visibleQuestions));
    setRequirementPreviewOverrides({});
    setFieldErrors({});
    setEmailSuggestion(null);
  };

  // Check a name field when the applicant leaves it; an empty field waits for submit
  const handleNameBlur = (field, value, label) => {
    if (!value.trim()) return;
    const error = validateName(value, label);
    setFieldErrors(prev => {
      const next = { ...prev };
      if (error) next[field] = error;
      else delete next[field];
      return next;
    });
  };

  // Show the location format error as soon as the applicant leaves the field (empty waits for submit)
  const handleLocationBlur = value => {
    if (!value.trim()) return;
    const error = validateLocation(value);
    setFieldErrors(prev => {
      const next = { ...prev };
      if (error) next.location = error;
      else delete next.location;
      return next;
    });
  };

  // Check the email when the applicant leaves the field
  const handleEmailBlur = () => {
    if (!applicantEmail.trim()) return;
    const { error, suggestion } = checkEmail(applicantEmail);
    setEmailSuggestion(suggestion);
    setFieldErrors(prev => {
      const next = { ...prev };
      if (error) next.applicantEmail = error;
      else delete next.applicantEmail;
      return next;
    });
  };

  const applyEmailSuggestion = () => {
    setApplicantEmail(emailSuggestion);
    setEmailSuggestion(null);
    // The suggestion button unmounts, so return focus to the field rather than the page.
    emailInputRef.current?.focus();
    setFieldErrors(prev => {
      const next = { ...prev };
      delete next.applicantEmail;
      return next;
    });
  };

  const handleSubmit = async e => {
    e.preventDefault();

    if (!hasAcceptedTerms) {
      setTermsError('Please agree to the terms and conditions before submitting.');
      termsInputRef.current?.focus();
      return;
    }

    if (!filteredForm?._id) {
      toast.error('No application form selected. Choose a role from the dropdown.');
      return;
    }

    const { profileErrors, questionErrors, resumeError } = validateBeforeSubmit();
    setEmailSuggestion(checkEmail(applicantEmail).suggestion);

    // Clear prior profile + question errors, then apply fresh inline validation messages.
    // questionErrors already covers custom phone questions via collectQuestionFieldErrors'
    // isPhoneQuestion check (#5952), so a full replace keeps that in sync without manual deletes.
    setFieldErrors({
      ...profileErrors,
      ...questionErrors,
    });
    setResumeFileError(resumeError || '');

    if (hasAnyValidationErrors({ profileErrors, questionErrors, resumeError })) {
      focusFirstValidationError({ profileErrors, questionErrors, resumeError });
      return;
    }

    setSubmitError('');
    setIsSubmitting(true);
    try {
      const answersPayload = visibleQuestions.map((q, idx) => ({
        questionId: q._id,
        answer: serializeAnswerForSubmit(q, idx, answers, questionFiles),
      }));

      const fullApplicantName = `${firstName.trim()} ${lastName.trim()}`.trim();
      const formData = new FormData();
      formData.append('respondent', fullApplicantName);
      formData.append('email', applicantEmail.trim());
      formData.append('answers', JSON.stringify(answersPayload));
      formData.append(
        'payload',
        JSON.stringify({
          applicantName: fullApplicantName,
          applicantEmail: applicantEmail.trim(),
          profile: {
            locationTimezone,
            phone,
            companyPosition,
            websiteSocial,
            jobTitle: (bannerJobTitle || selectedJob || '').trim(),
            fullTimeYears,
            monthsVolunteer,
            hoursPerWeek,
            roleSkills,
          },
          answers: answersPayload,
        }),
      );

      // Bot protection: honeypot stays empty for people, fillMs is how long the form was open
      formData.append('website_url', '');
      formData.append('fillMs', String(Math.max(0, Date.now() - mountedAtRef.current)));
      if (turnstileSiteKey) {
        formData.append('cf-turnstile-response', turnstileToken);
      }

      if (resumeFile) {
        formData.append('resume', resumeFile);
      }

      visibleQuestions.forEach((q, idx) => {
        if (isJobApplicationFileUploadQuestion(q) && questionFiles[idx] && q._id) {
          formData.append(`questionFile_${q._id}`, questionFiles[idx]);
        }
      });

      await axios.post(
        ENDPOINTS.SUBMIT_JOB_APPLICATION(filteredForm._id),
        formData,
        publicApplyRequestConfig({
          headers: { 'Content-Type': 'multipart/form-data' },
        }),
      );

      toast.success('Application submitted successfully. A confirmation email will be sent.');
      resetFormAfterSubmit();
    } catch (err) {
      const apiMessage =
        err.response?.data?.message ||
        err.response?.data?.error ||
        err.message ||
        'Failed to submit application.';
      const status = err.response?.status;
      if (turnstileSiteKey) {
        // A Turnstile token is single use, so every failed submit needs a fresh one
        turnstileRef.current?.reset();
      }
      if (status === 429) {
        const rateLimitMessage =
          err.response?.data?.error ||
          'Too many applications from this connection. Please try again later.';
        setSubmitError(rateLimitMessage);
        toast.error(rateLimitMessage, { autoClose: 7000 });
      } else if (status === 400 && err.response?.data?.error === VERIFICATION_FAILED_MESSAGE) {
        setSubmitError(err.response.data.error);
        toast.error(err.response.data.error, { autoClose: 7000 });
      } else if (status === 409) {
        toast.error(apiMessage || 'You already applied for this position.', {
          autoClose: 7000,
        });
      } else {
        toast.error(apiMessage, { autoClose: 7000 });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const getJobLookupTitle = () => {
    if (jobLookupStatus === 'loading') return 'Loading job…';
    if (jobLookupStatus === 'error') return 'Error loading job';
    return 'Job not found';
  };

  if (
    jobLookupStatus === 'loading' ||
    jobLookupStatus === 'not-found' ||
    jobLookupStatus === 'error'
  ) {
    return (
      <div className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}>
        <ToastContainer position="top-right" autoClose={5000} hideProgressBar={false} />
        <header className={styles.logo}>
          <a
            href="https://www.onecommunityglobal.org/collaboration/"
            target="_blank"
            rel="noreferrer"
          >
            <img src={OneCommunityImage} alt="One Community Logo" />
          </a>
        </header>
        <main className={styles.header}>
          <section className={styles.formContainer} role="status" aria-live="polite">
            <h1 className={styles.formTitle}>{getJobLookupTitle()}</h1>
            {jobLookupStatus === 'not-found' && (
              <p>This job may have been removed or the link may be incorrect.</p>
            )}
            {jobLookupStatus === 'error' && (
              <>
                <p>Something went wrong while loading the job. Please try again.</p>
                <button
                  type="button"
                  className={styles.submitButton}
                  onClick={() => {
                    const id = new URLSearchParams(routerLocation.search).get('jobId');
                    const retryId = id && isMongoObjectId(id) ? id : positionSlug;
                    if (retryId && isMongoObjectId(retryId)) void fetchJobData(retryId);
                  }}
                >
                  Retry
                </button>
              </>
            )}
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className={`${styles.container} ${darkMode ? styles.darkMode : ''}`}>
      <header className={styles.logo}>
        <a
          href="https://www.onecommunityglobal.org/collaboration/"
          target="_blank"
          rel="noreferrer"
        >
          <img src={OneCommunityImage} alt="One Community Logo" />
        </a>
      </header>
      <main className={styles.header}>
        <section className={styles.headerContent}>
          <div className={styles.headerLeft}>
            <input
              type="text"
              placeholder="Enter Job Title"
              className={styles.jobTitleInput}
              value={jobTitleInput}
              onChange={handleJobTitleInputChange}
            />
            <button className="btn btn-secondary" onClick={handleGoClick} type="button">
              Go
            </button>
          </div>
          <div className={styles.headerRight}>
            <JobPositionSelect
              value={selectedJob}
              options={positionOptions}
              onChange={handleJobChange}
            />
          </div>
        </section>
        <section className={styles.formContainer}>
          <h1 className={styles.formTitle}>
            Job Application – {(bannerJobTitle || selectedJob || 'this role').trim()}
          </h1>
          <p className={styles.formSubtitle}>
            {/* Match development: always open the in-page "About the role" modal.
                Do not navigate to jobDetailsLink (often bad seed data → 404). */}
            <button
              type="button"
              className={styles.linkButton}
              onClick={handleKnowMoreClick}
              aria-haspopup="dialog"
            >
              Click to know more about this position
            </button>
          </p>
          {showDescription && filteredForm ? (
            <JobApplicationRoleDescriptionModal
              title={bannerJobTitle || filteredForm.title}
              form={filteredForm}
              onClose={handleCloseDescription}
            />
          ) : null}
          <form className={styles.form} onSubmit={handleSubmit} aria-label="Job application">
            {isAdmin && (
              <>
                <p className={styles.adminRequirementsNote}>
                  Admin preview: boxes start from your answers; you can override any item for
                  review.
                </p>
                <RequirementsSection
                  requirements={requirementsForDisplay}
                  darkMode={darkMode}
                  interactive
                  onToggle={toggleRequirementPreview}
                />
              </>
            )}
            <p className={styles.formHint}>
              <span className={styles.requiredMark} aria-hidden="true">
                *
              </span>{' '}
              indicates a required field. Complete all required items before you submit.
            </p>
            <div>
              Here is a questionnaire to apply to work with us. To complete your application and
              schedule a Zoom interview, please answer the pre-interview questions below.
            </div>
            <div className={styles.formContentGroup}>
              <JobApplicationProfileFields
                showPersonalInfo={showPersonalInfo}
                showBasicInfo={showBasicInfo}
                firstName={firstName}
                setFirstName={setFirstName}
                lastName={lastName}
                setLastName={setLastName}
                applicantEmail={applicantEmail}
                setApplicantEmail={setApplicantEmail}
                emailInputRef={emailInputRef}
                emailSuggestion={emailSuggestion}
                setEmailSuggestion={setEmailSuggestion}
                fieldErrors={fieldErrors}
                setFieldErrors={setFieldErrors}
                handleNameBlur={handleNameBlur}
                handleEmailBlur={handleEmailBlur}
                applyEmailSuggestion={applyEmailSuggestion}
                companyPosition={companyPosition}
                setCompanyPosition={setCompanyPosition}
                applicantLocation={applicantLocation}
                setApplicantLocation={setApplicantLocation}
                handleLocationBlur={handleLocationBlur}
                timeZone={timeZone}
                setTimeZone={setTimeZone}
                phone={phone}
                setPhone={setPhone}
                websiteSocial={websiteSocial}
                setWebsiteSocial={setWebsiteSocial}
                resumeRequired={resumeRequired}
                resumeFile={resumeFile}
                resumeFileError={resumeFileError}
                resumeInputRef={resumeInputRef}
                handleResumeChange={handleResumeChange}
                clearResumeFile={clearResumeFile}
                FileUploadField={FileUploadField}
              />
              {visibleQuestions.map((q, idx) => (
                <JobApplicationDynamicQuestion
                  key={
                    filteredForm?._id
                      ? `${filteredForm._id}-q-${idx}`
                      : `q-${idx}-${getQuestionLabel(q, idx).slice(0, 24)}`
                  }
                  question={q}
                  index={idx}
                  formId={filteredForm?._id ? String(filteredForm._id) : ''}
                  answer={answers[idx]}
                  fieldError={fieldErrors[idx] || ''}
                  questionFile={questionFiles[idx] || null}
                  questionFileError={questionFileErrors[idx] || ''}
                  questionFileInputRefs={questionFileInputRefs}
                  onAnswerChange={handleAnswerChange}
                  onAnswerBlur={handlePhoneAnswerBlur}
                  onToggleCheckbox={toggleCheckboxOption}
                  onQuestionFileChange={handleQuestionFileChange}
                  onClearQuestionFile={clearQuestionFile}
                  isCheckboxOptionChecked={isCheckboxOptionChecked}
                  FileUploadField={FileUploadField}
                />
              ))}
              {/* Honeypot: off-screen, unreachable by keyboard and hidden from screen readers.
                  Real people never fill it; bots that fill every input give themselves away. */}
              <div className={styles.honeypot} aria-hidden="true">
                <input
                  type="text"
                  name="website_url"
                  data-testid="jaf-honeypot"
                  tabIndex={-1}
                  autoComplete="off"
                  defaultValue=""
                />
              </div>
              {turnstileSiteKey && (
                <TurnstileWidget
                  ref={turnstileRef}
                  siteKey={turnstileSiteKey}
                  darkMode={Boolean(darkMode)}
                  onToken={setTurnstileToken}
                />
              )}
              {submitError && (
                <p className={styles.fieldError} role="alert">
                  {submitError}
                </p>
              )}
              <div className={styles.termsAgreement}>
                <label htmlFor="jaf-accept-terms" className={styles.termsLabel}>
                  <input
                    id="jaf-accept-terms"
                    ref={termsInputRef}
                    type="checkbox"
                    name="acceptedTerms"
                    checked={hasAcceptedTerms}
                    onChange={e => {
                      setHasAcceptedTerms(e.target.checked);
                      setTermsError('');
                    }}
                    required
                    aria-invalid={Boolean(termsError)}
                    aria-describedby={termsError ? 'jaf-terms-error' : 'jaf-terms-hint'}
                  />
                  <span>
                    I agree to{' '}
                    <a
                      href="https://onecommunityglobal.org/terms-and-conditions/"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      terms and conditions
                    </a>
                    <span className={styles.requiredMark} aria-hidden="true">
                      {' '}
                      *
                    </span>
                  </span>
                </label>
                {termsError ? (
                  <p id="jaf-terms-error" className={styles.fieldError} role="alert">
                    {termsError}
                  </p>
                ) : (
                  <p id="jaf-terms-hint" className={styles.termsHint}>
                    Required before submitting your application.
                  </p>
                )}
              </div>
              <button
                type="submit"
                className={styles.submitButton}
                disabled={isSubmitting || !hasAcceptedTerms}
              >
                {isSubmitting ? 'Submitting…' : 'Submit your application'}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}

const VERIFICATION_FAILED_MESSAGE = 'Verification failed. Please try again.';

const requirementsPropType = PropTypes.shape({
  reactExperience: PropTypes.bool,
  twoMonthsCommitment: PropTypes.bool,
  javascriptExperience: PropTypes.bool,
  timeZoneLocation: PropTypes.bool,
  tenHoursPerWeek: PropTypes.bool,
});

const CheckIcon = () => (
  <svg
    width="14"
    height="14"
    viewBox="0 0 14 14"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
  >
    <path
      d="M11.6667 3.5L5.25 9.91667L2.33334 7"
      stroke="white"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

function RequirementsSection({
  requirements,
  darkMode,
  variant = 'admin',
  interactive = false,
  onToggle,
}) {
  const baseClass =
    variant === 'user' ? styles.userRequirementsSection : styles.adminRequirementsSection;
  const sectionClass = interactive
    ? `${baseClass} ${styles.requirementsSectionInteractive}`
    : baseClass;
  const requirementList = REQUIREMENT_ITEMS.map(({ id, label }) => ({
    id,
    label,
    satisfied: !!requirements[id],
  }));

  return (
    <div className={sectionClass}>
      <h3 className={styles.requirementsTitle}>Requirements Status</h3>
      <div className={styles.requirementsList}>
        {requirementList.map(req => (
          <div key={req.id} className={styles.requirementItem}>
            <label className={styles.requirementCheckbox}>
              <input
                type="checkbox"
                className={styles.requirementCheckboxInput}
                checked={req.satisfied}
                onChange={interactive && onToggle ? () => onToggle(req.id) : undefined}
                disabled={!interactive}
              />
              <span
                className={`${styles.requirementCheckboxCustom} ${
                  req.satisfied ? styles.checked : ''
                }`}
              >
                {req.satisfied && <CheckIcon />}
              </span>
              <span style={{ color: darkMode ? '#ffffff' : undefined }}>{req.label}</span>
            </label>
          </div>
        ))}
      </div>
    </div>
  );
}
RequirementsSection.propTypes = {
  requirements: requirementsPropType.isRequired,
  darkMode: PropTypes.bool,
  variant: PropTypes.oneOf(['admin', 'user']),
  interactive: PropTypes.bool,
  onToggle: PropTypes.func,
};
RequirementsSection.defaultProps = {
  darkMode: false,
  variant: 'admin',
  interactive: false,
  onToggle: undefined,
};

export default JobApplicationForm;

/* const validateEmail = email => {
    if (!email.trim()) return 'Email is required.';

    if (!email.includes('@') || !email.includes('.')) {
      return 'Please enter a valid email address.';
    }

    return '';
  };

  const validatePhone = phone => {
    if (!phone.trim()) return 'Phone number is required.';
    try {
      const phoneNumber = parsePhoneNumberFromString(phone);
      if (!phoneNumber?.isPossible()) {
        return 'Please enter a valid phone number format (e.g., +1 213-456-7890).';
      }
    } catch {
      return 'Invalid phone number format.';
    }
    return '';
  };

  const validateLocation = value => {
    if (!value.trim()) return 'Location is required.';
    if (!/^[a-zA-Z\s,.-]{3,}$/.test(value)) {
      return 'Please enter a valid location (e.g., City, Country).';
    }
    return '';
  };

  const validateTimeZone = tz => {
    if (!tz) return 'Time zone is required.';
    return '';
  };

  const validateAllFields = () => {
    const newErrors = {};

    const emailError = validateEmail(applicantEmail);
    if (emailError) newErrors.email = emailError;

    const phoneError = validatePhone(phone);
    if (phoneError) newErrors.phone = phoneError;

    const locationError = validateLocation(location);
    if (locationError) newErrors.location = locationError;

    const tzError = validateTimeZone(timeZone);
    if (tzError) newErrors.timeZone = tzError;

    if (!firstName.trim()) {
      newErrors.firstName = 'First name is required.';
    }

    if (!lastName.trim()) {
      newErrors.lastName = 'Last name is required.';
    }

    return newErrors;
  };

  const visibleQuestions = useMemo(() => {
    const seen = new Set(); */
