import { validateEventFeedback } from '../eventFeedbackValidation';

describe('validateEventFeedback', () => {
  it.each([4, 5])('allows a %i-star rating without a comment', rating => {
    expect(validateEventFeedback({ rating, comment: '', eventId: '507f1f77bcf86cd799439011' })).toEqual({});
  });

  it.each([1, 2, 3])('requires a comment for a %i-star rating', rating => {
    expect(validateEventFeedback({ rating, comment: '   ', eventId: '507f1f77bcf86cd799439011' })).toEqual({
      comment: 'Comments are required for ratings of 1–3 stars.',
    });
  });

  it.each([1, 2, 3])('accepts a %i-star rating with a comment', rating => {
    expect(validateEventFeedback({ rating, comment: 'Could be better', eventId: '507f1f77bcf86cd799439011' })).toEqual({});
  });

  it('rejects a missing rating', () => {
    expect(validateEventFeedback({ comment: 'Useful event', eventId: '507f1f77bcf86cd799439011' })).toEqual({
      rating: 'Please select a rating.',
    });
  });

  it.each(['', 'abc', 0, '507f1f77bcf86cd79943901z'])('rejects an invalid event ID: %s', eventId => {
    expect(validateEventFeedback({ rating: 5, eventId })).toEqual({
      eventId: 'A valid event is required.',
    });
  });
});
