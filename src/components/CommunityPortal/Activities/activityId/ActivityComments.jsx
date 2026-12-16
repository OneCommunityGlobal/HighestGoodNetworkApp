import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '../../../../utils/URL';
import styles from './ActivityComments.module.css';
import StatusBadge from './StatusBadge';
import { fetchMembersList } from '../../../../actions//communityPortal/activities/activityId/MembersListActions';

// Utility function to calculate relative time
const getRelativeTime = createdAt => {
  const now = new Date();
  const diffInMs = now - createdAt;
  const diffInSeconds = Math.floor(diffInMs / 1000);
  const diffInMinutes = Math.floor(diffInSeconds / 60);
  const diffInHours = Math.floor(diffInMinutes / 60);
  const diffInDays = Math.floor(diffInHours / 24);

  if (diffInSeconds < 60) {
    return diffInSeconds <= 1 ? 'Just now' : `${diffInSeconds} seconds ago`;
  } else if (diffInMinutes < 60) {
    return diffInMinutes === 1 ? '1 minute ago' : `${diffInMinutes} minutes ago`;
  } else if (diffInHours < 24) {
    return diffInHours === 1 ? '1 hour ago' : `${diffInHours} hours ago`;
  } else if (diffInDays < 7) {
    return diffInDays === 1 ? '1 day ago' : `${diffInDays} days ago`;
  } else {
    return createdAt.toLocaleDateString();
  }
};

// Utility function to sanitize user input and prevent XSS
const sanitizeInput = input => {
  if (typeof input !== 'string') return '';

  // Safely remove script tags without vulnerable regex
  let result = input;

  // Remove script tags using a safer approach
  while (result.toLowerCase().includes('<script')) {
    const startIndex = result.toLowerCase().indexOf('<script');
    const endIndex = result.toLowerCase().indexOf('</script>', startIndex);
    if (startIndex !== -1) {
      if (endIndex !== -1) {
        result = result.substring(0, startIndex) + result.substring(endIndex + 9);
      } else {
        result = result.substring(0, startIndex);
      }
    } else {
      break;
    }
  }

  // Remove all HTML tags using a safe iterative approach (no ReDoS risk)
  while (result.includes('<') && result.includes('>')) {
    const startIndex = result.indexOf('<');
    const endIndex = result.indexOf('>', startIndex);
    if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
      result = result.substring(0, startIndex) + result.substring(endIndex + 1);
    } else {
      // If we find < but no matching >, remove everything from < to end
      if (startIndex !== -1) {
        result = result.substring(0, startIndex);
      }
      break;
    }
  }

  // Escape special characters
  result = result.replace(/[<>&"']/g, char => {
    switch (char) {
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '&':
        return '&amp;';
      case '"':
        return '&quot;';
      case "'":
        return '&#x27;';
      default:
        return char;
    }
  });

  return result.trim().substring(0, 5000); // Limit length to prevent DoS attacks
};

const COMMENTS_PER_PAGE = 5;
const DEFAULT_PROFILE_PIC = '/pfp-default.png';

const apiErrorMessage = (error, fallback) => error?.response?.data?.error || fallback;

// A per-draft id, reused when a failed save is retried so the server can drop duplicates.
const newClientRequestId = () =>
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()
        .toString(36)
        .slice(2)}`;

// Maps an API comment to the shape the cards render. Votes stay local (not part of P3-COM-01).
const toViewComment = comment => {
  const author = comment.author;
  return {
    id: comment._id,
    parentId: comment.parentId ?? null,
    name: comment.isDeleted
      ? 'Deleted comment'
      : [author?.firstName, author?.lastName].filter(Boolean).join(' ') || 'Unknown user',
    profilePic: author?.profilePic || DEFAULT_PROFILE_PIC,
    createdAt: new Date(comment.createdAt),
    text: comment.isDeleted ? 'This comment was deleted.' : comment.text,
    visibility: comment.visibility,
    isDeleted: Boolean(comment.isDeleted),
    isOwn: Boolean(comment.isOwn),
    edited: Boolean(comment.editedAt),
    upvotes: 0,
    downvotes: 0,
    replies: (comment.replies || []).map(toViewComment),
  };
};

const formatEventDate = date =>
  date
    ? new Date(date).toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : '';

const formatEventTime = value => {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

const mockFeedbacks = [
  {
    id: 1,
    name: 'Sarah Johnson',
    profilePic: '/Portrait_Placeholder.png',
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago (fixed time)
    fixedTimestamp: '2 hours ago', // Fixed display timestamp that won't change
    rating: 5,
    text:
      'This was an absolutely fantastic event! The organizers did an excellent job planning everything, and the content was extremely valuable. I learned so much and made great connections.',
    helpful: 12,
  },
  {
    id: 2,
    name: 'Anonymous User',
    profilePic: '/pfp-default.png',
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago (fixed time)
    fixedTimestamp: '5 hours ago', // Fixed display timestamp that won't change
    rating: 4,
    text:
      'Really enjoyed the event overall. The speakers were knowledgeable and the topics were relevant. The only minor issue was the room was a bit crowded.',
    helpful: 8,
  },
  {
    id: 3,
    name: 'Mike Chen',
    profilePic: '/pfp-default-header.png',
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago (fixed time)
    fixedTimestamp: '1 day ago', // Fixed display timestamp that won't change
    rating: 3,
    text:
      'The event was okay. Some parts were interesting but I felt like it could have been better organized. The networking session was good though.',
    helpful: 3,
  },
];

function ActivityComments() {
  const darkMode = useSelector(state => state.theme.darkMode);
  const dispatch = useDispatch();
  const { loading, members, error } = useSelector(state => state.membersList);

  const loadStoredFeedbacks = () => {
    try {
      const stored = localStorage.getItem('activityFeedbacks');
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.map(item => ({
          ...item,
          createdAt: new Date(item.createdAt),
        }));
      }
      return mockFeedbacks;
    } catch (error) {
      return mockFeedbacks;
    }
  };

  const { activityId } = useParams();

  const [activeTab, setActiveTab] = useState('Engagement');
  const [commentTab, setCommentTab] = useState('Comment');
  const [sortType, setSortType] = useState('Newest');

  // Selected event (header + calendar)
  const [event, setEvent] = useState(null);
  const [eventLoading, setEventLoading] = useState(true);
  const [eventError, setEventError] = useState('');

  // Comments loaded from the event-comment API
  const [comments, setComments] = useState([]);
  const [totalComments, setTotalComments] = useState(0);
  const [hasMoreComments, setHasMoreComments] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [commentsError, setCommentsError] = useState('');

  // New comment draft
  const [commentInput, setCommentInput] = useState('');
  const [commentVisibility, setCommentVisibility] = useState('Public');
  const [isPosting, setIsPosting] = useState(false);
  const commentRequestId = useRef(null);

  // Reply draft
  const [replyingTo, setReplyingTo] = useState(null); // ID of comment being replied to
  const [replyInput, setReplyInput] = useState('');
  const [replyVisibility, setReplyVisibility] = useState('Public');
  const [isPostingReply, setIsPostingReply] = useState(false);
  const replyRequestId = useRef(null);

  // Edit draft
  const [editingId, setEditingId] = useState(null);
  const [editInput, setEditInput] = useState('');
  const [editVisibility, setEditVisibility] = useState('Public');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Feedback states
  const [feedbacks, setFeedbacks] = useState(loadStoredFeedbacks);
  const [feedbackInput, setFeedbackInput] = useState('');
  const [feedbackRating, setFeedbackRating] = useState(0);
  const [feedbackSearch, setFeedbackSearch] = useState('');
  const [feedbackSort, setFeedbackSort] = useState('Newest');
  const [feedbackFilter, setFeedbackFilter] = useState('All');

  // Calendar states (moved to the event's month once the event loads)
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(null);
  const eventDates = event?.date ? [new Date(event.date)] : [];

  // Save feedbacks to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem('activityFeedbacks', JSON.stringify(feedbacks));
    } catch (error) {
      // Failed to save to localStorage - continue without persistence
    }
  }, [feedbacks]);

  // Load the event selected in the URL
  useEffect(() => {
    let cancelled = false;
    setEventLoading(true);
    setEventError('');
    setEvent(null);

    axios
      .get(ENDPOINTS.EVENTS_BY_ID(activityId))
      .then(res => {
        if (cancelled) return;
        setEvent(res.data);
        if (res.data?.date) {
          const date = new Date(res.data.date);
          setCurrentMonth(new Date(date.getFullYear(), date.getMonth()));
          setSelectedDate(date);
        }
      })
      .catch(err => {
        if (cancelled) return;
        setEventError(
          err?.response?.status === 404 || err?.response?.status === 400
            ? 'Event not found.'
            : apiErrorMessage(err, 'Failed to load the event.'),
        );
      })
      .finally(() => {
        if (!cancelled) setEventLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activityId]);

  // offset = top-level comments already shown, so posts/deletes don't shift the next page.
  const fetchCommentsPage = useCallback(
    offset =>
      axios
        .get(ENDPOINTS.EVENT_COMMENTS(activityId), {
          params: { sort: sortType.toLowerCase(), offset, limit: COMMENTS_PER_PAGE },
        })
        .then(res => res.data),
    [activityId, sortType],
  );

  // Load the first page whenever the event or sort order changes
  useEffect(() => {
    if (!event) return undefined;
    let cancelled = false;
    setCommentsLoading(true);
    setCommentsError('');

    fetchCommentsPage(0)
      .then(data => {
        if (cancelled) return;
        setComments(data.comments.map(toViewComment));
        setTotalComments(data.total);
        setHasMoreComments(data.hasMore);
      })
      .catch(err => {
        if (!cancelled) setCommentsError(apiErrorMessage(err, 'Failed to load comments.'));
      })
      .finally(() => {
        if (!cancelled) setCommentsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [event, fetchCommentsPage]);

  const handleLoadMore = async () => {
    if (isLoadingMore || !hasMoreComments) return;

    setIsLoadingMore(true);
    try {
      const data = await fetchCommentsPage(comments.length);
      setComments(prev => {
        const existingIds = new Set(prev.map(c => c.id));
        const fresh = data.comments.map(toViewComment).filter(c => !existingIds.has(c.id));
        return [...prev, ...fresh];
      });
      setTotalComments(data.total);
      setHasMoreComments(data.hasMore);
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to load more comments.'));
    } finally {
      setIsLoadingMore(false);
    }
  };

  const toggleSortType = () => {
    setSortType(prev => (prev === 'Newest' ? 'Oldest' : 'Newest'));
  };

  const handleVote = (commentId, direction) => {
    setComments(prevComments =>
      prevComments.map(comment => {
        if (comment.id !== commentId) return comment;

        const previousVote = comment.userVote ?? null;
        const userVote = previousVote === direction ? null : direction;

        return {
          ...comment,
          upvotes: comment.upvotes - Number(previousVote === 'up') + Number(userVote === 'up'),
          downvotes:
            comment.downvotes - Number(previousVote === 'down') + Number(userVote === 'down'),
          userVote,
        };
      }),
    );
  };

  const handleCommentInputChange = value => {
    setCommentInput(value);
    commentRequestId.current = null; // edited draft = new request
  };

  const handlePostComment = async () => {
    const text = commentInput.trim();
    if (!text || isPosting) return;

    if (!commentRequestId.current) commentRequestId.current = newClientRequestId();
    setIsPosting(true);
    try {
      const res = await axios.post(ENDPOINTS.EVENT_COMMENTS(activityId), {
        text,
        visibility: commentVisibility,
        clientRequestId: commentRequestId.current,
      });
      const saved = toViewComment(res.data);
      setComments(prev => {
        if (prev.some(c => c.id === saved.id)) return prev;
        if (sortType === 'Newest') return [saved, ...prev];
        return hasMoreComments ? prev : [...prev, saved];
      });
      if (res.status === 201) setTotalComments(prev => prev + 1);
      setCommentInput('');
      setCommentVisibility('Public');
      commentRequestId.current = null;
    } catch (err) {
      // Keep the draft (and its request id) so the user can retry without duplicates.
      toast.error(apiErrorMessage(err, 'Failed to post comment. Your draft was kept.'));
    } finally {
      setIsPosting(false);
    }
  };

  const handleReplyClick = commentId => {
    setReplyingTo(replyingTo === commentId ? null : commentId); // Toggle reply form
    setReplyInput('');
    setReplyVisibility('Public');
    replyRequestId.current = null;
  };

  const handleReplyInputChange = value => {
    setReplyInput(value);
    replyRequestId.current = null;
  };

  const handlePostReply = async commentId => {
    const text = replyInput.trim();
    if (!text || isPostingReply) return;

    if (!replyRequestId.current) replyRequestId.current = newClientRequestId();
    setIsPostingReply(true);
    try {
      const res = await axios.post(ENDPOINTS.EVENT_COMMENTS(activityId), {
        text,
        visibility: replyVisibility,
        parentId: commentId,
        clientRequestId: replyRequestId.current,
      });
      const saved = toViewComment(res.data);
      setComments(prev =>
        prev.map(comment =>
          comment.id === commentId && !comment.replies.some(r => r.id === saved.id)
            ? { ...comment, replies: [...comment.replies, saved] }
            : comment,
        ),
      );
      setReplyInput('');
      setReplyingTo(null);
      replyRequestId.current = null;
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to post reply. Your draft was kept.'));
    } finally {
      setIsPostingReply(false);
    }
  };

  // Applies update to the comment or reply with the given id.
  const updateCommentInState = (id, update) =>
    setComments(prev =>
      prev.map(comment =>
        comment.id === id
          ? update(comment)
          : {
              ...comment,
              replies: comment.replies.map(reply => (reply.id === id ? update(reply) : reply)),
            },
      ),
    );

  const startEditing = item => {
    setEditingId(item.id);
    setEditInput(item.text);
    setEditVisibility(item.visibility);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditInput('');
  };

  const handleSaveEdit = async () => {
    const text = editInput.trim();
    if (!text || isSavingEdit) return;

    setIsSavingEdit(true);
    try {
      const res = await axios.patch(ENDPOINTS.EVENT_COMMENT(activityId, editingId), {
        text,
        visibility: editVisibility,
      });
      const saved = toViewComment(res.data);
      updateCommentInState(editingId, item => ({
        ...item,
        text: saved.text,
        visibility: saved.visibility,
        edited: true,
      }));
      cancelEditing();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to save your changes. Your edit was kept.'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDelete = async item => {
    // eslint-disable-next-line no-alert
    if (!window.confirm('Delete this comment?')) return;

    try {
      const { data } = await axios.delete(ENDPOINTS.EVENT_COMMENT(activityId, item.id));
      if (!item.parentId) {
        if (data.softDeleted) {
          updateCommentInState(item.id, comment => ({
            ...comment,
            name: 'Deleted comment',
            text: 'This comment was deleted.',
            profilePic: DEFAULT_PROFILE_PIC,
            isDeleted: true,
            isOwn: false,
          }));
        } else {
          setComments(prev => prev.filter(c => c.id !== item.id));
          setTotalComments(prev => Math.max(0, prev - 1));
        }
      } else if (data.parentRemoved) {
        setComments(prev => prev.filter(c => c.id !== item.parentId));
        setTotalComments(prev => Math.max(0, prev - 1));
      } else {
        setComments(prev =>
          prev.map(c =>
            c.id === item.parentId
              ? { ...c, replies: c.replies.filter(reply => reply.id !== item.id) }
              : c,
          ),
        );
      }
      if (editingId === item.id) cancelEditing();
    } catch (err) {
      toast.error(apiErrorMessage(err, 'Failed to delete comment.'));
    }
  };

  const handlePostFeedback = () => {
    if (!feedbackInput.trim()) {
      return;
    }
    if (feedbackRating === 0) {
      return;
    }

    // Sanitize the input to prevent XSS
    const sanitizedText = sanitizeInput(feedbackInput);
    if (!sanitizedText) return;

    const postTime = new Date(); // Fixed timestamp at moment of posting
    const newFeedback = {
      id: Date.now(), // Use timestamp for unique ID
      name: 'Your Name',
      profilePic: '/pfp-default.png',
      createdAt: postTime, // Fixed timestamp that won't change
      fixedTimestamp: 'Just now', // This will remain "Just now" and not update
      rating: feedbackRating,
      text: sanitizedText,
      helpful: 0,
    };

    setFeedbacks(prevFeedbacks => [newFeedback, ...prevFeedbacks]);
    setFeedbackInput('');
    setFeedbackRating(0);
  };

  const handleHelpfulClick = feedbackId => {
    setFeedbacks(prevFeedbacks =>
      prevFeedbacks.map(feedback => {
        if (feedback.id !== feedbackId) return feedback;

        const hasLiked = feedback.hasLiked ?? false;

        return {
          ...feedback,
          helpful: hasLiked ? feedback.helpful - 1 : feedback.helpful + 1,
          hasLiked: !hasLiked,
        };
      }),
    );
  };

  const handleFlagClick = feedbackId => {
    // In a real application, this would make an API call to report the feedback
    // For now, we'll just silently handle the flag action
    setFeedbacks(prevFeedbacks =>
      prevFeedbacks.map(feedback =>
        feedback.id === feedbackId ? { ...feedback, flagged: true } : feedback,
      ),
    );
  };

  const handleDateClick = date => {
    setSelectedDate(date);
  };

  const handlePrevMonth = () => {
    const newMonth = new Date(currentMonth);
    newMonth.setMonth(newMonth.getMonth() - 1);
    setCurrentMonth(newMonth);
  };

  const handleNextMonth = () => {
    const newMonth = new Date(currentMonth);
    newMonth.setMonth(newMonth.getMonth() + 1);
    setCurrentMonth(newMonth);
  };

  const isEventDate = date => {
    return eventDates.some(
      eventDate =>
        eventDate.getDate() === date.getDate() &&
        eventDate.getMonth() === date.getMonth() &&
        eventDate.getFullYear() === date.getFullYear(),
    );
  };

  const isSameDate = (date1, date2) => {
    return (
      date1 &&
      date2 &&
      date1.getDate() === date2.getDate() &&
      date1.getMonth() === date2.getMonth() &&
      date1.getFullYear() === date2.getFullYear()
    );
  };

  const generateCalendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();

    // Get first day of the month and how many days in month
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];

    // Add empty cells for days before the first day of the month
    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null);
    }

    // Add all days of the month
    for (let day = 1; day <= daysInMonth; day++) {
      days.push(new Date(year, month, day));
    }

    return days;
  };

  const renderStars = (rating, isInteractive = false, onRatingChange = null) => {
    return (
      <div className={styles.feedbackStarsContainer}>
        {[1, 2, 3, 4, 5].map(star => (
          <button
            key={star}
            type="button"
            className={`${styles.feedbackStarBtn} ${
              star <= rating ? styles.feedbackStarSelected : ''
            }`}
            style={{
              cursor: isInteractive ? 'pointer' : 'default',
            }}
            onClick={() => isInteractive && onRatingChange && onRatingChange(star)}
            disabled={!isInteractive}
          >
            ★
          </button>
        ))}
      </div>
    );
  };

  /**
   * Filter and sort feedbacks based on search, filter, and sort criteria
   *
   * Search Parameters:
   * - Reviewer name (feedback.name): Searches in the reviewer's name
   * - Feedback text (feedback.text): Searches in the feedback comment/description
   *
   * The search uses case-insensitive partial matching (contains) for both fields.
   */
  const filteredFeedbacks = feedbacks
    .filter(feedback => {
      // Search logic: check if search term matches reviewer name or feedback text
      const searchTerm = feedbackSearch.trim().toLowerCase();
      let matchesSearch = true;

      if (searchTerm) {
        const reviewerName = (feedback.name || '').toLowerCase();
        const feedbackText = (feedback.text || '').toLowerCase();

        // Explicit search matching: check both fields with OR logic
        matchesSearch = reviewerName.includes(searchTerm) || feedbackText.includes(searchTerm);
      }

      // Rating filter logic
      const matchesFilter =
        feedbackFilter === 'All' || feedback.rating.toString() === feedbackFilter;

      return matchesSearch && matchesFilter;
    })
    .sort((a, b) => {
      // Sort by creation date with null safety
      const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
      const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);

      if (feedbackSort === 'Oldest') return dateA - dateB;
      if (feedbackSort === 'Highest Rated') return b.rating - a.rating;
      if (feedbackSort === 'Lowest Rated') return a.rating - b.rating;
      return new Date(b.timestamp) - new Date(a.timestamp); // Newest
    });

  useEffect(() => {
    dispatch(fetchMembersList());
  }, [dispatch]);

  const [sortBy, setSortBy] = useState('name-asc');

  const sortedMembers = [...members].sort((a, b) => {
    const aVal = a.name.toLowerCase();
    const bVal = b.name.toLowerCase();

    if (sortBy === 'name-asc') return aVal.localeCompare(bVal);
    if (sortBy === 'name-desc') return bVal.localeCompare(aVal);

    return 0;
  });

  const renderVisibilitySelect = (value, onChange, label) => (
    <select
      className={styles.visibilitySelect}
      aria-label={label}
      value={value}
      onChange={e => onChange(e.target.value)}
    >
      <option value="Public">Public</option>
      <option value="Private">Private (only you)</option>
    </select>
  );

  const renderEditForm = () => (
    <div className={styles.editForm}>
      <textarea
        className={styles.commentInput}
        rows={2}
        aria-label="Edit comment"
        maxLength={5000}
        value={editInput}
        onChange={e => setEditInput(e.target.value)}
      />
      <div className={styles.editFormActions}>
        {renderVisibilitySelect(editVisibility, setEditVisibility, 'Edited comment visibility')}
        <button
          type="button"
          className={styles.replySubmitBtn}
          onClick={handleSaveEdit}
          disabled={isSavingEdit || !editInput.trim()}
        >
          {isSavingEdit ? 'Saving...' : 'Save'}
        </button>
        <button type="button" className={styles.replyCancelBtn} onClick={cancelEditing}>
          Cancel
        </button>
      </div>
    </div>
  );

  // Edit/Delete are shown only on the signed-in user's own comments (the API enforces this too).
  const renderOwnerActions = item =>
    item.isOwn &&
    editingId !== item.id && (
      <>
        <button type="button" className={styles.replyBtn} onClick={() => startEditing(item)}>
          Edit
        </button>
        <button type="button" className={styles.replyBtn} onClick={() => handleDelete(item)}>
          Delete
        </button>
      </>
    );

  if (eventLoading || eventError || !event) {
    return (
      <div className={styles.container}>
        <div className={styles.pageStatus} role={eventError ? 'alert' : 'status'}>
          {eventLoading ? 'Loading event...' : eventError || 'Event not found.'}
        </div>
      </div>
    );
  }

  const attendees = event.resources || [];
  const visibleAttendees = attendees.slice(0, 5);
  const eventTimeRange = [formatEventTime(event.startTime), formatEventTime(event.endTime)]
    .filter(Boolean)
    .join(' - ');

  return (
    <div className={styles.container}>
      {/* Event Card */}
      <div className={styles.eventCard}>
        <div>
          {event.coverImage ? (
            <img src={event.coverImage} alt={event.title} className={styles.eventImage} />
          ) : (
            <div className={styles.eventImage}>{event.status}</div>
          )}
        </div>
        <div className={styles.eventDetails}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: 8 }}>
            <span className={styles.eventMetaItem}>{event.type || 'Event'}</span>
            {event.location && <span className={styles.eventMetaItem}>/ {event.location}</span>}
          </div>
          <div className={styles.eventTitle}>{event.title}</div>
          <div className={styles.eventMeta}>
            <span className={styles.eventMetaItem}>Date: {formatEventDate(event.date)}</span>
            {eventTimeRange && <span className={styles.eventMetaItem}>Time: {eventTimeRange}</span>}
            {event.organizer && (
              <span className={styles.eventMetaItem}>Organizer: {event.organizer}</span>
            )}
          </div>
          <div className={styles.eventMeta}>
            <span className={styles.eventMetaItem}>
              Capacity: {event.currentAttendees ?? 0} / {event.maxAttendees ?? '-'}
            </span>
            <span className={styles.eventStatus}>{event.status}</span>
          </div>
          {visibleAttendees.length > 0 && (
            <div className={styles.eventAvatars}>
              {visibleAttendees.map((attendee, i) => (
                <img
                  key={attendee._id || i}
                  src={attendee.profilePic || DEFAULT_PROFILE_PIC}
                  alt={attendee.name || 'attendee'}
                  className={styles.avatar}
                />
              ))}
              {attendees.length > visibleAttendees.length && (
                <span>+{attendees.length - visibleAttendees.length}</span>
              )}
            </div>
          )}
        </div>
        <div className={styles.calendar}>
          {/* Calendar Header with Navigation */}
          <div className={styles.calendarHeader}>
            <button type="button" onClick={handlePrevMonth} className={styles.calendarNavBtn}>
              &#8249;
            </button>
            <div className={styles.calendarMonth}>
              {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </div>
            <button type="button" onClick={handleNextMonth} className={styles.calendarNavBtn}>
              &#8250;
            </button>
          </div>

          {/* Calendar Grid */}
          <table className={styles.calendarTable}>
            <thead>
              <tr>
                <th className={styles.calendarWeekday}>S</th>
                <th className={styles.calendarWeekday}>M</th>
                <th className={styles.calendarWeekday}>T</th>
                <th className={styles.calendarWeekday}>W</th>
                <th className={styles.calendarWeekday}>T</th>
                <th className={styles.calendarWeekday}>F</th>
                <th className={styles.calendarWeekday}>S</th>
              </tr>
            </thead>
            <tbody>
              {(() => {
                const days = generateCalendarDays();
                const weeks = [];
                for (let i = 0; i < days.length; i += 7) {
                  weeks.push(days.slice(i, i + 7));
                }
                return weeks.map((week, weekIndex) => (
                  <tr key={weekIndex}>
                    {week.map((date, dayIndex) => (
                      <td key={dayIndex}>
                        {date ? (
                          <button
                            type="button"
                            onClick={() => handleDateClick(date)}
                            className={styles.calendarDayBtn}
                            style={{
                              backgroundColor: isSameDate(selectedDate, date)
                                ? '#1976d2'
                                : isEventDate(date)
                                ? '#4caf50'
                                : 'transparent',
                              color:
                                isSameDate(selectedDate, date) || isEventDate(date)
                                  ? 'white'
                                  : 'inherit',
                              fontWeight: isEventDate(date) ? 'bold' : 'normal',
                            }}
                            title={isEventDate(date) ? 'Event Date' : ''}
                          >
                            {date.getDate()}
                            {isEventDate(date) && !isSameDate(selectedDate, date) && (
                              <div className={styles.calendarDayDot}></div>
                            )}
                          </button>
                        ) : (
                          <div className={styles.calendarDayEmpty}></div>
                        )}
                      </td>
                    ))}
                  </tr>
                ));
              })()}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'Description' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('Description')}
        >
          Description
        </button>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'Analysis' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('Analysis')}
        >
          Analysis
        </button>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'Resource' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('Resource')}
        >
          Resource
        </button>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === 'Engagement' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('Engagement')}
        >
          Engagement
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'Members List' ? styles.tabActive : ''}`}
          onClick={() => setActiveTab('Members List')}
        >
          Members List
        </button>
      </div>

      {/* Engagement Tab Content */}
      {activeTab === 'Engagement' && (
        <div>
          <div className={styles.commentTabs}>
            <button
              type="button"
              className={`${styles.commentTabBtn} ${
                commentTab === 'Comment' ? styles.commentTabBtnActive : ''
              }`}
              onClick={() => setCommentTab('Comment')}
            >
              Comment
            </button>
            <button
              type="button"
              className={`${styles.commentTabBtn} ${
                commentTab === 'Feedback' ? styles.commentTabBtnActive : ''
              }`}
              onClick={() => setCommentTab('Feedback')}
            >
              Feedback
            </button>
          </div>

          {/* Comment Section */}
          {commentTab === 'Comment' && (
            <div>
              <div className={styles.commentHeaderRow}>
                <span className={styles.commentCount}>
                  Comment <span className={styles.commentCountNumber}>{totalComments}</span>
                </span>
                <button type="button" className={styles.sortBtn} onClick={toggleSortType}>
                  <span style={{ fontSize: '1.1em' }}>⇅</span> {sortType}
                </button>
              </div>
              <div className={styles.commentBox}>
                <img src={DEFAULT_PROFILE_PIC} alt="profile" className={styles.commentProfilePic} />
                <textarea
                  className={styles.commentInput}
                  rows={2}
                  placeholder="Write a comment..."
                  aria-label="Write a comment"
                  maxLength={5000}
                  value={commentInput}
                  onChange={e => handleCommentInputChange(e.target.value)}
                />
                {renderVisibilitySelect(
                  commentVisibility,
                  setCommentVisibility,
                  'Comment visibility',
                )}
                <button
                  type="button"
                  className={styles.postBtn}
                  onClick={handlePostComment}
                  disabled={isPosting || !commentInput.trim()}
                >
                  {isPosting ? 'Posting...' : 'Post'}
                </button>
              </div>
              {commentsLoading && (
                <div className={styles.commentsStatus} role="status">
                  Loading comments...
                </div>
              )}
              {!commentsLoading && commentsError && (
                <div className={styles.commentsStatus} role="alert">
                  {commentsError}
                </div>
              )}
              {!commentsLoading && !commentsError && comments.length === 0 && (
                <div className={styles.commentsStatus}>No comments yet. Start the discussion!</div>
              )}
              <div className={styles.commentsList}>
                {comments.map(comment => (
                  <div key={comment.id} className={styles.commentItem}>
                    <div className={styles.commentTopRow}>
                      <img
                        src={comment.profilePic}
                        alt="profile"
                        className={styles.commentProfilePic}
                      />
                      <span className={styles.commentName}>{comment.name}</span>
                      <span className={styles.commentTimestamp}>
                        {getRelativeTime(comment.createdAt)}
                        {comment.edited && !comment.isDeleted && ' (edited)'}
                      </span>
                      {!comment.isDeleted && (
                        <span className={styles.commentVisibility}>{comment.visibility}</span>
                      )}
                    </div>
                    {editingId === comment.id ? (
                      renderEditForm()
                    ) : (
                      <div
                        className={`${styles.commentText} ${
                          comment.isDeleted ? styles.commentDeletedText : ''
                        }`}
                      >
                        {comment.text}
                      </div>
                    )}
                    {!comment.isDeleted && (
                      <div className={styles.commentActionsRow}>
                        <button
                          type="button"
                          aria-label="Upvote comment"
                          aria-pressed={comment.userVote === 'up'}
                          onClick={() => handleVote(comment.id, 'up')}
                          className={styles.upvoteBtn}
                        >
                          <span style={{ fontSize: '1.1em' }}>↑</span>
                          <span className={styles.voteCount}>{comment.upvotes}</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Downvote comment"
                          aria-pressed={comment.userVote === 'down'}
                          onClick={() => handleVote(comment.id, 'down')}
                          className={styles.downvoteBtn}
                        >
                          <span style={{ fontSize: '1.1em' }}>↓</span>
                          <span className={styles.voteCount}>{comment.downvotes}</span>
                        </button>
                        <button
                          type="button"
                          className={styles.replyBtn}
                          onClick={() => handleReplyClick(comment.id)}
                        >
                          <span style={{ fontSize: '1.1em' }}>💬</span>
                          <span style={{ fontSize: '0.9rem', marginLeft: '4px' }}>Reply</span>
                        </button>
                        {renderOwnerActions(comment)}
                      </div>
                    )}

                    {/* Reply Form */}
                    {replyingTo === comment.id && (
                      <div className={styles.replyFormContainer}>
                        <div className={styles.replyFormInner}>
                          <img
                            src={DEFAULT_PROFILE_PIC}
                            alt="profile"
                            className={styles.replyProfilePic}
                          />
                          <textarea
                            className={styles.replyTextarea}
                            placeholder={`Reply to ${comment.name}...`}
                            aria-label={`Reply to ${comment.name}`}
                            maxLength={5000}
                            value={replyInput}
                            onChange={e => handleReplyInputChange(e.target.value)}
                          />
                          {renderVisibilitySelect(
                            replyVisibility,
                            setReplyVisibility,
                            'Reply visibility',
                          )}
                          <button
                            type="button"
                            className={styles.replySubmitBtn}
                            onClick={() => handlePostReply(comment.id)}
                            disabled={isPostingReply || !replyInput.trim()}
                          >
                            {isPostingReply ? 'Replying...' : 'Reply'}
                          </button>
                          <button
                            type="button"
                            className={styles.replyCancelBtn}
                            onClick={() => setReplyingTo(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Display Replies */}
                    {comment.replies && comment.replies.length > 0 && (
                      <div className={styles.repliesContainer}>
                        {comment.replies.map(reply => (
                          <div key={reply.id} className={styles.replyCard}>
                            <div className={styles.replyCardHeader}>
                              <img
                                src={reply.profilePic}
                                alt="profile"
                                className={styles.replyCardProfilePic}
                              />
                              <span className={styles.replyCardName}>{reply.name}</span>
                              <span className={styles.replyCardTimestamp}>
                                {getRelativeTime(reply.createdAt)}
                                {reply.edited && ' (edited)'}
                              </span>
                              <span className={styles.commentVisibility}>{reply.visibility}</span>
                            </div>
                            {editingId === reply.id ? (
                              renderEditForm()
                            ) : (
                              <div className={styles.replyCardText}>{reply.text}</div>
                            )}
                            {reply.isOwn && editingId !== reply.id && (
                              <div className={styles.commentActionsRow}>
                                {renderOwnerActions(reply)}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {hasMoreComments && (
                <button
                  type="button"
                  className={styles.loadMoreBtn}
                  onClick={handleLoadMore}
                  disabled={isLoadingMore}
                >
                  {isLoadingMore ? 'Loading...' : 'Load More'}
                </button>
              )}
            </div>
          )}

          {/* Feedback Section */}
          {commentTab === 'Feedback' && (
            <div>
              {/* Feedback Stats */}
              <div className={styles.feedbackStats}>
                <div className={styles.feedbackStatsLeft}>
                  <div className={styles.feedbackStatsRating}>
                    {(feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length).toFixed(
                      1,
                    )}
                  </div>
                  <div className={styles.feedbackStatsStars}>
                    {renderStars(
                      Math.round(
                        feedbacks.reduce((sum, f) => sum + f.rating, 0) / feedbacks.length,
                      ),
                    )}
                  </div>
                  <div className={styles.feedbackStatsReviews}>
                    Based on {feedbacks.length} reviews
                  </div>
                </div>
                <div className={styles.feedbackStatsRight}>
                  <div className={styles.feedbackStatsCount}>
                    Feedback: {filteredFeedbacks.length}
                  </div>
                </div>
              </div>

              {/* Feedback Form */}
              <div className={styles.commentBox} style={{ marginBottom: '20px' }}>
                <img src="/pfp-default.png" alt="profile" className={styles.commentProfilePic} />
                <div className={styles.feedbackFormWrapper}>
                  <div style={{ marginBottom: '10px' }}>
                    <div className={styles.feedbackRatingLabel}>Rating *</div>
                    {renderStars(feedbackRating, true, setFeedbackRating)}
                  </div>
                  <textarea
                    className={styles.commentInput}
                    rows={3}
                    placeholder="Share your feedback about this event..."
                    value={feedbackInput}
                    onChange={e => setFeedbackInput(e.target.value)}
                  />
                </div>
                <button className={styles.postBtn} onClick={handlePostFeedback} type="button">
                  Post Feedback
                </button>
              </div>

              {/* Search and Filter Controls */}
              <div className={styles.feedbackControlsContainer}>
                <input
                  type="text"
                  placeholder="Search by reviewer name or feedback text..."
                  value={feedbackSearch}
                  onChange={e => setFeedbackSearch(e.target.value)}
                  className={styles.feedbackSearchInput}
                />
                <select
                  value={feedbackSort}
                  onChange={e => setFeedbackSort(e.target.value)}
                  className={styles.feedbackSelect}
                >
                  <option value="Newest">Newest First</option>
                  <option value="Oldest">Oldest First</option>
                  <option value="Highest Rated">Highest Rated</option>
                  <option value="Lowest Rated">Lowest Rated</option>
                </select>
                <select
                  value={feedbackFilter}
                  onChange={e => setFeedbackFilter(e.target.value)}
                  className={styles.feedbackSelect}
                >
                  <option value="All">All Ratings</option>
                  <option value="5">5 Stars</option>
                  <option value="4">4 Stars</option>
                  <option value="3">3 Stars</option>
                  <option value="2">2 Stars</option>
                  <option value="1">1 Star</option>
                </select>
              </div>

              {/* Feedback List */}
              <div className={styles.feedbackList}>
                {filteredFeedbacks.length > 0 ? (
                  filteredFeedbacks.map(feedback => (
                    <div key={feedback.id} className={styles.commentItem}>
                      <div className={styles.commentTopRow}>
                        <img
                          src={feedback.profilePic}
                          alt="profile"
                          className={styles.commentProfilePic}
                        />
                        <span className={styles.commentName}>{feedback.name}</span>
                        <span className={styles.commentTimestamp}>
                          {feedback.fixedTimestamp || feedback.timestamp}
                        </span>
                        <div className={styles.feedbackRatingContainer}>
                          {renderStars(feedback.rating)}
                          <span className={styles.feedbackRatingText}>({feedback.rating}/5)</span>
                        </div>
                      </div>
                      <div className={styles.commentText}>{feedback.text}</div>
                      <div className={styles.commentActionsRow}>
                        <button
                          type="button"
                          className={styles.upvoteBtn}
                          aria-label="Helpful"
                          aria-pressed={Boolean(feedback.hasLiked)}
                          title="Helpful"
                          onClick={() => handleHelpfulClick(feedback.id)}
                        >
                          <span style={{ fontSize: '1.1em' }}>👍</span>
                          <span style={{ fontSize: '0.9rem', marginLeft: '4px' }}>
                            {feedback.helpful}
                          </span>
                        </button>
                        <button
                          type="button"
                          className={styles.replyBtn}
                          title="Report"
                          onClick={() => handleFlagClick(feedback.id)}
                        >
                          <span style={{ fontSize: '1.1em' }}>🚩</span>
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className={styles.feedbackEmpty}>
                    <h3>No feedback found</h3>
                    <p>
                      {feedbackSearch || feedbackFilter !== 'All'
                        ? 'Try adjusting your search or filters.'
                        : 'Be the first to share your feedback!'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Members List */}
      {activeTab === 'Members List' && (
        <div
          className={`${styles.membersListContainer} ${darkMode ? styles.membersListDarkMode : ''}`}
        >
          <div className={styles.headerRow}>
            <h2 className={styles.title}>Members List</h2>

            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value)}
              className={styles.select}
            >
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
            </select>
          </div>

          <table className={styles.table}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
              </tr>
            </thead>

            <tbody>
              {sortedMembers.map((m, index) => (
                <tr key={index}>
                  <td>{m.name}</td>
                  <td>{m.role}</td>
                  <td>
                    <StatusBadge status={m.status} />
                  </td>
                  <td>{m.joined}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default ActivityComments;
