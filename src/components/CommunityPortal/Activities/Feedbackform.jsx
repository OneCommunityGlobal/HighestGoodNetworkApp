import { useEffect, useMemo, useRef, useState } from 'react';
import { useHistory, useParams } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import { addEventFeedback, getEventFeedback } from '../../../actions/communityPortal/eventFeedback';
import { ENDPOINTS } from '../../../utils/URL';
import { validateEventFeedback } from '../../../utils/eventFeedbackValidation';
import styles from './Feedbackform.module.css';

const isValidName = name => {
  if (!name || name.trim() === '') return false;
  const allowedChars = new Set("abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ -'");
  for (let chr of name) {
    if (!allowedChars.has(chr)) return false;
  }
  return true;
};

const isValidEmail = email => {
  const validTLDs = new Set([
    'com',
    'org',
    'net',
    'edu',
    'gov',
    'io',
    'co',
    'uk',
    'us',
    'ca',
    'de',
    'jp',
    'fr',
    'au',
    'in',
    'cn',
    'br',
    'es',
    'it',
    'info',
    'biz',
    'xyz',
    'me',
    'tv',
    'online',
    'store',
    'ai',
  ]);

  if (typeof email !== 'string') return false;
  if (!email || email.includes(' ')) return false;
  const trimmed = email.trim();
  if (/[\x00-\x1F\x7F\u200B-\u200F]/.test(trimmed)) return false;

  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!regex.test(trimmed)) return false;

  const domainParts = trimmed.split('@')[1].split('.');
  const TLD = domainParts[domainParts.length - 1].toLowerCase();

  return validTLDs.has(TLD);
};

const decodeEmail = value => {
  try {
    return decodeURIComponent(value || '');
  } catch {
    return '';
  }
};

function Feedbackform() {
  const dispatch = useDispatch();
  const history = useHistory();
  const { eventId, email: emailParam = '' } = useParams();
  const darkMode = useSelector(state => state.theme.darkMode);
  const initialFormState = useMemo(
    () => ({
      eventId,
      name: '',
      email: decodeEmail(emailParam),
      rating: 0,
      comments: '',
    }),
    [emailParam, eventId],
  );

  /** 🔹 Dynamic event context (read-only, safe) */
  const storedEvent = useSelector(state =>
    state.communityEvents?.events?.find(e => String(e._id) === String(eventId)),
  );
  const [event, setEvent] = useState(storedEvent || null);

  useEffect(() => {
    let isCurrent = true;
    setEvent(storedEvent || null);

    if (storedEvent) {
      return () => {
        isCurrent = false;
      };
    }

    axios
      .get(ENDPOINTS.EVENT_BY_ID(eventId))
      .then(response => {
        if (!isCurrent) return;
        setEvent(response.data?.event || response.data || null);
      })
      .catch(() => {
        if (isCurrent) setEvent(null);
      });

    return () => {
      isCurrent = false;
    };
  }, [eventId, storedEvent]);

  const eventName = event?.title || event?.name || 'This Event';
  const eventDate = event?.date
    ? new Date(event.date).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  const [formData, setFormData] = useState({ ...initialFormState });
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const activeEventIdRef = useRef(eventId);

  useEffect(() => {
    activeEventIdRef.current = eventId;
    setFormData({ ...initialFormState });
    setErrors({});
    setIsSubmitting(false);

    let isCurrent = true;
    Promise.resolve(dispatch(getEventFeedback(eventId)))
      .then(feedback => {
        if (!isCurrent || activeEventIdRef.current !== eventId || !feedback) return;
        setFormData(prev => ({
          ...prev,
          rating: feedback.rating,
          comments: feedback.comments || '',
        }));
      })
      .catch(error => {
        if (!isCurrent || activeEventIdRef.current !== eventId) return;
        const status = error.response?.status;
        if (status === 403) {
          setErrors({ load: 'You are not eligible to submit feedback for this event.' });
        } else if (status === 404) {
          setErrors({ load: 'This event could not be found.' });
        }
      });

    return () => {
      isCurrent = false;
    };
  }, [initialFormState]);

  const handleSubmit = async e => {
    if (e?.preventDefault) e.preventDefault();

    const newErrors = {};

    if (!isValidName(formData.name)) {
      newErrors.name =
        'Please enter your full name. Letters, spaces, hyphens, and apostrophes only.';
    }

    if (!isValidEmail(formData.email)) {
      newErrors.email = 'Please enter a valid email address.';
    }

    Object.assign(newErrors, validateEventFeedback(formData));

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    const submittedEventId = String(formData.eventId);
    setIsSubmitting(true);
    try {
      await dispatch(
        addEventFeedback({
          ...formData,
          eventId: String(formData.eventId),
          comments: formData.comments.trim(),
        }),
      );
      if (activeEventIdRef.current !== submittedEventId) return;
      setFormData({ ...initialFormState });
      setErrors({});
    } catch {
      if (activeEventIdRef.current !== submittedEventId) return;
      setErrors({
        submit: 'Unable to save your feedback. Your draft is still here; please try again.',
      });
    } finally {
      if (activeEventIdRef.current === submittedEventId) setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    if (history.length > 2) {
      history.goBack();
    } else {
      history.push('/communityportal');
    }
  };

  const handleChange = e => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleRating = star => {
    setFormData(prev => ({ ...prev, rating: star }));
  };

  return (
    <div
      className={`${styles['Feedback-form-container']} ${
        darkMode ? styles['Feedback-form-container-dark'] : ''
      }`}
    >
      <h2>Event Feedback</h2>

      {/* ✅ Dynamic event context */}
      <div className={styles.eventContext}>
        <strong>{eventName}</strong>
        {eventDate && <div className={styles.eventDate}>{eventDate}</div>}
      </div>

      <p className={styles.helperText}>
        This feedback helps us improve future events. It takes less than 2 minutes to complete.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="name">
          <span className={styles.required}>Name</span>
        </label>
        <p id="name-helper" className={styles.fieldHelper}>
          Required so we can associate feedback with attendance if needed.
        </p>
        <input
          id="name"
          name="name"
          type="text"
          placeholder="Enter your full name"
          onChange={handleChange}
          value={formData.name}
          aria-describedby="name-helper"
          required
        />
        {errors.name && <div className={styles['error-text']}>{errors.name}</div>}

        <label htmlFor="email">
          <span className={styles.required}>Email Address</span>
        </label>
        <p id="email-helper" className={styles.fieldHelper}>
          Required in case we need to follow up on your feedback.
        </p>
        <input
          id="email"
          name="email"
          type="email"
          placeholder="you@example.com"
          onChange={handleChange}
          value={formData.email}
          aria-describedby="email-helper"
          required
        />
        {errors.email && <div className={styles['error-text']}>{errors.email}</div>}

        <strong className={styles.ratingLabel}>
          <span className={styles.required}>Rate your experience</span>
        </strong>
        <p id="rating-helper" className={styles.fieldHelper}>
          1 = Very poor, 5 = Excellent
        </p>

        <div className={styles['star-rating']} role="radiogroup" aria-labelledby="rating-helper">
          {[1, 2, 3, 4, 5].map(star => (
            <span
              key={star}
              role="radio"
              aria-checked={formData.rating === star}
              aria-label={`${star} star${star > 1 ? 's' : ''}`}
              tabIndex={formData.rating === star || (formData.rating === 0 && star === 1) ? 0 : -1}
              onClick={() => handleRating(star)}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleRating(star);
                }
              }}
              className={`${styles.star} ${star <= formData.rating ? styles.selected : ''}`}
            >
              ★
            </span>
          ))}
        </div>
        {errors.rating && <div className={styles['error-text']}>{errors.rating}</div>}

        <label htmlFor="comments">Comments (optional)</label>
        <p id="comments-helper" className={styles.fieldHelper}>
          Share anything specific you liked or think we could improve.
        </p>
        <textarea
          id="comments"
          name="comments"
          placeholder="Your thoughts..."
          onChange={handleChange}
          value={formData.comments}
          aria-describedby="comments-helper"
        />

        {errors.comment && <div className={styles['error-text']}>{errors.comment}</div>}
        {errors.eventId && <div className={styles['error-text']}>{errors.eventId}</div>}
        {errors.load && <div className={styles['error-text']}>{errors.load}</div>}
        {errors.submit && <div className={styles['error-text']}>{errors.submit}</div>}
        <div className={styles['button-group']}>
          <button type="submit" className={styles['submit-button']} disabled={isSubmitting}>
            {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
          <button type="button" className={styles['cancel-button']} onClick={handleCancel}>
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

export default Feedbackform;
