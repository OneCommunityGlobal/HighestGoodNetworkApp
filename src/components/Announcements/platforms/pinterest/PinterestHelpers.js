import axios from 'axios';
import { ENDPOINTS } from '../../../../utils/URL';
// ─── Pinterest field constants ─────────────────────────────────────────────────
export const PIN_TITLE_MIN = 2;
export const PIN_TITLE_MAX = 100;
export const PIN_DESC_MAX = 500;
export const PIN_NOTE_MAX = 500; // alt text cap

// ─── String sanitizers ─────────────────────────────────────────────────────────

/**
 * Strips characters disallowed in Pinterest board names.
 * Allows letters, digits, spaces, hyphens, and ampersands.
 */
export function sanitizeBoardName(raw) {
  return raw.replace(/[^a-zA-Z0-9 \-&]/g, '').slice(0, 50);
}

// ─── Preview builder ───────────────────────────────────────────────────────────

/**
 * Builds a plain-text preview block for a Pinterest pin.
 */
export function buildPinPreview({ title, link, board, tag, description, alt }) {
  const lines = [];
  if (title?.trim()) lines.push(`📌 Title: ${title.trim()}`);
  if (board?.trim()) lines.push(`📋 Board: ${board.trim()}`);
  if (link?.trim()) lines.push(`🔗 Link: ${link.trim()}`);
  if (tag?.trim()) lines.push(`🏷️ Tag: ${tag.trim()}`);
  if (description?.trim()) lines.push(`\n📝 Description:\n${description.trim()}`);
  if (alt?.trim()) lines.push(`\n♿ Alt text: ${alt.trim()}`);
  return lines.join('\n');
}

// ─── Date / time formatters ────────────────────────────────────────────────────

/** Returns a local date string in YYYY-MM-DD format. */
export function formatPinDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Returns a local time string in HH:MM format. */
export function formatPinTime(dateObj) {
  const h = String(dateObj.getHours()).padStart(2, '0');
  const min = String(dateObj.getMinutes()).padStart(2, '0');
  return `${h}:${min}`;
}

/** Returns a human-readable "Month D, YYYY at HH:MM" string. */
export function formatPinDisplayDateTime(dateStr, timeStr) {
  if (!dateStr) return 'No date set';
  const [year, month, day] = dateStr.split('-').map(Number);
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  const base = `${months[month - 1]} ${day}, ${year}`;
  return timeStr ? `${base} at ${timeStr}` : base;
}

// ─── Schedule clamping ─────────────────────────────────────────────────────────

/**
 * Ensures the given date+time combo is not in the past.
 * Returns a { date, time } object clamped to now if necessary.
 */
export function clampPinScheduleDateTime(dateStr, timeStr) {
  const now = new Date();
  const todayStr = formatPinDate(now);
  const currentTimeStr = formatPinTime(now);

  let clampedDate = dateStr;
  let clampedTime = timeStr;

  if (dateStr < todayStr) {
    clampedDate = todayStr;
    clampedTime = currentTimeStr;
  } else if (dateStr === todayStr && timeStr < currentTimeStr) {
    clampedTime = currentTimeStr;
  }

  return { date: clampedDate, time: clampedTime };
}

// ─── ID generator ─────────────────────────────────────────────────────────────

/** Generates a unique pin queue entry ID. */
export function generatePinId() {
  return `pin_${Date.now()}_${crypto.randomUUID()}`;
}

// ─── Tag suggestions ───────────────────────────────────────────────────────────

const PIN_KEYWORD_MAPS = {
  diy: ['DIY', 'Handmade', 'Craft'],
  recipe: ['Recipe', 'Food', 'Cooking'],
  travel: ['Travel', 'Wanderlust', 'Adventure'],
  fashion: ['Fashion', 'Style', 'Outfit'],
  decor: ['Home Decor', 'Interior Design', 'Aesthetic'],
  fitness: ['Fitness', 'Workout', 'Health'],
  garden: ['Garden', 'Plants', 'Nature'],
  beauty: ['Beauty', 'Skincare', 'Makeup'],
  tech: ['Technology', 'Gadgets', 'Innovation'],
  art: ['Art', 'Creative', 'Design'],
  business: ['Business', 'Entrepreneurship', 'Marketing'],
  kids: ['Parenting', 'Kids', 'Family'],
};

/**
 * Returns up to 5 tag suggestions derived from pin title, description, and board.
 */
export function extractTagSuggestions(title = '', description = '', board = '') {
  const combined = `${title} ${description} ${board}`.toLowerCase();
  const found = [];
  for (const [keyword, tags] of Object.entries(PIN_KEYWORD_MAPS)) {
    if (combined.includes(keyword)) found.push(...tags);
    if (found.length >= 5) break;
  }
  return [...new Set(found)].slice(0, 5);
}

// ─── Style helpers ─────────────────────────────────────────────────────────────

/** Returns inline style for top-card action row. */
export function pinTopCardActions() {
  return { display: 'flex', gap: '8px', marginTop: '12px', flexWrap: 'wrap' };
}

/** Returns inline styles for a button variant. */
export function pinButtonStyle(variant, isDark) {
  const base = {
    padding: '7px 14px',
    borderRadius: '6px',
    fontSize: '13px',
    fontWeight: 500,
    cursor: 'pointer',
    border: 'none',
    transition: 'opacity 0.15s',
  };

  if (variant === 'primary') {
    return { ...base, background: '#e60023', color: '#fff' };
  }
  if (variant === 'outline') {
    return {
      ...base,
      background: 'transparent',
      border: isDark ? '1px solid #555' : '1px solid #ccc',
      color: isDark ? '#e5e7eb' : '#374151',
    };
  }
  // ghost
  return {
    ...base,
    background: isDark ? '#1f2937' : '#f3f4f6',
    color: isDark ? '#d1d5db' : '#374151',
  };
}

/** Inline style for the field action button row. */
export const pinFieldRow = {
  display: 'flex',
  gap: '6px',
  marginTop: '10px',
  flexWrap: 'wrap',
};

// ─── Backend API helpers ───────────────────────────────────────────────────────

const base = ENDPOINTS.APIEndpoint() + '/social/pinterest';
function pinBody({
  pinTitle: title,
  pinDescription: description,
  boardName,
  destinationLink,
  altCaption,
  pinTag,
  imageUrl,
}) {
  return {
    title,
    description,
    boardName,
    destinationLink,
    altCaption,
    pinTag,
    imgType: imageUrl?.startsWith('data:') ? 'FILE' : 'URL',
    mediaItems: imageUrl?.startsWith('data:') ? imageUrl : { url: imageUrl },
  };
}
export async function connectPinterest() {
  const { data } = await axios.post(base + '/auth');
  window.location.assign(data.url);
}
export const publishPinNow = pin => axios.post(base + '/createPin', pinBody(pin));
export function savePinToBackend(pin) {
  const local = pin.scheduledDate + 'T' + pin.scheduledTime;
  const date = new Date(local);
  if (
    Number.isNaN(date.getTime()) ||
    date.getTime() <= Date.now() ||
    formatPinDate(date) + 'T' + formatPinTime(date) !== local
  )
    throw new Error('Choose a valid future time in your local time zone.');
  const body = { ...pinBody(pin), scheduledTime: date.toISOString() };
  return pin.id
    ? axios.put(base + '/schedule/' + pin.id, body)
    : axios.post(base + '/schedule', body);
}
export async function fetchSavedPins() {
  const { data } = await axios.get(base + '/schedule');
  return data.map(entry => {
    const post = JSON.parse(entry.postData);
    const date = new Date(entry.scheduledTime);
    const tag = entry.pinTag || '';
    const description = tag
      ? post.description.slice(0, -tag.length).trimEnd()
      : post.description || '';
    const board = entry.boardName || 'OneCommunity';
    return {
      id: entry._id,
      status: entry.status || 'pending',
      pinTitle: post.title,
      pinDescription: description,
      boardName: board,
      pinTag: tag,
      destinationLink: post.link || '',
      altCaption: post.alt_text || '',
      lastError: entry.lastError,
      imageUrl:
        post.media_source?.source_type === 'image_base64'
          ? 'data:' + post.media_source.content_type + ';base64,' + post.media_source.data
          : post.media_source?.url || '',
      scheduledDate: formatPinDate(date),
      scheduledTime: formatPinTime(date),
      draftText: buildPinPreview({
        title: post.title,
        description,
        board,
        tag,
        link: post.link,
        alt: post.alt_text,
      }),
    };
  });
}
export const publishSavedPin = id => axios.post(base + '/schedule/' + id + '/publish');
export const deletePinFromBackend = id => axios.delete(base + '/schedule/' + id);

export const loadGuidance = () => axios.get(base + '/guidance');
export const saveGuidance = text => axios.put(base + '/guidance', { text });

export const loadFailures = () => axios.get(base + '/failures');
