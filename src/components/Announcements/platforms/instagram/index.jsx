import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import classNames from 'classnames';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';

import styles from './Instagram.module.css';
import {
  CAPTION_MAX,
  HASHTAG_MAX_COUNT,
  sanitizeHashtag,
  buildPreview,
  buildCaptionForClipboard,
  parseHashtags,
  formatLocalDate,
  formatLocalTime,
  formatDisplayDateTime,
  clampScheduleDateTime,
  extractHashtagSuggestions,
  topCardActions,
  buttonStyle,
  fieldActionRow,
} from './Instagramhelpers';

import { ENDPOINTS } from '~/utils/URL';

const API_BASE = ENDPOINTS.APIEndpoint();

// ─── InstagramScheduleField sub-component ────────────────────────────────────

function InstagramScheduleField({
  id,
  type,
  label,
  value,
  min,
  onChange,
  attemptedSave,
  errorText,
}) {
  const isFieldInvalid = attemptedSave && !value;
  return (
    <div className={styles['instagram-scheduler__field']}>
      <label htmlFor={id}>
        {label} <span className={styles['instagram-field__required']}>*</span>
      </label>
      <input
        id={id}
        type={type}
        value={value}
        min={min}
        onChange={onChange}
        className={classNames(styles['instagram-field__input'], {
          [styles['instagram-field__input--invalid']]: isFieldInvalid,
        })}
        aria-invalid={isFieldInvalid}
      />
      {isFieldInvalid && <p className={styles['instagram-field__error']}>{errorText}</p>}
    </div>
  );
}

InstagramScheduleField.propTypes = {
  id: PropTypes.string.isRequired,
  type: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  min: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  attemptedSave: PropTypes.bool.isRequired,
  errorText: PropTypes.string.isRequired,
};

// ─── InstagramPostMedia sub-component ─────────────────────────────────────────
// Renders a post's media thumbnail (if any) plus its caption excerpt. Used by
// both the scheduled-posts queue and the post-history list below.

function InstagramPostMedia({ mediaUrl, mediaType, captionPreview }) {
  const [failed, setFailed] = useState(false);

  return (
    <>
      {mediaUrl && !failed && (
        <div className={styles['instagram-saved__media']}>
          {mediaType === 'VIDEO' ? (
            // eslint-disable-next-line jsx-a11y/media-has-caption -- history
            // preview of already-published media; no caption track available
            <video
              src={mediaUrl}
              className={styles['instagram-saved__thumbnail']}
              controls
              muted
              playsInline
              onError={() => setFailed(true)}
            />
          ) : (
            <img
              src={mediaUrl}
              alt="Instagram post media"
              className={styles['instagram-saved__thumbnail']}
              onError={() => setFailed(true)}
            />
          )}
        </div>
      )}
      {mediaUrl && failed && (
        <p className={styles['instagram-saved__error']}>
          Media failed to load — link may be expired.
        </p>
      )}
      <p className={styles['instagram-saved__excerpt']}>{captionPreview}</p>
    </>
  );
}

InstagramPostMedia.propTypes = {
  mediaUrl: PropTypes.string,
  mediaType: PropTypes.string,
  captionPreview: PropTypes.string.isRequired,
};

InstagramPostMedia.defaultProps = {
  mediaUrl: null,
  mediaType: null,
};

// The scheduler counts the initial publish as the first attempt.
const MAX_ATTEMPTS = 3;
const canRetry = post => post.status === 'failed' && (post.attempts ?? 0) < MAX_ATTEMPTS;

const STATUS_LABEL = {
  review: 'Needs Review',
  scheduled: 'Scheduled',
  publishing: 'Publishing…',
  failed: 'Failed',
  published: 'Published',
};

// ─── ScheduledPostItem sub-component ──────────────────────────────────────────

function getScheduledCaptionPreview(post) {
  const text = post.caption || '';
  if (!text) return 'No content captured.';
  return text.length > 140 ? `${text.slice(0, 140).trim()}...` : text;
}

function ScheduledPostItem({ post, darkMode, isEditing, onEdit, onRetry, onDelete }) {
  const captionPreview = getScheduledCaptionPreview(post);

  return (
    <article
      className={classNames(styles['instagram-saved__item'], {
        [styles['instagram-saved__item--active']]: isEditing,
      })}
    >
      <div className={styles['instagram-saved__header']}>
        <h4 className={styles['instagram-saved__title']}>
          {STATUS_LABEL[post.status] || post.status}
        </h4>
        <span className={styles['instagram-saved__meta']}>
          {formatDisplayDateTime(
            formatLocalDate(new Date(post.scheduledTime)),
            formatLocalTime(new Date(post.scheduledTime)),
          )}
        </span>
      </div>
      <InstagramPostMedia
        mediaUrl={post.mediaUrl}
        mediaType={post.mediaType}
        captionPreview={captionPreview}
      />
      {post.status === 'failed' && post.lastError && (
        <p className={styles['instagram-field__error']}>{post.lastError}</p>
      )}
      {post.attempts != null && (
        <span className={styles['instagram-saved__meta']}>
          Publishing attempts: {post.attempts} of {MAX_ATTEMPTS}
        </span>
      )}
      {post.status === 'review' && (
        <div role="note" className={styles['instagram-saved__warning']}>
          We couldn’t confirm whether this post was published. Check Instagram before posting again
          to avoid a duplicate.
        </div>
      )}
      {post.status === 'failed' && !canRetry(post) && (
        <div role="note" className={styles['instagram-saved__warning']}>
          Retry limit reached. Edit and reschedule the post to start a new set of attempts.
        </div>
      )}
      <div className={styles['instagram-saved__actions']}>
        {(post.status === 'scheduled' || post.status === 'failed') && (
          <button type="button" style={buttonStyle('ghost', darkMode)} onClick={onEdit}>
            Edit
          </button>
        )}
        {post.status === 'failed' && !isEditing && (
          <button
            type="button"
            style={buttonStyle('outline', darkMode)}
            disabled={!canRetry(post)}
            onClick={onRetry}
          >
            Retry
          </button>
        )}
        {(post.status === 'scheduled' || post.status === 'failed') && (
          <button
            type="button"
            style={buttonStyle('ghost', darkMode)}
            disabled={isEditing}
            onClick={onDelete}
          >
            Delete
          </button>
        )}
      </div>
    </article>
  );
}

ScheduledPostItem.propTypes = {
  post: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    status: PropTypes.string,
    attempts: PropTypes.number,
    scheduledTime: PropTypes.string,
    caption: PropTypes.string,
    postData: PropTypes.string,
    mediaUrl: PropTypes.string,
    mediaType: PropTypes.string,
    lastError: PropTypes.string,
  }).isRequired,
  darkMode: PropTypes.bool,
  isEditing: PropTypes.bool,
  onEdit: PropTypes.func.isRequired,
  onRetry: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

ScheduledPostItem.defaultProps = {
  darkMode: false,
  isEditing: false,
};

// ─── HistoryPostItem sub-component ────────────────────────────────────────────

function HistoryPostItem({ post }) {
  const captionPreview = post.caption || 'No content captured.';

  return (
    <article className={styles['instagram-saved__item']}>
      <div className={styles['instagram-saved__header']}>
        <h4 className={styles['instagram-saved__title']}>
          {post.status === 'published' ? 'Published' : post.status}
        </h4>
        <span className={styles['instagram-saved__meta']}>
          {post.postedAt
            ? formatDisplayDateTime(
                formatLocalDate(new Date(post.postedAt)),
                formatLocalTime(new Date(post.postedAt)),
              )
            : '—'}
        </span>
      </div>
      <InstagramPostMedia
        mediaUrl={post.mediaUrl}
        mediaType={post.mediaType}
        captionPreview={captionPreview}
      />
      {post.error && <p className={styles['instagram-saved__error']}>{post.error}</p>}
      {post.permalink && (
        <a href={post.permalink} target="_blank" rel="noopener noreferrer">
          View on Instagram →
        </a>
      )}
    </article>
  );
}

HistoryPostItem.propTypes = {
  post: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    status: PropTypes.string,
    postedAt: PropTypes.string,
    caption: PropTypes.string,
    mediaUrl: PropTypes.string,
    mediaType: PropTypes.string,
    error: PropTypes.string,
    permalink: PropTypes.string,
  }).isRequired,
};

function ComposerHeader({ editing, darkMode, onReset }) {
  return (
    <section className={styles['instagram-card']}>
      <h3>{editing ? 'Edit scheduled Instagram post' : 'Instagram Auto Poster'}</h3>
      <p>
        {editing
          ? 'Edit your caption or media, then continue to confirm the schedule.'
          : 'Compose a caption and attach media, then post immediately or schedule it.'}
      </p>
      <div style={topCardActions()}>
        <button type="button" style={buttonStyle('outline', darkMode)} onClick={onReset}>
          {editing ? 'Cancel edit' : 'Clear fields'}
        </button>
      </div>
      <p className={styles['instagram-notice']}>
        Instagram requires an image or video on every post — text-only posts aren&apos;t supported
        by their API.
      </p>
    </section>
  );
}

ComposerHeader.propTypes = {
  editing: PropTypes.bool.isRequired,
  darkMode: PropTypes.bool.isRequired,
  onReset: PropTypes.func.isRequired,
};

function InstagramAutoPoster() {
  const darkMode = useSelector(state => state.theme.darkMode);

  const [caption, setCaption] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [media, setMedia] = useState(null); // { base64, preview, name, isVideo }

  const [activeSubTab, setActiveSubTab] = useState('make');
  const [readingMedia, setReadingMedia] = useState(false);
  const [queueBusy, setQueueBusy] = useState(false);
  const [isPosting, setIsPosting] = useState(false);

  const [scheduledDate, setScheduledDate] = useState(() => formatLocalDate(new Date()));
  const [scheduledTime, setScheduledTime] = useState(() => formatLocalTime(new Date()));
  const [scheduleAttemptedSave, setScheduleAttemptedSave] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState(null);

  const [scheduledPosts, setScheduledPosts] = useState([]);
  const [isLoadingScheduled, setIsLoadingScheduled] = useState(false);
  const [history, setHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const [hashtagSuggestions, setHashtagSuggestions] = useState([]);

  const subTabs = useMemo(
    () => [
      { id: 'make', label: 'Create Post' },
      { id: 'schedule', label: 'Scheduled Posts' },
      { id: 'history', label: 'Post History' },
    ],
    [],
  );

  // ─── InstagramAutoPoster ───────────────────────────────────────────────────────
  const getScheduleButtonText = () => {
    if (isPosting) return 'Saving…';
    if (editingScheduleId) return 'Update scheduled post';
    return 'Save scheduled post';
  };

  // ── Derived validation state ──────────────────────────────────────────────

  const trimmedCaption = caption.trim();
  const finalCaption = buildCaptionForClipboard({ caption, hashtags });
  const invalidTags = hashtags.split(/[\s,]+/).some(tag => tag && !sanitizeHashtag(tag));
  const tooManyTags = parseHashtags(hashtags).length > HASHTAG_MAX_COUNT;
  const captionValid = trimmedCaption.length > 0 && finalCaption.length <= CAPTION_MAX;
  const hasMedia = Boolean(media);

  const highlightCaption = caption.length > 0 && !captionValid;
  const readyToPost = captionValid && hasMedia && !invalidTags && !tooManyTags;

  const hasAnyInput = Boolean(trimmedCaption || hashtags.trim() || media);

  const preview = useMemo(() => {
    if (!hasAnyInput) return '';
    return buildPreview({ caption, hashtags });
  }, [caption, hashtags, hasAnyInput]);

  // ── Data loading ──────────────────────────────────────────────────────────

  const authHeaders = () => {
    const token = localStorage.getItem('token');
    return {
      ...(token ? { Authorization: token } : {}),
    };
  };

  const loadScheduledPosts = async () => {
    setIsLoadingScheduled(true);
    try {
      const res = await fetch(`${API_BASE}/instagram/schedule`, { headers: authHeaders() });
      if (!res.ok) throw new Error('Failed to load scheduled posts');
      setScheduledPosts(await res.json());
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsLoadingScheduled(false);
    }
  };

  const loadHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const res = await fetch(`${API_BASE}/instagram/history?limit=20`, {
        headers: authHeaders(),
      });
      if (!res.ok) throw new Error('Failed to load post history');
      setHistory(await res.json());
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    if (activeSubTab === 'schedule') {
      void loadScheduledPosts();
    } else if (activeSubTab === 'history') {
      void loadHistory();
    }
  }, [activeSubTab]);

  // ── Handlers: fields ─────────────────────────────────────────────────────

  const handleMediaUpload = e => {
    const file = e.target.files[0];
    if (!file) return;
    if (!/^image\/|^video\//.test(file.type)) {
      toast.error('Please upload an image or video file.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast.error('Media must be under 50MB.');
      return;
    }
    const reader = new FileReader();
    setReadingMedia(true);
    reader.onload = () => {
      setMedia({
        base64: reader.result, // full data URI, e.g. data:image/png;base64,...
        preview: reader.result,
        name: file.name,
        isVideo: file.type.startsWith('video'),
      });
    };
    e.target.value = '';
    reader.onloadend = () => setReadingMedia(false);
    reader.onerror = () => toast.error('Failed to read media file.');
    reader.readAsDataURL(file);
  };

  const handleRemoveMedia = () => {
    setMedia(null);
    const fileInput = document.getElementById('instagram-media-upload');
    if (fileInput) fileInput.value = '';
  };

  const handleReset = () => {
    setScheduleAttemptedSave(false);
    setCaption('');
    setHashtags('');
    handleRemoveMedia();
    setHashtagSuggestions([]);
    setEditingScheduleId(null);
  };

  const handleSuggestHashtags = () => {
    const suggestions = extractHashtagSuggestions(caption);
    setHashtagSuggestions(suggestions);
    if (suggestions.length === 0) toast.info('No hashtag suggestions found.');
  };

  const addSuggestedHashtag = tag => {
    const current = parseHashtags(hashtags);
    if (invalidTags || current.length >= HASHTAG_MAX_COUNT || current.includes(tag)) return;
    setHashtags([...current, tag].join(' '));
  };

  const copyText = async (text, label) => {
    const value = text?.trim();
    if (!value) {
      toast.warn(`Nothing to copy for ${label}.`);
      return;
    }
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied to clipboard`);
    } catch {
      toast.error(`Could not copy ${label.toLowerCase()}.`);
    }
  };
  // ── Handlers: real posting ──────────────────────────────────────────────

  const buildRequestBody = () => {
    const body = {
      caption: finalCaption,
      media: null,
      existingMediaUrl: null,
    };

    if (media?.base64) {
      // A real new upload.
      body.media = {
        base64: media.base64,
        name: media.name,
        isVideo: media.isVideo,
      };
    } else if (media?.preview) {
      body.existingMediaUrl = media.preview;
    }

    return body;
  };
  const handlePostNow = async () => {
    if (isPosting || readingMedia || editingScheduleId || !readyToPost) return;
    setIsPosting(true);

    try {
      const res = await fetch(`${API_BASE}/instagram/post`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify(buildRequestBody()),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to post to Instagram.');
      }

      toast.success('Posted to Instagram!');

      handleReset();
      void loadHistory();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsPosting(false);
    }
  };

  const now = new Date();
  const today = formatLocalDate(now);
  const currentTime = formatLocalTime(now);
  const scheduleTimeMin = scheduledDate === today ? currentTime : '00:00';

  const changeSchedule = event => {
    const { type, value } = event.target;
    if (!value) {
      if (type === 'date') setScheduledDate('');
      else setScheduledTime('');
      return;
    }
    const { date, time } = clampScheduleDateTime(
      type === 'date' ? value : scheduledDate,
      type === 'time' ? value : scheduledTime,
    );
    setScheduledDate(date);
    setScheduledTime(time);
    setScheduleAttemptedSave(false);
  };

  const handleGoToSchedule = () => {
    if (!readyToPost) return;
    setActiveSubTab('schedule');
  };

  const handleSaveSchedule = async () => {
    if (isPosting || readingMedia || invalidTags || tooManyTags) return;
    setScheduleAttemptedSave(true);

    if (!captionValid) {
      toast.error(`Caption and hashtags together must fit within ${CAPTION_MAX} characters.`);
      return;
    }

    if (!hasMedia) {
      toast.error('Instagram requires an image or video — attach media first.');
      return;
    }

    if (!scheduledDate || !scheduledTime) {
      toast.error('Choose a schedule date and time.');
      return;
    }

    const scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}`);

    if (Number.isNaN(scheduledDateTime.getTime()) || scheduledDateTime <= new Date()) {
      toast.error('Scheduled time must be in the future.');
      return;
    }

    setIsPosting(true);

    try {
      const url = API_BASE + '/instagram/schedule';
      const res = await fetch(editingScheduleId ? url + '/' + editingScheduleId : url, {
        method: editingScheduleId ? 'PATCH' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify({
          ...buildRequestBody(),
          scheduledTime: scheduledDateTime.toISOString(),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(
          data.error ||
            (editingScheduleId
              ? 'Could not update this schedule. Your draft is still available.'
              : 'Failed to schedule post.'),
        );
      }

      toast.success(editingScheduleId ? 'Scheduled post updated.' : 'Post scheduled.');

      handleReset();
      setScheduleAttemptedSave(false);
      void loadScheduledPosts();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setIsPosting(false);
    }
  };

  const handleEditSchedule = post => {
    try {
      setHashtagSuggestions([]);
      setCaption(post.caption || '');
      setHashtags('');

      if (post.mediaUrl) {
        setMedia({
          base64: null,
          preview: post.mediaUrl,
          name: 'scheduled-media',
          isVideo: post.mediaType === 'VIDEO',
        });
      } else {
        setMedia(null);
      }

      const scheduled = new Date(post.scheduledTime);
      const { date, time } = clampScheduleDateTime(
        formatLocalDate(scheduled),
        formatLocalTime(scheduled),
      );
      setScheduledDate(date);
      setScheduledTime(time);
      setEditingScheduleId(post._id);
      setActiveSubTab('make');
      setScheduleAttemptedSave(false);
      toast.info('Loaded scheduled post for editing.');
    } catch {
      toast.error('Could not load this scheduled post for editing.');
    }
  };

  const changeScheduledPost = async (post, retry) => {
    if (queueBusy || post._id === editingScheduleId) return;
    if (retry ? !canRetry(post) : !['scheduled', 'failed'].includes(post.status)) return;
    setQueueBusy(true);
    try {
      const url = API_BASE + '/instagram/schedule/' + post._id;
      const res = await fetch(retry ? url + '/retry' : url, {
        method: retry ? 'POST' : 'DELETE',
        headers: authHeaders(),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || data.detail || 'Could not update the queue.');
      }
      setScheduledPosts(posts => posts.filter(item => item._id !== post._id));
      toast.success(retry ? 'Post queued for retry.' : 'Scheduled post deleted.');
      await loadScheduledPosts();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setQueueBusy(false);
    }
  };

  const handleBackToMake = () => {
    setScheduleAttemptedSave(false);
    setActiveSubTab('make');
  };

  const handleTabClick = id => {
    if (id === 'make') {
      setScheduleAttemptedSave(false);
    }
    setActiveSubTab(id);
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <fieldset
      disabled={isPosting || queueBusy || readingMedia}
      aria-label="Instagram composer"
      className={classNames(styles['instagram-autoposter'], { [styles.dark]: darkMode })}
    >
      <div className={classNames(styles['instagram-subtabs'], { [styles.dark]: darkMode })}>
        {subTabs.map(({ id, label }) => (
          <button
            key={id}
            aria-pressed={activeSubTab === id}
            type="button"
            className={classNames(styles['instagram-subtab'], {
              [styles.active]: activeSubTab === id,
            })}
            onClick={() => handleTabClick(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {activeSubTab === 'make' && (
        <>
          <ComposerHeader
            editing={Boolean(editingScheduleId)}
            darkMode={darkMode}
            onReset={handleReset}
          />

          <div className={styles['instagram-grid']}>
            {/* Media */}
            <div className={classNames(styles['instagram-card'], styles['instagram-card--wide'])}>
              <div className={styles['instagram-field__header']}>
                <label htmlFor="instagram-media-upload">Media *</label>
                <span className={styles['instagram-field__meta']}>image or video</span>
              </div>
              <label
                htmlFor="instagram-media-upload"
                className={styles['instagram-media-dropzone']}
              >
                {media ? 'Replace media' : 'Click to attach an image or video'}
                <input
                  id="instagram-media-upload"
                  type="file"
                  accept="image/*,video/*"
                  onChange={handleMediaUpload}
                  style={{ display: 'none' }}
                />
              </label>
              {media && (
                <div className={styles['instagram-media-preview']}>
                  {media.isVideo ? (
                    // eslint-disable-next-line jsx-a11y/media-has-caption -- local preview of unpublished upload
                    <video src={media.preview} controls />
                  ) : (
                    <img src={media.preview} alt="Upload preview" />
                  )}
                  <div>
                    <button
                      type="button"
                      style={buttonStyle('ghost', darkMode)}
                      onClick={handleRemoveMedia}
                    >
                      Remove media
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Caption */}
            <div
              className={classNames(styles['instagram-card'], styles['instagram-card--wide'], {
                [styles.invalid]: highlightCaption,
              })}
            >
              <div className={styles['instagram-field__header']}>
                <label htmlFor="instagram-caption">Caption *</label>
                <span
                  className={classNames(styles['instagram-field__meta'], {
                    [styles.invalid]: highlightCaption,
                  })}
                >
                  {finalCaption.length}/{CAPTION_MAX}
                </span>
              </div>
              <textarea
                id="instagram-caption"
                value={caption}
                onChange={e => setCaption(e.target.value)}
                className={classNames(
                  styles['instagram-field__input'],
                  styles['instagram-field__textarea'],
                )}
                rows={5}
                placeholder="Write your caption…"
                maxLength={CAPTION_MAX}
              />
              {highlightCaption && (
                <p className={styles['instagram-field__error']}>
                  Caption and hashtags together must fit within {CAPTION_MAX} characters.
                </p>
              )}
              <div style={fieldActionRow}>
                <button
                  type="button"
                  style={buttonStyle('ghost', darkMode)}
                  onClick={() => copyText(caption, 'Caption')}
                >
                  Copy caption
                </button>
              </div>
            </div>

            {/* Hashtags */}
            <div
              className={classNames(styles['instagram-card'], styles['instagram-card--wide'], {
                [styles.invalid]: highlightCaption,
              })}
            >
              <div className={styles['instagram-field__header']}>
                <label htmlFor="instagram-hashtags">Hashtags</label>
                <span className={styles['instagram-field__meta']}>
                  {parseHashtags(hashtags).length}/{HASHTAG_MAX_COUNT}
                </span>
              </div>
              <input
                id="instagram-hashtags"
                type="text"
                value={hashtags}
                onChange={e => setHashtags(e.target.value)}
                className={styles['instagram-field__input']}
                placeholder="#travel #sunset #photography"
                aria-invalid={invalidTags || tooManyTags}
              />
              {(invalidTags || tooManyTags) && (
                <p role="alert" className={styles['instagram-field__error']}>
                  {tooManyTags
                    ? 'Use at most 30 unique hashtags.'
                    : 'Use letters, numbers or underscores in each hashtag.'}
                </p>
              )}
              <div style={fieldActionRow}>
                <button
                  type="button"
                  style={buttonStyle('ghost', darkMode)}
                  onClick={handleSuggestHashtags}
                >
                  Suggest hashtags
                </button>
                <button
                  type="button"
                  style={buttonStyle('ghost', darkMode)}
                  onClick={() => copyText(hashtags, 'Hashtags')}
                >
                  Copy hashtags
                </button>
              </div>
              {hashtagSuggestions.length > 0 && (
                <div className={styles['instagram-chip-row']}>
                  {hashtagSuggestions.map(tag => (
                    <button
                      key={tag}
                      type="button"
                      className={styles['instagram-chip']}
                      onClick={() => addSuggestedHashtag(tag)}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Preview */}
          <section className={styles['instagram-card']}>
            <div className={styles['instagram-preview__header']}>
              <h4>Post preview</h4>
              <div className={styles['instagram-preview__actions']}>
                <button
                  type="button"
                  style={buttonStyle('ghost', darkMode)}
                  disabled={!readyToPost}
                  onClick={handleGoToSchedule}
                >
                  {editingScheduleId ? 'Continue editing schedule' : 'Schedule this post'}
                </button>

                <button
                  type="button"
                  style={{ ...buttonStyle('primary', darkMode), opacity: readyToPost ? 1 : 0.5 }}
                  onClick={handlePostNow}
                  disabled={!readyToPost || isPosting || Boolean(editingScheduleId)}
                >
                  {isPosting ? 'Posting…' : 'Post Now'}
                </button>
              </div>
            </div>
            <pre className={styles['instagram-preview__body']}>{preview}</pre>
            {!readyToPost && (
              <p className={styles['instagram-preview__hint']}>
                Add a caption and attach media to enable posting.
              </p>
            )}
          </section>
        </>
      )}

      {activeSubTab === 'schedule' && (
        <div className={styles['instagram-scheduler__grid']}>
          <section
            className={classNames(styles['instagram-card'], styles['instagram-card--scheduler'])}
          >
            <h3>{editingScheduleId ? 'Update Scheduled Post' : 'Schedule Instagram Post'}</h3>
            <p>Set the publish date and time, then save it to the queue.</p>
            {editingScheduleId && (
              <p className={styles['instagram-scheduler__note']}>
                Editing a saved post. Saving will replace the existing scheduled entry.
              </p>
            )}
            <div className={styles['instagram-scheduler__controls']}>
              <InstagramScheduleField
                id="instagram-schedule-date"
                type="date"
                label="Scheduled date"
                value={scheduledDate}
                min={today}
                onChange={changeSchedule}
                attemptedSave={scheduleAttemptedSave}
                errorText="Select a schedule date."
              />
              <InstagramScheduleField
                id="instagram-schedule-time"
                type="time"
                label="Scheduled time"
                value={scheduledTime}
                min={scheduleTimeMin}
                onChange={changeSchedule}
                attemptedSave={scheduleAttemptedSave}
                errorText="Select a schedule time."
              />
            </div>
            {media ? (
              <div className={styles['instagram-media-preview']}>
                {media.isVideo ? (
                  // eslint-disable-next-line jsx-a11y/media-has-caption -- local preview of unpublished upload
                  <video src={media.preview} controls />
                ) : (
                  <img src={media.preview} alt="" />
                )}
              </div>
            ) : (
              <p className={styles['instagram-field__error']}>
                No media attached — go back to Create Post and attach one before saving.
              </p>
            )}
            <div className={styles['instagram-scheduler__actions']}>
              <button
                type="button"
                style={buttonStyle('primary', darkMode)}
                disabled={isPosting || !readyToPost}
                onClick={handleSaveSchedule}
              >
                {getScheduleButtonText()}
              </button>
              <button
                type="button"
                style={buttonStyle('outline', darkMode)}
                onClick={handleBackToMake}
              >
                Back to Create Post
              </button>
            </div>
          </section>

          <section
            className={classNames(styles['instagram-card'], styles['instagram-card--saved'])}
          >
            <h3>Queue</h3>
            <p className={styles['instagram-field__hint']}>
              Posts publish automatically at their scheduled time.
            </p>
            <div className={styles['instagram-saved__list']}>
              {isLoadingScheduled && (
                <p className={styles['instagram-scheduler__empty']}>Loading…</p>
              )}
              {!isLoadingScheduled && scheduledPosts.length === 0 && (
                <p className={styles['instagram-scheduler__empty']}>Nothing queued yet.</p>
              )}
              {!isLoadingScheduled &&
                scheduledPosts.map(post => (
                  <ScheduledPostItem
                    key={post._id}
                    post={post}
                    darkMode={darkMode}
                    isEditing={post._id === editingScheduleId}
                    onEdit={() => handleEditSchedule(post)}
                    onRetry={() => changeScheduledPost(post, true)}
                    onDelete={() => changeScheduledPost(post, false)}
                  />
                ))}
            </div>
          </section>
        </div>
      )}

      {activeSubTab === 'history' && (
        <section className={styles['instagram-card']}>
          <h3>Post History</h3>
          {isLoadingHistory && <p className={styles['instagram-scheduler__empty']}>Loading…</p>}
          {!isLoadingHistory && history.length === 0 && (
            <p className={styles['instagram-scheduler__empty']}>No published posts yet.</p>
          )}
          {!isLoadingHistory && history.length > 0 && (
            <div className={styles['instagram-saved__list']}>
              {history.map(post => (
                <HistoryPostItem key={post._id} post={post} />
              ))}
            </div>
          )}
        </section>
      )}
    </fieldset>
  );
}

export default InstagramAutoPoster;
