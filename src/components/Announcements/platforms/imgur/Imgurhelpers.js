import axios from 'axios';

// ─── Constants ───────────────────────────────────────────────────────────────

export const TITLE_MIN = 3;
export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 500;
export const TAGS_MAX = 100;
export const MAX_IMAGES = 10;
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10MB per image

// ─── API Endpoints ───────────────────────────────────────────────────────────

const APIEndpoint = process.env.REACT_APP_APIENDPOINT || 'http://localhost:4500/api';

export const IMGUR_ENDPOINTS = {
  POST_IMAGE: `${APIEndpoint}/imgur/post`,
  GET_SCHEDULED_POSTS: `${APIEndpoint}/imgur/posts`,
  DELETE_SCHEDULED_POST: postId => `${APIEndpoint}/imgur/posts/${postId}`,
  UPDATE_SCHEDULED_POST: postId => `${APIEndpoint}/imgur/posts/${postId}`,
};

// ─── Validation Helpers ──────────────────────────────────────────────────────

/**
 * Validates image file against size and type constraints
 *
 * @param {File} file File to validate
 * @returns {Object} { isValid, error }
 */
export const validateImageFile = file => {
  if (!file) {
    return { isValid: false, error: 'No file selected' };
  }

  // Check file type
  if (!file.type.startsWith('image/')) {
    return { isValid: false, error: 'File must be an image' };
  }

  // Check file size
  if (file.size > MAX_IMAGE_SIZE) {
    return {
      isValid: false,
      error: `Image size must be less than ${MAX_IMAGE_SIZE / 1024 / 1024}MB`,
    };
  }

  return { isValid: true, error: null };
};

/**
 * Validates title field
 *
 * @param {string} title Title text
 * @returns {Object} { isValid, error }
 */
export const validateTitle = title => {
  const trimmed = (title || '').trim();

  if (trimmed.length === 0) {
    return { isValid: false, error: 'Title is required' };
  }

  if (trimmed.length < TITLE_MIN) {
    return { isValid: false, error: `Title must be at least ${TITLE_MIN} characters` };
  }

  if (trimmed.length > TITLE_MAX) {
    return { isValid: false, error: `Title must not exceed ${TITLE_MAX} characters` };
  }

  return { isValid: true, error: null };
};

/**
 * Validates description field
 *
 * @param {string} description Description text
 * @returns {Object} { isValid, error }
 */
export const validateDescription = description => {
  const trimmed = (description || '').trim();

  if (trimmed.length > DESCRIPTION_MAX) {
    return {
      isValid: false,
      error: `Description must not exceed ${DESCRIPTION_MAX} characters`,
    };
  }

  return { isValid: true, error: null };
};

/**
 * Validates tags field
 *
 * @param {string} tags Comma-separated tags
 * @returns {Object} { isValid, error }
 */
export const validateTags = tags => {
  const trimmed = (tags || '').trim();

  if (trimmed.length > TAGS_MAX) {
    return { isValid: false, error: `Tags must not exceed ${TAGS_MAX} characters` };
  }

  return { isValid: true, error: null };
};

// ─── API Helper Functions ────────────────────────────────────────────────────

const TIMEZONE_OFFSET_REGEX = /(?:Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Extract a user-facing error message from an Axios/API error
 *
 * @param {Error} error Error object from axios or runtime
 * @param {string} fallbackMessage Fallback message if none present
 * @returns {string} Error message
 */
export const extractApiErrorMessage = (error, fallbackMessage) => {
  const responseData = error?.response?.data;

  if (typeof responseData === 'string' && responseData.trim()) {
    return responseData.trim();
  }

  if (responseData && typeof responseData === 'object') {
    if (typeof responseData.message === 'string' && responseData.message.trim()) {
      return responseData.message.trim();
    }
    if (typeof responseData.error === 'string' && responseData.error.trim()) {
      return responseData.error.trim();
    }
  }

  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message.trim();
  }

  return fallbackMessage;
};

/**
 * Build an ISO 8601 timestamp string (with timezone info) from local date and time strings
 *
 * @param {string} date Date string (YYYY-MM-DD) or ISO string with timezone offset
 * @param {string} [time] Time string (HH:mm)
 * @returns {string} ISO string (e.g. 2026-12-20T19:30:00.000Z) or empty string if invalid
 */
export const buildScheduleTimeIso = (date, time) => {
  if (typeof date === 'string' && TIMEZONE_OFFSET_REGEX.test(date.trim())) {
    const parsedIso = new Date(date.trim());
    return Number.isNaN(parsedIso.getTime()) ? '' : parsedIso.toISOString();
  }

  if (!date || !time) {
    return '';
  }

  const localDateTime = new Date(`${date}T${time}:00`);
  if (Number.isNaN(localDateTime.getTime())) {
    return '';
  }

  return localDateTime.toISOString();
};

/**
 * Get Bearer token from localStorage (fallback to sessionStorage)
 *
 * @returns {string|null} Bearer token or null
 */
export const getAuthToken = () => {
  try {
    return localStorage.getItem('token') || sessionStorage.getItem('token') || null;
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error retrieving auth token:', error);
    return null;
  }
};

/**
 * Get axios config with Bearer token authorization
 *
 * @returns {Object} Axios config object
 */
export const getAuthConfig = () => {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return { headers };
};

/**
 * Post image to Imgur (immediate or scheduled)
 *
 * @param {Object} payload Post data
 * @returns {Promise<Object>} Response from API
 */
export const postToImgur = async payload => {
  const isScheduled = Boolean(
    payload.scheduleTime || (payload.scheduledDate && payload.scheduledTime),
  );
  const failureFallback = isScheduled ? 'Failed to schedule post' : 'Failed to post to Imgur';
  const successFallback = isScheduled ? 'Post scheduled successfully' : 'Post created successfully';

  try {
    const formData = new FormData();
    formData.append('title', payload.title);
    formData.append('description', payload.description || '');
    formData.append('topic', payload.topic || '');
    formData.append('tags', payload.tags || '');

    if (payload.image instanceof File) {
      formData.append('image', payload.image);
    } else if (typeof payload.image === 'string') {
      formData.append('imageBase64', payload.image);
    }

    const scheduleTimeIso = payload.scheduleTime
      ? buildScheduleTimeIso(payload.scheduleTime)
      : buildScheduleTimeIso(payload.scheduledDate, payload.scheduledTime);

    if (scheduleTimeIso) {
      formData.append('scheduleTime', scheduleTimeIso);
    }

    const token = getAuthToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    const response = await axios.post(IMGUR_ENDPOINTS.POST_IMAGE, formData, { headers });

    if (response.data?.success === false) {
      return {
        success: false,
        error: response.data.message || response.data.error || failureFallback,
      };
    }

    return {
      success: true,
      data: response.data,
      message: response.data?.message || successFallback,
    };
  } catch (error) {
    return {
      success: false,
      error: extractApiErrorMessage(error, failureFallback),
    };
  }
};

/**
 * Fetch scheduled posts from Imgur
 *
 * @returns {Promise<Object>} Response with scheduled posts
 */
export const fetchScheduledPosts = async () => {
  try {
    const config = getAuthConfig();
    const response = await axios.get(IMGUR_ENDPOINTS.GET_SCHEDULED_POSTS, config);

    if (response.data?.success === false) {
      return {
        success: false,
        data: [],
        error: response.data.message || response.data.error || 'Failed to fetch scheduled posts',
      };
    }

    let posts = [];
    if (Array.isArray(response.data?.scheduledPosts)) {
      posts = response.data.scheduledPosts;
    } else if (Array.isArray(response.data?.posts)) {
      posts = response.data.posts;
    }

    return {
      success: true,
      data: posts,
      message: response.data?.message || 'Posts fetched successfully',
    };
  } catch (error) {
    return {
      success: false,
      data: [],
      error: extractApiErrorMessage(error, 'Failed to fetch scheduled posts'),
    };
  }
};

/**
 * Delete a scheduled post
 *
 * @param {string} postId Post ID to delete
 * @returns {Promise<Object>} Response from API
 */
export const deleteScheduledPost = async postId => {
  try {
    const config = getAuthConfig();
    const response = await axios.delete(IMGUR_ENDPOINTS.DELETE_SCHEDULED_POST(postId), config);

    if (response.data?.success === false) {
      return {
        success: false,
        error: response.data.message || response.data.error || 'Failed to delete scheduled post',
      };
    }

    return {
      success: true,
      data: response.data,
      message: response.data?.message || 'Post deleted successfully',
    };
  } catch (error) {
    return {
      success: false,
      error: extractApiErrorMessage(error, 'Failed to delete scheduled post'),
    };
  }
};

/**
 * Update a scheduled post
 *
 * @param {string} postId Post ID to update
 * @param {Object} updates Fields to update
 * @returns {Promise<Object>} Response from API
 */
export const updateScheduledPost = async (postId, updates) => {
  try {
    const config = getAuthConfig();
    const requestBody = { ...updates };

    if (requestBody.scheduleTime) {
      requestBody.scheduleTime = buildScheduleTimeIso(requestBody.scheduleTime);
    } else if (requestBody.scheduledDate && requestBody.scheduledTime) {
      requestBody.scheduleTime = buildScheduleTimeIso(
        requestBody.scheduledDate,
        requestBody.scheduledTime,
      );
      delete requestBody.scheduledDate;
      delete requestBody.scheduledTime;
    }

    const response = await axios.put(
      IMGUR_ENDPOINTS.UPDATE_SCHEDULED_POST(postId),
      requestBody,
      config,
    );

    if (response.data?.success === false) {
      return {
        success: false,
        error: response.data.message || response.data.error || 'Failed to update scheduled post',
      };
    }

    return {
      success: true,
      data: response.data,
      message: response.data?.message || 'Post updated successfully',
    };
  } catch (error) {
    return {
      success: false,
      error: extractApiErrorMessage(error, 'Failed to update scheduled post'),
    };
  }
};

// ─── Date/Time Formatting Helpers ────────────────────────────────────────────

/**
 * Format current date to YYYY-MM-DD
 *
 * @param {Date} date Date object
 * @returns {string} Formatted date
 */
export const formatLocalDate = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Format current time to HH:mm
 *
 * @param {Date} date Date object
 * @returns {string} Formatted time
 */
export const formatLocalTime = (date = new Date()) => {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
};

/**
 * Format display date/time string in the user's local timezone.
 * Supports either an ISO timestamp string in `time` (or `date`), or separate local date + HH:mm strings.
 *
 * @param {string} date Date string (YYYY-MM-DD) or ISO timestamp
 * @param {string} [time] Time string (HH:mm) or ISO timestamp
 * @returns {string} Formatted display string in local timezone
 */
export const formatDisplayDateTime = (date, time) => {
  let dateObj = null;

  if (typeof time === 'string' && time.includes('T')) {
    dateObj = new Date(time);
  } else if (typeof date === 'string' && date.includes('T')) {
    dateObj = new Date(date);
  } else if (date && time) {
    dateObj = new Date(`${date}T${time}:00`);
  } else {
    return '';
  }

  if (Number.isNaN(dateObj.getTime())) {
    return [date, time].filter(Boolean).join(' ');
  }

  return dateObj.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

/**
 * Clamp scheduled date/time to minimum (now + 1 hour)
 *
 * @param {string} date Date string (YYYY-MM-DD)
 * @param {string} time Time string (HH:mm)
 * @returns {Object} { date, time } clamped to valid range
 */
export const clampScheduleDateTime = (date, time) => {
  const now = new Date();
  const minDate = new Date(now.getTime() + 60 * 60 * 1000); // 1 hour from now

  let scheduleDate = new Date(`${date}T${time}:00`);

  if (scheduleDate < minDate) {
    scheduleDate = minDate;
  }

  return {
    date: formatLocalDate(scheduleDate),
    time: formatLocalTime(scheduleDate),
  };
};

/**
 * Get minimum date for scheduling (today's date)
 *
 * @returns {string} Formatted date (YYYY-MM-DD)
 */
export const getMinScheduleDate = () => formatLocalDate(new Date());

/**
 * Get minimum time for scheduling (current time)
 *
 * @returns {string} Formatted time (HH:mm)
 */
export const getMinScheduleTime = () => formatLocalTime(new Date());

// ─── UI Helper Functions ─────────────────────────────────────────────────────

/**
 * Get button style based on variant and dark mode
 *
 * @param {string} variant Button variant: 'primary', 'secondary', 'ghost', 'danger'
 * @param {boolean} darkMode Dark mode enabled
 * @returns {Object} Style object
 */
export const buttonStyle = (variant = 'primary', darkMode = false) => {
  const baseStyle = {
    padding: '0.5rem 1rem',
    borderRadius: '0.375rem',
    border: 'none',
    cursor: 'pointer',
    fontWeight: '500',
    fontSize: '0.875rem',
    transition: 'all 0.2s ease',
  };

  const variants = {
    primary: {
      ...baseStyle,
      background: darkMode ? '#1f4d8f' : '#2563eb',
      color: '#fff',
    },
    secondary: {
      ...baseStyle,
      background: darkMode ? '#374151' : '#d1d5db',
      color: darkMode ? '#fff' : '#111827',
    },
    ghost: {
      ...baseStyle,
      background: 'transparent',
      border: `1px solid ${darkMode ? '#4b5563' : '#d1d5db'}`,
      color: darkMode ? '#e5e7eb' : '#374151',
    },
    danger: {
      ...baseStyle,
      background: darkMode ? '#7f1d1d' : '#fecaca',
      color: darkMode ? '#fca5a5' : '#991b1b',
    },
  };

  return variants[variant] || variants.primary;
};

/**
 * Get field container style
 *
 * @param {boolean} darkMode Dark mode enabled
 * @returns {Object} Style object
 */
export const fieldContainerStyle = (darkMode = false) => ({
  marginBottom: '1rem',
  display: 'flex',
  flexDirection: 'column',
  gap: '0.25rem',
});

/**
 * Get field label style
 *
 * @param {boolean} darkMode Dark mode enabled
 * @returns {Object} Style object
 */
export const fieldLabelStyle = (darkMode = false) => {
  const textColor = darkMode ? '#e5e7eb' : '#374151';
  return {
    fontSize: '0.875rem',
    fontWeight: '600',
    color: textColor,
  };
};

/**
 * Get field input style
 *
 * @param {boolean} darkMode Dark mode enabled
 * @param {boolean} hasError Has error
 * @returns {Object} Style object
 */
export const fieldInputStyle = (darkMode = false, hasError = false) => {
  let borderColor = darkMode ? '#4b5563' : '#d1d5db';
  if (hasError) {
    borderColor = '#ef4444';
  }

  const bgColor = darkMode ? '#1f2937' : '#fff';
  const textColor = darkMode ? '#e5e7eb' : '#111827';

  return {
    padding: '0.5rem 0.75rem',
    borderRadius: '0.375rem',
    border: `1px solid ${borderColor}`,
    backgroundColor: bgColor,
    color: textColor,
    fontFamily: 'inherit',
    fontSize: '0.875rem',
    transition: 'all 0.2s ease',
  };
};

/**
 * Get card container style
 *
 * @param {boolean} darkMode Dark mode enabled
 * @returns {Object} Style object
 */
export const cardStyle = (darkMode = false) => {
  const borderColor = darkMode ? '#374151' : '#e5e7eb';
  const bgColor = darkMode ? '#111827' : '#f9fafb';
  return {
    padding: '1rem',
    borderRadius: '0.5rem',
    border: `1px solid ${borderColor}`,
    backgroundColor: bgColor,
  };
};

// ─── Topic/Category helpers ──────────────────────────────────────────────────

export const IMGUR_TOPICS = [
  'General',
  'Technology',
  'Science',
  'Art',
  'Photography',
  'Humor',
  'Gaming',
  'Sports',
  'Music',
  'Travel',
  'Food',
  'DIY',
  'Fashion',
  'Education',
  'Other',
];
