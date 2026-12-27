import moment from 'moment-timezone';

/** Per-file upload cap; must match the server limit on POST /jobforms/:formId/responses. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const COMMON_TIME_ZONES = [
  'Pacific/Honolulu',
  'America/Anchorage',
  'America/Los_Angeles',
  'America/Phoenix',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Halifax',
  'Europe/London',
  'Europe/Paris',
  'Asia/Kolkata',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Australia/Sydney',
];

/** Current IANA zones only (per country), which leaves out outdated aliases like Africa/Asmera. */
function getCurrentTimeZoneNames() {
  const countries = typeof moment.tz.countries === 'function' ? moment.tz.countries() : [];
  const zones = new Set(countries.flatMap(code => moment.tz.zonesForCountry(code) || []));
  if (zones.size === 0) return moment.tz.names().filter(name => name.includes('/'));
  zones.add('UTC');
  return [...zones];
}

/** "America/Chicago" -> "(UTC-06:00) Chicago — America" */
export function formatTimeZoneLabel(zone) {
  const offset = moment.tz(zone).format('Z');
  const parts = zone.split('/');
  const city = parts[parts.length - 1].replaceAll('_', ' ');
  return parts.length > 1 ? `(UTC${offset}) ${city} — ${parts[0]}` : `(UTC${offset}) ${city}`;
}

/** Common zones plus all current zones, each sorted by UTC offset. */
export function getTimeZoneOptions() {
  const toOption = zone => ({
    value: zone,
    label: formatTimeZoneLabel(zone),
    offset: moment.tz(zone).utcOffset(),
  });
  const byOffset = (a, b) => a.offset - b.offset || a.label.localeCompare(b.label);

  const commonZones = COMMON_TIME_ZONES.filter(zone => moment.tz.zone(zone));
  const commonSet = new Set(commonZones);

  return {
    common: commonZones.map(toOption).sort(byOffset),
    // Leave common zones out of the main list so no zone appears twice
    all: getCurrentTimeZoneNames()
      .filter(zone => !commonSet.has(zone))
      .map(toOption)
      .sort(byOffset),
  };
}

export const TIME_ZONE_OPTIONS = getTimeZoneOptions();

export const INVALID_WEBSITE_MESSAGE =
  'Please enter a valid website or social media link (e.g., linkedin.com/in/yourname).';

/** Optional field: empty is fine; otherwise it must look like a web address. */
export function validateWebsiteSocial(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  if (trimmed.length > 200 || /\s/.test(trimmed)) return INVALID_WEBSITE_MESSAGE;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const { hostname } = new URL(withProtocol);
    // Needs a real domain such as linkedin.com or www.example.org
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(hostname)) {
      return INVALID_WEBSITE_MESSAGE;
    }
  } catch {
    return INVALID_WEBSITE_MESSAGE;
  }
  return '';
}

/** Returns a readable error for a file over the upload cap, or '' when it is fine. */
export function getUploadSizeError(file) {
  if (file && file.size > MAX_UPLOAD_BYTES) return 'File too large, max 5 MB.';
  return '';
}

/** Resume/CV prompts are handled by the dedicated resume upload, not the question list. */
export function isResumeQuestion(question) {
  const label = String(question?.label || question?.questionText || '').toLowerCase();
  // Unicode-aware word boundaries: `\b` is ASCII-only, so it never matched "résumé".
  return /(^|[^\p{L}\p{N}_])(resume|résumé|curriculum\s*vitae|cv)(?=$|[^\p{L}\p{N}_])/u.test(label);
}

/** Detect file-upload prompts without treating "document" used as a verb as an upload. */
export function isJobApplicationFileUploadQuestion(question) {
  const label = String(question?.label || question?.questionText || '').toLowerCase();

  if (isResumeQuestion(question)) return false;

  const questionType = String(question?.questionType || question?.type || '').toLowerCase();
  if (['file', 'upload', 'document', 'attachment'].includes(questionType)) return true;

  if (/\b(work\s*sample|portfolio|writing\s*sample)\b/.test(label)) return false;
  if (/\b(upload|attach|file)\b/.test(label)) return true;

  return (
    /^documents?\b(?:\s*(?:\([^)]*\)|[-–—:;,.!*]))*\s*$/.test(label.trim()) ||
    /\b(first|second|third|additional|supporting|supplemental|other|required|optional)\s+documents?\b(?:\s*(?:\([^)]*\)|[-–—:;,.!*]))*\s*$/.test(
      label.trim(),
    )
  );
}
