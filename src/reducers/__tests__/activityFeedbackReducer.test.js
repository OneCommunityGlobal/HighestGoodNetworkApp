const requests = [
  ['FETCH_FEEDBACK', 'isLoading', 'error'],
  ['SUBMIT_FEEDBACK', 'isSubmitting', 'submitError'],
  ['UPDATE_FEEDBACK', 'isUpdating', 'updateError'],
  ['DELETE_FEEDBACK', 'isDeleting', 'deleteError'],
  ['MARK_FEEDBACK_HELPFUL', 'isMarkingHelpful', 'helpfulError'],
  ['REPORT_FEEDBACK', 'isReporting', 'reportError'],
];

const actionTypes = [
  ...requests.flatMap(([type]) => ['BEGIN', 'SUCCESS', 'ERROR'].map(result => `${type}_${result}`)),
  'CLEAR_FEEDBACK_STATE',
];
const mockFeedbackActions = () => ({
  FEEDBACK_TYPES: Object.fromEntries(actionTypes.map(type => [type, type])),
});

let activityFeedbackReducer;

beforeAll(async () => {
  if (typeof vi === 'undefined') {
    jest.doMock('../../actions/activityFeedback', mockFeedbackActions, { virtual: true });
    ({ default: activityFeedbackReducer } = await import('../activityFeedbackReducer'));
    return;
  }

  // The action module is missing. SSR lets Vitest handle unresolved imports as mocks.
  // Keep jsdom for the shared setup file and restore the transform mode after the import.
  const { builtinEnvironments } = await import('vitest/environments');
  const { jsdom } = builtinEnvironments;
  const originalMode = jsdom.transformMode;
  jsdom.transformMode = 'ssr';
  try {
    // Vitest matches an unresolved import by its original specifier.
    vi.doMock('../actions/activityFeedback', mockFeedbackActions);
    // Also match the resolved path if the action module is added later.
    vi.doMock('../../actions/activityFeedback', mockFeedbackActions);
    ({ default: activityFeedbackReducer } = await import('../activityFeedbackReducer'));
  } finally {
    jsdom.transformMode = originalMode;
  }
});

const initialState = {
  feedbacks: [],
  statistics: {
    totalCount: 0,
    averageRating: 0,
    ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  },
  pagination: { currentPage: 1, totalPages: 1, totalItems: 0, itemsPerPage: 10 },
  isLoading: false,
  isSubmitting: false,
  isUpdating: false,
  isDeleting: false,
  isMarkingHelpful: false,
  isReporting: false,
  error: null,
  submitError: null,
  updateError: null,
  deleteError: null,
  helpfulError: null,
  reportError: null,
  currentFilters: { search: '', rating: 'all', sortBy: 'newest' },
};

const firstFeedback = Object.freeze({
  id: 'feedback-1',
  rating: 5,
  comment: 'Well organized',
  helpfulCount: 2,
  isHelpfulByCurrentUser: true,
  isReportedByCurrentUser: false,
});
const secondFeedback = Object.freeze({ id: 'feedback-2', rating: 3, comment: 'Started late' });
const feedbacks = Object.freeze([firstFeedback, secondFeedback]);
const statistics = Object.freeze({
  totalCount: 2,
  averageRating: 4,
  ratingDistribution: Object.freeze({ 1: 0, 2: 0, 3: 1, 4: 0, 5: 1 }),
});
const pagination = Object.freeze({ currentPage: 2, totalPages: 2, totalItems: 2, itemsPerPage: 1 });
const currentFilters = Object.freeze({ search: 'activity', rating: '5', sortBy: 'oldest' });

const populatedState = Object.freeze({
  ...initialState,
  feedbacks,
  statistics,
  pagination,
  currentFilters,
});
const emptyState = Object.freeze({
  ...initialState,
  feedbacks: Object.freeze([]),
  statistics: Object.freeze({
    ...initialState.statistics,
    ratingDistribution: Object.freeze({ ...initialState.statistics.ratingDistribution }),
  }),
});

const previousErrors = Object.fromEntries(requests.map(([, , error]) => [error, 'Previous error']));
const pendingRequests = Object.fromEntries(requests.map(([, loading]) => [loading, true]));

function completeRequest(type, payload, state = populatedState) {
  const [, loading, error] = requests.find(([requestType]) => requestType === type);
  const pendingState = Object.freeze({ ...state, [loading]: true, [error]: 'Previous error' });
  const nextState = activityFeedbackReducer(pendingState, { type: `${type}_SUCCESS`, payload });

  expect(nextState).not.toBe(pendingState);
  expect(nextState[loading]).toBe(false);
  expect(nextState[error]).toBeNull();
  return nextState;
}

describe('activityFeedbackReducer', () => {
  it('initializes state for an unknown action', () => {
    expect(activityFeedbackReducer(undefined, { type: 'UNKNOWN_ACTION' })).toStrictEqual(
      initialState,
    );
  });

  it.each([{ type: 'UNKNOWN_ACTION', payload: {} }, {}, { type: null }])(
    'returns the original state for an unrecognized action %j',
    action => {
      expect(activityFeedbackReducer(populatedState, action)).toBe(populatedState);
    },
  );

  it('CLEAR_FEEDBACK_STATE resets feedback, request status, errors, and filters', () => {
    const state = Object.freeze({ ...populatedState, ...pendingRequests, ...previousErrors });

    expect(activityFeedbackReducer(state, { type: 'CLEAR_FEEDBACK_STATE' })).toStrictEqual(
      initialState,
    );
  });

  describe.each(requests)('%s request status', (type, loading, error) => {
    it('sets the loading flag and clears the previous error on BEGIN', () => {
      const state = Object.freeze({ ...populatedState, ...previousErrors });
      const nextState = activityFeedbackReducer(state, { type: `${type}_BEGIN` });

      expect(nextState).toStrictEqual({ ...state, [loading]: true, [error]: null });
      expect(nextState.feedbacks).toBe(state.feedbacks);
    });

    it('clears its loading flag and records the error payload on ERROR', () => {
      const state = Object.freeze({ ...populatedState, ...pendingRequests, ...previousErrors });
      const payload = 'Request failed';
      const nextState = activityFeedbackReducer(state, { type: `${type}_ERROR`, payload });
      const expectedFeedbacks = type === 'FETCH_FEEDBACK' ? [] : state.feedbacks;

      expect(nextState).toStrictEqual({
        ...state,
        [loading]: false,
        [error]: payload,
        feedbacks: expectedFeedbacks,
      });
      expect(nextState.statistics).toBe(state.statistics);
      expect(nextState.pagination).toBe(state.pagination);
    });
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
  ])('stores %s as the error payload', (_, payload) => {
    const state = Object.freeze({
      ...populatedState,
      isSubmitting: true,
      submitError: 'Old error',
    });
    const nextState = activityFeedbackReducer(state, { type: 'SUBMIT_FEEDBACK_ERROR', payload });

    expect(nextState).toStrictEqual({ ...state, isSubmitting: false, submitError: payload });
  });

  describe('FETCH_FEEDBACK_SUCCESS', () => {
    it('replaces feedback, statistics, and pagination while keeping the current filters', () => {
      const payload = {
        feedbacks: [{ id: 'feedback-3', rating: 4 }],
        statistics: { totalCount: 1, averageRating: 4, ratingDistribution: { 4: 1 } },
        pagination: { currentPage: 1, totalPages: 1, totalItems: 1, itemsPerPage: 10 },
      };

      expect(completeRequest('FETCH_FEEDBACK', payload)).toStrictEqual({
        ...populatedState,
        ...payload,
      });
    });

    it('accepts an empty result and assigns missing and null fields as supplied', () => {
      const payload = { feedbacks: [], pagination: null };
      const nextState = completeRequest('FETCH_FEEDBACK', payload);

      expect(nextState).toStrictEqual({
        ...populatedState,
        feedbacks: [],
        statistics: undefined,
        pagination: null,
      });
    });
  });

  describe('SUBMIT_FEEDBACK_SUCCESS', () => {
    it('prepends the new feedback and increments the total while preserving other statistics', () => {
      const payload = { id: 'feedback-3', rating: 4, comment: 'Great turnout' };
      const nextState = completeRequest('SUBMIT_FEEDBACK', payload);

      expect(nextState).toStrictEqual({
        ...populatedState,
        feedbacks: [payload, firstFeedback, secondFeedback],
        statistics: { ...statistics, totalCount: 3 },
      });
      expect(nextState.feedbacks[1]).toBe(firstFeedback);
      expect(nextState.feedbacks[2]).toBe(secondFeedback);
    });

    it('adds the first feedback to an empty list', () => {
      const payload = { id: 'feedback-1', rating: 5, comment: null };
      const nextState = completeRequest('SUBMIT_FEEDBACK', payload, emptyState);

      expect(nextState.feedbacks).toStrictEqual([payload]);
      expect(nextState.statistics).toStrictEqual({ ...emptyState.statistics, totalCount: 1 });
    });
  });

  describe('UPDATE_FEEDBACK_SUCCESS', () => {
    it('replaces the matching feedback while preserving list order and other entries', () => {
      const payload = { id: firstFeedback.id, rating: 4, comment: null };
      const nextState = completeRequest('UPDATE_FEEDBACK', payload);

      expect(nextState).toStrictEqual({ ...populatedState, feedbacks: [payload, secondFeedback] });
      expect(nextState.feedbacks[1]).toBe(secondFeedback);
    });

    it('keeps all entries when the payload has no id', () => {
      const nextState = completeRequest('UPDATE_FEEDBACK', {});

      expect(nextState).toStrictEqual(populatedState);
    });
  });

  describe('DELETE_FEEDBACK_SUCCESS', () => {
    it('removes the matching feedback and decrements the total', () => {
      const nextState = completeRequest('DELETE_FEEDBACK', firstFeedback.id);

      expect(nextState).toStrictEqual({
        ...populatedState,
        feedbacks: [secondFeedback],
        statistics: { ...statistics, totalCount: 1 },
      });
      expect(nextState.feedbacks[0]).toBe(secondFeedback);
    });

    it('keeps the total at zero when deleting from an empty list', () => {
      const nextState = completeRequest('DELETE_FEEDBACK', null, emptyState);

      expect(nextState).toStrictEqual(emptyState);
    });

    it('decrements the total even when the id has no matching entry', () => {
      const nextState = completeRequest('DELETE_FEEDBACK', 'missing-id');

      expect(nextState).toStrictEqual({
        ...populatedState,
        statistics: { ...statistics, totalCount: 1 },
      });
    });
  });

  describe('MARK_FEEDBACK_HELPFUL_SUCCESS', () => {
    it.each([
      ['marks', 3, true],
      ['unmarks', 0, false],
    ])('%s only the matching feedback as helpful', (_, helpfulCount, isHelpful) => {
      const payload = { feedbackId: firstFeedback.id, helpfulCount, isHelpful };
      const nextState = completeRequest('MARK_FEEDBACK_HELPFUL', payload);

      expect(nextState).toStrictEqual({
        ...populatedState,
        feedbacks: [
          { ...firstFeedback, helpfulCount, isHelpfulByCurrentUser: isHelpful },
          secondFeedback,
        ],
      });
      expect(nextState.feedbacks[0]).not.toBe(firstFeedback);
      expect(nextState.feedbacks[1]).toBe(secondFeedback);
    });

    it('assigns a null count and an undefined flag from a partial payload', () => {
      const payload = { feedbackId: firstFeedback.id, helpfulCount: null };
      const nextState = completeRequest('MARK_FEEDBACK_HELPFUL', payload);

      expect(nextState.feedbacks[0]).toStrictEqual({
        ...firstFeedback,
        helpfulCount: null,
        isHelpfulByCurrentUser: undefined,
      });
    });
  });

  describe('REPORT_FEEDBACK_SUCCESS', () => {
    it('marks only the matching feedback as reported by the current user', () => {
      const nextState = completeRequest('REPORT_FEEDBACK', firstFeedback.id);

      expect(nextState).toStrictEqual({
        ...populatedState,
        feedbacks: [{ ...firstFeedback, isReportedByCurrentUser: true }, secondFeedback],
      });
      expect(nextState.feedbacks[0]).not.toBe(firstFeedback);
      expect(nextState.feedbacks[1]).toBe(secondFeedback);
    });

    it('keeps all entries when the id is missing', () => {
      const nextState = completeRequest('REPORT_FEEDBACK');

      expect(nextState).toStrictEqual(populatedState);
    });
  });

  it.each(['FETCH_FEEDBACK_SUCCESS', 'UPDATE_FEEDBACK_SUCCESS', 'MARK_FEEDBACK_HELPFUL_SUCCESS'])(
    '%s throws when a populated state receives a null payload',
    type => {
      expect(() => activityFeedbackReducer(populatedState, { type, payload: null })).toThrow(
        TypeError,
      );
    },
  );

  describe('UPDATE_FEEDBACK_FILTERS', () => {
    it('updates supplied filters and preserves the other filters and feedback', () => {
      const nextState = activityFeedbackReducer(populatedState, {
        type: 'UPDATE_FEEDBACK_FILTERS',
        payload: { search: 'workshop' },
      });

      expect(nextState).toStrictEqual({
        ...populatedState,
        currentFilters: { ...currentFilters, search: 'workshop' },
      });
      expect(nextState.currentFilters).not.toBe(currentFilters);
      expect(nextState.feedbacks).toBe(feedbacks);
    });

    it('allows null and undefined values to replace existing filter values', () => {
      const payload = { rating: null, sortBy: undefined };
      const nextState = activityFeedbackReducer(populatedState, {
        type: 'UPDATE_FEEDBACK_FILTERS',
        payload,
      });

      expect(nextState.currentFilters).toStrictEqual({ ...currentFilters, ...payload });
    });

    it.each([
      ['empty', {}],
      ['null', null],
      ['undefined', undefined],
    ])('keeps filter values when the payload is %s', (_, payload) => {
      expect(
        activityFeedbackReducer(populatedState, { type: 'UPDATE_FEEDBACK_FILTERS', payload }),
      ).toStrictEqual(populatedState);
    });
  });
});
