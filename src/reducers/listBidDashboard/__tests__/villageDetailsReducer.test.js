import {
  FETCH_ALL_VILLAGES_FAILURE,
  FETCH_ALL_VILLAGES_REQUEST,
  FETCH_ALL_VILLAGES_SUCCESS,
  FETCH_VILLAGE_DETAILS_FAILURE,
  FETCH_VILLAGE_DETAILS_REQUEST,
  FETCH_VILLAGE_DETAILS_SUCCESS,
} from '../../../constants/lbdashboard/villageDetailsConstants';
import villageDetailsReducer from '../villageDetailsReducer';

const initialState = {
  villages: [],
  loading: false,
  error: null,
  villageDetails: {},
};

const northVillage = Object.freeze({ _id: 'north', name: 'North Village' });
const southVillage = Object.freeze({ _id: 'south', name: 'South Village' });
const northDetails = Object.freeze({ ...northVillage, description: 'Near the river' });
const southDetails = Object.freeze({ ...southVillage, description: 'Near the ridge' });

const state = Object.freeze({
  villages: Object.freeze([northVillage, southVillage]),
  loading: false,
  error: 'Previous request failed',
  villageDetails: Object.freeze({ north: northDetails, south: southDetails }),
});
const loadingState = Object.freeze({ ...state, loading: true });

function expectStateUpdate(previous, action, changes) {
  const result = villageDetailsReducer(previous, Object.freeze(action));
  const replacedUntouchedFields = Object.keys(previous).filter(
    field => !Object.hasOwn(changes, field) && !Object.is(result[field], previous[field]),
  );

  expect(result).not.toBe(previous);
  expect(result).toStrictEqual({ ...previous, ...changes });
  expect(replacedUntouchedFields).toStrictEqual([]);
  return result;
}

describe('villageDetailsReducer', () => {
  it('returns the initial state for an unknown action with undefined state', () => {
    expect(villageDetailsReducer(undefined, { type: 'UNKNOWN_ACTION' })).toStrictEqual(
      initialState,
    );
  });

  it.each([{}, { type: null }, { type: 'UNKNOWN_ACTION', payload: null }])(
    'returns the original state for %j',
    action => {
      expect(villageDetailsReducer(state, action)).toBe(state);
    },
  );

  it.each([null, undefined])('throws a TypeError for a %j action', action => {
    expect(() => villageDetailsReducer(state, action)).toThrow(TypeError);
  });

  it.each([FETCH_ALL_VILLAGES_REQUEST, FETCH_VILLAGE_DETAILS_REQUEST])(
    '%s starts loading and clears the prior error',
    type => {
      expectStateUpdate(state, { type }, { loading: true, error: null });
    },
  );

  describe.each([FETCH_ALL_VILLAGES_FAILURE, FETCH_VILLAGE_DETAILS_FAILURE])('%s', type => {
    it.each([
      ['an error message', 'Request timed out'],
      ['an error object', Object.freeze({ message: 'Unavailable', status: 503 })],
      ['null', null],
      ['undefined', undefined],
    ])('ends loading and stores %s as the error', (_, payload) => {
      const result = expectStateUpdate(
        loadingState,
        { type, payload },
        { loading: false, error: payload },
      );

      expect(Object.is(result.error, payload)).toBe(true);
    });
  });

  describe('FETCH_ALL_VILLAGES_SUCCESS', () => {
    it('replaces the village list and preserves cached details and the prior error', () => {
      const eastVillage = Object.freeze({ _id: 'east', name: 'East Village' });
      const payload = Object.freeze([southVillage, eastVillage]);
      const result = expectStateUpdate(
        loadingState,
        { type: FETCH_ALL_VILLAGES_SUCCESS, payload },
        { loading: false, villages: payload },
      );

      expect(result.villages).toBe(payload);
    });

    it('clears the village list for an empty array', () => {
      const payload = Object.freeze([]);
      const result = expectStateUpdate(
        loadingState,
        { type: FETCH_ALL_VILLAGES_SUCCESS, payload },
        { loading: false, villages: [] },
      );

      expect(result.villages).toBe(payload);
    });

    it.each([
      ['a partial object', Object.freeze({ _id: northVillage._id })],
      ['null', null],
      ['undefined', undefined],
    ])('stores %s directly as the village list', (_, payload) => {
      const result = expectStateUpdate(
        loadingState,
        { type: FETCH_ALL_VILLAGES_SUCCESS, payload },
        { loading: false, villages: payload },
      );

      expect(Object.is(result.villages, payload)).toBe(true);
    });
  });

  describe('FETCH_VILLAGE_DETAILS_SUCCESS', () => {
    it('adds a village whose ID is absent from the list and detail cache', () => {
      const payload = Object.freeze({
        _id: 'east',
        name: 'East Village',
        description: 'By the lake',
      });
      const result = expectStateUpdate(
        loadingState,
        { type: FETCH_VILLAGE_DETAILS_SUCCESS, payload },
        {
          loading: false,
          villageDetails: { north: northDetails, south: southDetails, east: payload },
        },
      );

      expect(result.villageDetails).not.toBe(loadingState.villageDetails);
      expect(result.villageDetails.east).toBe(payload);
      expect(result.villageDetails.north).toBe(northDetails);
      expect(result.villageDetails.south).toBe(southDetails);
    });

    it('replaces the matching detail record with the partial response', () => {
      const payload = Object.freeze({ _id: northVillage._id, name: 'North Village Annex' });
      const result = expectStateUpdate(
        loadingState,
        { type: FETCH_VILLAGE_DETAILS_SUCCESS, payload },
        { loading: false, villageDetails: { north: payload, south: southDetails } },
      );

      expect(result.villageDetails).not.toBe(loadingState.villageDetails);
      expect(result.villageDetails.north).toBe(payload);
      expect(result.villageDetails.south).toBe(southDetails);
    });

    it('initializes the cache when details arrive with undefined state', () => {
      const result = villageDetailsReducer(undefined, {
        type: FETCH_VILLAGE_DETAILS_SUCCESS,
        payload: northDetails,
      });

      expect(result).toStrictEqual({ ...initialState, villageDetails: { north: northDetails } });
      expect(result.villageDetails.north).toBe(northDetails);
    });

    it.each([
      ['an empty object', 'undefined', Object.freeze({})],
      ['a response without an ID', 'undefined', Object.freeze({ name: 'West Village' })],
      ['a response with an undefined ID', 'undefined', Object.freeze({ _id: undefined })],
      ['a response with a null ID', 'null', Object.freeze({ _id: null })],
    ])('stores %s under the property key %s', (_, key, payload) => {
      const result = expectStateUpdate(
        loadingState,
        { type: FETCH_VILLAGE_DETAILS_SUCCESS, payload },
        {
          loading: false,
          villageDetails: { north: northDetails, south: southDetails, [key]: payload },
        },
      );

      expect(result.villageDetails[key]).toBe(payload);
      expect(result.villageDetails.north).toBe(northDetails);
      expect(result.villageDetails.south).toBe(southDetails);
    });

    it.each([null, undefined])('throws a TypeError for a %j payload', payload => {
      expect(() =>
        villageDetailsReducer(loadingState, { type: FETCH_VILLAGE_DETAILS_SUCCESS, payload }),
      ).toThrow(TypeError);
    });
  });
});
