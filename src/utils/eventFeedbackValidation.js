export const isValidEventFeedbackRating = rating =>
  Number.isInteger(Number(rating)) && Number(rating) >= 1 && Number(rating) <= 5;

export const isValidEventId = eventId =>
  typeof eventId === 'string' && /^[a-f\d]{24}$/i.test(eventId);

export const validateEventFeedback = ({ rating, comment, comments, eventId } = {}) => {
  const errors = {};
  const normalizedRating = Number(rating);
  const feedbackComment = comment ?? comments;
  const normalizedComment = typeof feedbackComment === 'string' ? feedbackComment.trim() : '';

  if (!isValidEventFeedbackRating(rating)) {
    errors.rating = 'Please select a rating.';
  }

  if (normalizedRating >= 1 && normalizedRating <= 3 && !normalizedComment) {
    errors.comment = 'Comments are required for ratings of 1–3 stars.';
  }

  if (eventId !== undefined && !isValidEventId(eventId)) {
    errors.eventId = 'A valid event is required.';
  }

  return errors;
};
