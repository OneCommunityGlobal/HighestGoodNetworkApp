import React, { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { Loader, X } from 'lucide-react';

import {
  TITLE_MAX,
  DESCRIPTION_MAX,
  TAGS_MAX,
  buildScheduleTimeIso,
  formatLocalDate,
  formatLocalTime,
  getMinScheduleDate,
  getMinScheduleTime,
  validateTitle,
  validateDescription,
  validateTags,
  validateImageFile,
  postToImgur,
  fetchScheduledPosts,
  deleteScheduledPost,
  buttonStyle,
  fieldContainerStyle,
  fieldLabelStyle,
  fieldInputStyle,
  cardStyle,
  IMGUR_TOPICS,
  formatDisplayDateTime,
} from './Imgurhelpers';

import {
  tabsStyle,
  tabButtonStyle,
  formContainerStyle,
  previewContainerStyle,
  imagePreviewStyle,
  scheduledPostsContainerStyle,
  scheduledPostItemStyle,
} from './ImgurStyles';

import styles from './ImgurAutoPoster.module.css';

const INITIAL_TOUCHED_FIELDS = {
  title: false,
  description: false,
  tags: false,
  image: false,
};

const TABS = [
  { id: 'immediate', label: '📤 Post Now' },
  { id: 'schedule', label: '⏰ Schedule Post' },
];

const getErrorClassName = darkMode =>
  darkMode ? `${styles.errorText} ${styles.errorTextDark}` : styles.errorText;

const getErrorInlineStyle = darkMode => ({
  color: darkMode ? '#fca5a5' : '#b91c1c',
  fontSize: '0.75rem',
  marginTop: '0.25rem',
});

const getRequiredMarkClassName = darkMode =>
  darkMode ? `${styles.requiredMark} ${styles.requiredMarkDark}` : styles.requiredMark;

const getRequiredMarkStyle = darkMode => ({
  color: darkMode ? '#fca5a5' : '#b91c1c',
});

const getImageValidation = (selectedImage, imageError) => {
  if (selectedImage) {
    return validateImageFile(selectedImage);
  }
  return { isValid: false, error: imageError || 'Image is required' };
};

const buildSubmissionPayload = ({
  title,
  description,
  topic,
  tags,
  image,
  isScheduleTab,
  scheduledDate,
  scheduledTime,
}) => {
  const payload = {
    title,
    description,
    topic,
    tags,
    image,
  };

  if (!isScheduleTab) {
    return { payload, scheduleMissing: false };
  }

  const scheduleTimeIso = buildScheduleTimeIso(scheduledDate, scheduledTime);
  if (!scheduledDate || !scheduledTime || !scheduleTimeIso) {
    return { payload: null, scheduleMissing: true };
  }

  payload.scheduleTime = scheduleTimeIso;
  return { payload, scheduleMissing: false };
};

const submitPostRequest = async ({ payload, isScheduleTab, onReset, onReloadScheduled }) => {
  try {
    const result = await postToImgur(payload);

    if (result.success) {
      toast.success(result.message);
      onReset();
      if (isScheduleTab) {
        await onReloadScheduled();
      }
      return;
    }

    toast.error(result.error);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Error submitting post:', error);
    toast.error(
      isScheduleTab
        ? 'Failed to schedule post. Please try again.'
        : 'Failed to submit post. Please try again.',
    );
  }
};

// ─── Custom Hook: Scheduled Posts ────────────────────────────────────────────

function useScheduledPosts() {
  const [scheduledPosts, setScheduledPosts] = useState([]);
  const [scheduledPostsError, setScheduledPostsError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const loadScheduledPostsData = useCallback(async () => {
    setIsLoading(true);
    setScheduledPostsError('');

    try {
      const result = await fetchScheduledPosts();

      if (result.success) {
        setScheduledPosts(result.data);
      } else {
        setScheduledPostsError(result.error);
        toast.error(result.error);
        setScheduledPosts([]);
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Error loading scheduled posts:', error);
      setScheduledPostsError('Failed to load scheduled posts');
      toast.error('Failed to load scheduled posts');
      setScheduledPosts([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line no-void
    void loadScheduledPostsData();
  }, [loadScheduledPostsData]);

  const handleDeletePost = useCallback(
    async postId => {
      // eslint-disable-next-line no-alert
      if (!window.confirm('Are you sure you want to delete this scheduled post?')) {
        return;
      }

      try {
        const result = await deleteScheduledPost(postId);

        if (result.success) {
          toast.success(result.message);
          await loadScheduledPostsData();
        } else {
          toast.error(result.error);
        }
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error('Error deleting post:', error);
        toast.error('Failed to delete post');
      }
    },
    [loadScheduledPostsData],
  );

  return {
    scheduledPosts,
    scheduledPostsError,
    isLoading,
    loadScheduledPostsData,
    handleDeletePost,
  };
}

// ─── FormField Component ────────────────────────────────────────────────────

function FormField({
  id,
  label,
  type = 'text',
  value,
  onChange,
  onBlur,
  placeholder,
  maxLength,
  validation,
  showError = false,
  isOptional,
  style = {},
  children,
}) {
  const darkMode = useSelector(state => state.theme.darkMode);
  const isInvalid = Boolean(showError && validation && !validation.isValid);

  let inputElement;
  if (type === 'textarea') {
    inputElement = (
      <textarea
        id={id}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={isInvalid}
        style={{
          ...fieldInputStyle(darkMode, isInvalid),
          minHeight: '100px',
          fontFamily: 'inherit',
          resize: 'vertical',
          ...style,
        }}
      />
    );
  } else if (type === 'select') {
    inputElement = (
      <select
        id={id}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        aria-invalid={isInvalid}
        style={fieldInputStyle(darkMode, isInvalid)}
      >
        {children}
      </select>
    );
  } else {
    inputElement = (
      <input
        id={id}
        type={type}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        maxLength={maxLength}
        aria-invalid={isInvalid}
        style={fieldInputStyle(darkMode, isInvalid)}
      />
    );
  }

  return (
    <div style={fieldContainerStyle(darkMode)}>
      <label htmlFor={id} style={fieldLabelStyle(darkMode)}>
        {label}{' '}
        {!isOptional && (
          <span
            className={getRequiredMarkClassName(darkMode)}
            style={getRequiredMarkStyle(darkMode)}
          >
            *
          </span>
        )}
      </label>
      {inputElement}
      {maxLength && (
        <div
          style={{
            fontSize: '0.75rem',
            color: darkMode ? '#9ca3af' : '#6b7280',
            marginTop: '0.25rem',
          }}
        >
          {value.length} / {maxLength}
        </div>
      )}
      {isInvalid && (
        <p
          role="alert"
          className={getErrorClassName(darkMode)}
          style={getErrorInlineStyle(darkMode)}
        >
          {validation.error}
        </p>
      )}
    </div>
  );
}

FormField.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  type: PropTypes.string,
  value: PropTypes.string,
  onChange: PropTypes.func,
  onBlur: PropTypes.func,
  placeholder: PropTypes.string,
  maxLength: PropTypes.number,
  validation: PropTypes.shape({ isValid: PropTypes.bool, error: PropTypes.string }),
  showError: PropTypes.bool,
  isOptional: PropTypes.bool,
  style: PropTypes.object,
  children: PropTypes.node,
};

FormField.defaultProps = {
  type: 'text',
  value: '',
  onChange: () => {},
  onBlur: undefined,
  placeholder: '',
  maxLength: null,
  validation: null,
  showError: false,
  isOptional: false,
  style: {},
  children: null,
};

// ─── ImageField Component ───────────────────────────────────────────────────

function ImageField({
  id,
  label,
  onChange,
  validation,
  showError = false,
  imagePreview,
  onClearImage,
}) {
  const darkMode = useSelector(state => state.theme.darkMode);
  const isInvalid = Boolean(showError && validation && !validation.isValid);

  return (
    <>
      <div style={fieldContainerStyle(darkMode)}>
        <label htmlFor={id} style={fieldLabelStyle(darkMode)}>
          {label}{' '}
          <span
            className={getRequiredMarkClassName(darkMode)}
            style={getRequiredMarkStyle(darkMode)}
          >
            *
          </span>
        </label>
        <input
          id={id}
          type="file"
          accept="image/*"
          onChange={onChange}
          aria-invalid={isInvalid}
          style={fieldInputStyle(darkMode, isInvalid)}
        />
        {isInvalid && validation.error && (
          <p
            role="alert"
            className={getErrorClassName(darkMode)}
            style={getErrorInlineStyle(darkMode)}
          >
            {validation.error}
          </p>
        )}
      </div>
      {imagePreview && (
        <div style={previewContainerStyle(darkMode)}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '0.5rem',
            }}
          >
            <span style={{ fontSize: '0.875rem', fontWeight: '500' }}>Preview</span>
            <button
              type="button"
              onClick={onClearImage}
              aria-label="Clear selected image"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: darkMode ? '#9ca3af' : '#6b7280',
              }}
            >
              <X size={18} />
            </button>
          </div>
          <img src={imagePreview} alt="Preview" style={imagePreviewStyle} />
        </div>
      )}
    </>
  );
}

ImageField.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  validation: PropTypes.shape({ isValid: PropTypes.bool, error: PropTypes.string }),
  showError: PropTypes.bool,
  imagePreview: PropTypes.string,
  onClearImage: PropTypes.func.isRequired,
};

ImageField.defaultProps = {
  validation: null,
  showError: false,
  imagePreview: null,
};

// ─── FormActions Component ──────────────────────────────────────────────────

function FormActions({ isSubmitting, isFormValid, primaryLabel, onReset }) {
  const darkMode = useSelector(state => state.theme.darkMode);

  return (
    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.5rem' }}>
      <button
        type="submit"
        disabled={!isFormValid || isSubmitting}
        style={{
          ...buttonStyle('primary', darkMode),
          opacity: !isFormValid || isSubmitting ? 0.5 : 1,
          cursor: !isFormValid || isSubmitting ? 'not-allowed' : 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
        }}
      >
        {isSubmitting && <Loader size={16} />}
        {primaryLabel}
      </button>
      <button
        type="button"
        onClick={onReset}
        disabled={isSubmitting}
        style={buttonStyle('ghost', darkMode)}
      >
        Clear
      </button>
    </div>
  );
}

FormActions.propTypes = {
  isSubmitting: PropTypes.bool.isRequired,
  isFormValid: PropTypes.bool.isRequired,
  primaryLabel: PropTypes.string.isRequired,
  onReset: PropTypes.func.isRequired,
};

// ─── ScheduleField Component ─────────────────────────────────────────────────

function ScheduleField({ id, type, label, value, min, onChange, attemptedSave, errorText }) {
  const darkMode = useSelector(state => state.theme.darkMode);
  const isInvalid = attemptedSave && !value;

  return (
    <div style={fieldContainerStyle(darkMode)}>
      <label htmlFor={id} style={fieldLabelStyle(darkMode)}>
        {label}{' '}
        <span className={getRequiredMarkClassName(darkMode)} style={getRequiredMarkStyle(darkMode)}>
          *
        </span>
      </label>
      <input
        id={id}
        type={type}
        value={value}
        min={min}
        onChange={onChange}
        style={fieldInputStyle(darkMode, isInvalid)}
        aria-invalid={isInvalid}
      />
      {isInvalid && (
        <p
          role="alert"
          className={getErrorClassName(darkMode)}
          style={getErrorInlineStyle(darkMode)}
        >
          {errorText}
        </p>
      )}
    </div>
  );
}

ScheduleField.propTypes = {
  id: PropTypes.string.isRequired,
  type: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  value: PropTypes.string.isRequired,
  min: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  attemptedSave: PropTypes.bool.isRequired,
  errorText: PropTypes.string.isRequired,
};

ScheduleField.defaultProps = {
  min: undefined,
};

// ─── ImgurPostForm Component ─────────────────────────────────────────────────

function ImgurPostForm({
  activeTab,
  formValues,
  validations,
  touchedFields,
  submitAttempted,
  scheduleState,
  imagePreview,
  isSubmitting,
  isFormValid,
  handlers,
}) {
  const isScheduleTab = activeTab === 'schedule';
  const minScheduleDate = getMinScheduleDate();
  const minScheduleTime =
    scheduleState.scheduledDate === minScheduleDate ? getMinScheduleTime() : undefined;

  return (
    <form onSubmit={handlers.onSubmit}>
      <FormField
        id={`title-${activeTab}`}
        label="Title"
        type="text"
        value={formValues.title}
        onChange={handlers.onTitleChange}
        onBlur={handlers.onTitleBlur}
        placeholder="Enter image title"
        maxLength={TITLE_MAX}
        validation={validations.title}
        showError={touchedFields.title || submitAttempted}
      />

      <FormField
        id={`description-${activeTab}`}
        label="Description (Optional)"
        type="textarea"
        value={formValues.description}
        onChange={handlers.onDescriptionChange}
        onBlur={handlers.onDescriptionBlur}
        placeholder="Enter image description"
        maxLength={DESCRIPTION_MAX}
        validation={validations.description}
        showError={touchedFields.description || submitAttempted}
        isOptional
      />

      <FormField
        id={`topic-${activeTab}`}
        label="Topic (Optional)"
        type="select"
        value={formValues.topic}
        onChange={handlers.onTopicChange}
        validation={null}
        isOptional
      >
        {IMGUR_TOPICS.map(t => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </FormField>

      <FormField
        id={`tags-${activeTab}`}
        label="Tags (Optional)"
        type="text"
        value={formValues.tags}
        onChange={handlers.onTagsChange}
        onBlur={handlers.onTagsBlur}
        placeholder="Comma-separated tags"
        maxLength={TAGS_MAX}
        validation={validations.tags}
        showError={touchedFields.tags || submitAttempted}
        isOptional
      />

      <ImageField
        id={`image-${activeTab}`}
        label="Image"
        onChange={handlers.onImageChange}
        validation={validations.image}
        showError={touchedFields.image || submitAttempted}
        imagePreview={imagePreview}
        onClearImage={handlers.onClearImage}
      />

      {isScheduleTab && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
          <ScheduleField
            id="schedule-date"
            type="date"
            label="Schedule Date"
            value={scheduleState.scheduledDate}
            min={minScheduleDate}
            onChange={handlers.onDateChange}
            attemptedSave={scheduleState.attemptedSave}
            errorText="Date is required"
          />
          <ScheduleField
            id="schedule-time"
            type="time"
            label="Schedule Time"
            value={scheduleState.scheduledTime}
            min={minScheduleTime}
            onChange={handlers.onTimeChange}
            attemptedSave={scheduleState.attemptedSave}
            errorText="Time is required"
          />
        </div>
      )}

      <FormActions
        isSubmitting={isSubmitting}
        isFormValid={isFormValid}
        primaryLabel={isScheduleTab ? 'Schedule Post' : 'Post Now'}
        onReset={handlers.onReset}
      />
    </form>
  );
}

ImgurPostForm.propTypes = {
  activeTab: PropTypes.string.isRequired,
  formValues: PropTypes.shape({
    title: PropTypes.string.isRequired,
    description: PropTypes.string.isRequired,
    topic: PropTypes.string.isRequired,
    tags: PropTypes.string.isRequired,
  }).isRequired,
  validations: PropTypes.shape({
    title: PropTypes.shape({ isValid: PropTypes.bool, error: PropTypes.string }),
    description: PropTypes.shape({ isValid: PropTypes.bool, error: PropTypes.string }),
    tags: PropTypes.shape({ isValid: PropTypes.bool, error: PropTypes.string }),
    image: PropTypes.shape({ isValid: PropTypes.bool, error: PropTypes.string }),
  }).isRequired,
  touchedFields: PropTypes.shape({
    title: PropTypes.bool,
    description: PropTypes.bool,
    tags: PropTypes.bool,
    image: PropTypes.bool,
  }).isRequired,
  submitAttempted: PropTypes.bool.isRequired,
  scheduleState: PropTypes.shape({
    scheduledDate: PropTypes.string.isRequired,
    scheduledTime: PropTypes.string.isRequired,
    attemptedSave: PropTypes.bool.isRequired,
  }).isRequired,
  imagePreview: PropTypes.string,
  isSubmitting: PropTypes.bool.isRequired,
  isFormValid: PropTypes.bool.isRequired,
  handlers: PropTypes.shape({
    onSubmit: PropTypes.func.isRequired,
    onTitleChange: PropTypes.func.isRequired,
    onTitleBlur: PropTypes.func.isRequired,
    onDescriptionChange: PropTypes.func.isRequired,
    onDescriptionBlur: PropTypes.func.isRequired,
    onTopicChange: PropTypes.func.isRequired,
    onTagsChange: PropTypes.func.isRequired,
    onTagsBlur: PropTypes.func.isRequired,
    onImageChange: PropTypes.func.isRequired,
    onClearImage: PropTypes.func.isRequired,
    onDateChange: PropTypes.func.isRequired,
    onTimeChange: PropTypes.func.isRequired,
    onReset: PropTypes.func.isRequired,
  }).isRequired,
};

ImgurPostForm.defaultProps = {
  imagePreview: null,
};

// ─── ScheduledPostsList Component ───────────────────────────────────────────

function ScheduledPostsList({ darkMode, isLoading, error, posts, onDelete }) {
  return (
    <div style={scheduledPostsContainerStyle(darkMode)}>
      <h4 style={{ marginBottom: '1rem', fontSize: '1rem', fontWeight: '600' }}>
        📋 Scheduled Posts
        {posts.length > 0 && (
          <span style={{ marginLeft: '0.5rem', fontSize: '0.875rem', fontWeight: '400' }}>
            ({posts.length})
          </span>
        )}
      </h4>

      {isLoading && (
        <div style={{ textAlign: 'center', padding: '2rem' }}>
          <Loader size={24} style={{ animation: 'spin 1s linear infinite' }} />
        </div>
      )}

      {!isLoading && error && (
        <p
          role="alert"
          className={getErrorClassName(darkMode)}
          style={{ ...getErrorInlineStyle(darkMode), textAlign: 'center', fontSize: '0.875rem' }}
        >
          {error}
        </p>
      )}

      {!isLoading && !error && posts.length === 0 && (
        <p style={{ color: darkMode ? '#9ca3af' : '#6b7280', textAlign: 'center' }}>
          No scheduled posts yet
        </p>
      )}

      {!isLoading &&
        posts.map(post => (
          <div key={post._id} style={scheduledPostItemStyle(darkMode)}>
            <div style={{ flex: 1 }}>
              <h5 style={{ marginBottom: '0.25rem', fontWeight: '600' }}>{post.title}</h5>
              <p
                style={{
                  fontSize: '0.875rem',
                  color: darkMode ? '#9ca3af' : '#6b7280',
                  marginBottom: '0.25rem',
                }}
              >
                {formatDisplayDateTime(post.scheduledDate, post.scheduledTime || post.scheduleTime)}
              </p>
              {post.tags && (
                <div style={{ fontSize: '0.75rem', color: darkMode ? '#9ca3af' : '#6b7280' }}>
                  Tags: {post.tags}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDelete(post._id)}
              style={{
                ...buttonStyle('danger', darkMode),
                padding: '0.5rem',
                minWidth: '100px',
              }}
            >
              Delete
            </button>
          </div>
        ))}
    </div>
  );
}

ScheduledPostsList.propTypes = {
  darkMode: PropTypes.bool.isRequired,
  isLoading: PropTypes.bool.isRequired,
  error: PropTypes.string,
  posts: PropTypes.arrayOf(
    PropTypes.shape({
      _id: PropTypes.string,
      title: PropTypes.string,
      scheduledDate: PropTypes.string,
      scheduledTime: PropTypes.string,
      scheduleTime: PropTypes.string,
      tags: PropTypes.string,
    }),
  ).isRequired,
  onDelete: PropTypes.func.isRequired,
};

ScheduledPostsList.defaultProps = {
  error: '',
};

// ─── ImgurAutoPoster Component ───────────────────────────────────────────────

function ImgurAutoPoster() {
  const darkMode = useSelector(state => state.theme.darkMode);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [topic, setTopic] = useState('General');
  const [tags, setTags] = useState('');
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageError, setImageError] = useState('');
  const [touchedFields, setTouchedFields] = useState(INITIAL_TOUCHED_FIELDS);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const [activeTab, setActiveTab] = useState('immediate');
  const [scheduledDate, setScheduledDate] = useState(() => formatLocalDate(new Date()));
  const [scheduledTime, setScheduledTime] = useState(() => formatLocalTime(new Date()));
  const [scheduleAttemptedSave, setScheduleAttemptedSave] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    scheduledPosts,
    scheduledPostsError,
    isLoading,
    loadScheduledPostsData,
    handleDeletePost,
  } = useScheduledPosts();

  const trimmedTitle = title.trim();
  const trimmedDescription = description.trim();
  const trimmedTags = tags.trim();

  const validations = useMemo(
    () => ({
      title: validateTitle(trimmedTitle),
      description: validateDescription(trimmedDescription),
      tags: validateTags(trimmedTags),
      image: getImageValidation(selectedImage, imageError),
    }),
    [trimmedTitle, trimmedDescription, trimmedTags, selectedImage, imageError],
  );

  const isFormValid =
    validations.title.isValid &&
    validations.description.isValid &&
    validations.tags.isValid &&
    validations.image.isValid;

  const isScheduleTab = activeTab === 'schedule';

  const markFieldTouched = field => {
    setTouchedFields(prev => ({ ...prev, [field]: true }));
  };

  useEffect(() => {
    if (!selectedImage) {
      setImagePreview(null);
      return;
    }

    const reader = new FileReader();
    reader.onload = e => {
      setImagePreview(e.target.result);
    };
    reader.readAsDataURL(selectedImage);
  }, [selectedImage]);

  const handleImageChange = event => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    markFieldTouched('image');
    const validation = validateImageFile(file);
    if (validation.isValid) {
      setImageError('');
      setSelectedImage(file);
    } else {
      setImageError(validation.error);
      toast.error(validation.error);
      setSelectedImage(null);
    }
  };

  const handleClearImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    setImageError('');
    markFieldTouched('image');
  };

  const handleResetForm = () => {
    setTitle('');
    setDescription('');
    setTopic('General');
    setTags('');
    setSelectedImage(null);
    setImagePreview(null);
    setImageError('');
    setTouchedFields(INITIAL_TOUCHED_FIELDS);
    setSubmitAttempted(false);
    setScheduledDate(formatLocalDate(new Date()));
    setScheduledTime(formatLocalTime(new Date()));
    setScheduleAttemptedSave(false);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setSubmitAttempted(true);

    if (!isFormValid) {
      toast.error('Please fix all validation errors');
      return;
    }

    const { payload, scheduleMissing } = buildSubmissionPayload({
      title: trimmedTitle,
      description: trimmedDescription,
      topic,
      tags: trimmedTags,
      image: selectedImage,
      isScheduleTab,
      scheduledDate,
      scheduledTime,
    });

    if (scheduleMissing) {
      setScheduleAttemptedSave(true);
      toast.error('Please set schedule date and time');
      return;
    }

    setIsSubmitting(true);
    try {
      await submitPostRequest({
        payload,
        isScheduleTab,
        onReset: handleResetForm,
        onReloadScheduled: loadScheduledPostsData,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const formHandlers = {
    onSubmit: handleSubmit,
    onTitleChange: e => {
      markFieldTouched('title');
      setTitle(e.target.value);
    },
    onTitleBlur: () => markFieldTouched('title'),
    onDescriptionChange: e => {
      markFieldTouched('description');
      setDescription(e.target.value);
    },
    onDescriptionBlur: () => markFieldTouched('description'),
    onTopicChange: e => setTopic(e.target.value),
    onTagsChange: e => {
      markFieldTouched('tags');
      setTags(e.target.value);
    },
    onTagsBlur: () => markFieldTouched('tags'),
    onImageChange: handleImageChange,
    onClearImage: handleClearImage,
    onDateChange: e => setScheduledDate(e.target.value),
    onTimeChange: e => setScheduledTime(e.target.value),
    onReset: handleResetForm,
  };

  return (
    <div style={cardStyle(darkMode)}>
      {/* Header */}
      <div style={{ marginBottom: '1rem' }}>
        <h3 style={{ marginBottom: '0.5rem', fontSize: '1.125rem', fontWeight: '600' }}>
          🖼️ Imgur Auto-Poster
        </h3>
        <p style={{ fontSize: '0.875rem', color: darkMode ? '#9ca3af' : '#6b7280' }}>
          Upload and share images on Imgur. Post immediately or schedule for later.
        </p>
      </div>

      {/* Tabs */}
      <div style={tabsStyle(darkMode)}>
        {TABS.map(tab => (
          <button
            type="button"
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={tabButtonStyle(activeTab === tab.id, darkMode)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Form Content */}
      <div style={formContainerStyle(darkMode)}>
        <ImgurPostForm
          activeTab={activeTab}
          formValues={{ title, description, topic, tags }}
          validations={validations}
          touchedFields={touchedFields}
          submitAttempted={submitAttempted}
          scheduleState={{
            scheduledDate,
            scheduledTime,
            attemptedSave: scheduleAttemptedSave,
          }}
          imagePreview={imagePreview}
          isSubmitting={isSubmitting}
          isFormValid={isFormValid}
          handlers={formHandlers}
        />
      </div>

      {/* Scheduled Posts Section */}
      {isScheduleTab && (
        <ScheduledPostsList
          darkMode={darkMode}
          isLoading={isLoading}
          error={scheduledPostsError}
          posts={scheduledPosts}
          onDelete={handleDeletePost}
        />
      )}
    </div>
  );
}

ImgurAutoPoster.propTypes = {
  platform: PropTypes.oneOfType([
    PropTypes.string,
    PropTypes.shape({
      id: PropTypes.string,
      name: PropTypes.string,
    }),
  ]),
};

ImgurAutoPoster.defaultProps = {
  platform: {
    id: 'imgur',
    name: 'Imgur',
  },
};

export default ImgurAutoPoster;
