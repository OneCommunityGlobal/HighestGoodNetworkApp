import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
import FeedbackActivityModal from './FeedbackActivityModal';
import { addEventFeedback, getEventFeedback } from '../../actions/communityPortal/eventFeedback';

export default function FeedbackActivityEntry() {
  const [open, setOpen] = useState(false);
  const [initialFeedback, setInitialFeedback] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const dispatch = useDispatch();
  const { activityId: eventId } = useParams();
  const authUser = useSelector(state => state.auth?.user || {});
  const userProfile = useSelector(state => state.userProfile || {});
  const name = [
    userProfile.firstName || authUser.firstName,
    userProfile.lastName || authUser.lastName,
  ]
    .filter(Boolean)
    .join(' ');
  const email = userProfile.email || authUser.email || '';

  useEffect(() => {
    let isCurrent = true;
    setLoading(true);
    setLoadError('');
    Promise.resolve(dispatch(getEventFeedback(eventId)))
      .then(feedback => {
        if (!isCurrent) return;
        setInitialFeedback(feedback);
      })
      .catch(error => {
        if (!isCurrent) return;
        const status = error.response?.status;
        setLoadError(
          status === 403
            ? 'You are not eligible to submit feedback for this event.'
            : status === 404
            ? 'This event could not be found.'
            : 'Unable to load feedback for this event.',
        );
      })
      .finally(() => {
        if (isCurrent) setLoading(false);
      });
    return () => {
      isCurrent = false;
    };
  }, [dispatch, eventId]);

  const handleSubmit = payload => dispatch(addEventFeedback(payload));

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
            onClick={() => setOpen(true)}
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
