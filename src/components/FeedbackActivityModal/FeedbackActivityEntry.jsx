import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import FeedbackActivityModal from './FeedbackActivityModal';
import { addEventFeedback, getEventFeedback } from '../../actions/communityPortal/eventFeedback';

const getLoadErrorMessage = status => {
  if (status === 403) return 'You are not eligible to submit feedback for this event.';
  if (status === 404) return 'This event could not be found.';
  return 'Unable to load feedback for this event.';
};

export default function FeedbackActivityEntry() {
  const [open, setOpen] = useState(false);
  const [initialFeedback, setInitialFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const dispatch = useDispatch();
  const { activityId: eventId } = useParams();
  const mountedRef = useRef(true);
  const authUser = useSelector(state => state.auth?.user || {});
  const userProfile = useSelector(state => state.userProfile || {});
  const name = [
    userProfile.firstName || authUser.firstName,
    userProfile.lastName || authUser.lastName,
  ]
    .filter(Boolean)
    .join(' ');
  const email = userProfile.email || authUser.email || '';

  useEffect(
    () => () => {
      mountedRef.current = false;
    },
    [],
  );

  const loadFeedback = useCallback(
    async (showLoading = true) => {
      if (showLoading) setLoading(true);
      setLoadError('');
      try {
        const feedback = await dispatch(getEventFeedback(eventId));
        if (!mountedRef.current) return;
        setInitialFeedback(feedback);
      } catch (error) {
        if (!mountedRef.current) return;
        setLoadError(getLoadErrorMessage(error.response?.status));
      } finally {
        if (showLoading && mountedRef.current) setLoading(false);
      }
    },
    [dispatch, eventId],
  );

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  const handleSubmit = async payload => {
    const savedFeedback = await dispatch(addEventFeedback(payload));
    setInitialFeedback(
      savedFeedback?.rating
        ? savedFeedback
        : { rating: payload.rating, comments: payload.comments || '' },
    );
    return savedFeedback;
  };

  const handleOpen = () => {
    setOpen(true);
    void loadFeedback(false);
  };

  return (
    <>
      <div>
        <h1>Submit Feedback</h1>
        {loading && <p>Loading your event feedback...</p>}
        {loadError && <p role="alert">{loadError}</p>}
        {!loading && !loadError && (
          <button
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignSelf: 'center',
              border: 'black 3px solid',
            }}
            type="button"
            onClick={handleOpen}
          >
            Open Feedback
          </button>
        )}
      </div>

      <FeedbackActivityModal
        isOpen={open}
        onClose={() => setOpen(false)}
        onSubmit={handleSubmit}
        eventId={eventId}
        name={name}
        email={email}
        initialFeedback={initialFeedback}
      />
    </>
  );
}
