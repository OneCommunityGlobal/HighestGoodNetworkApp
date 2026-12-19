import axios from 'axios';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import moment from 'moment';
import * as actions from '../userManagement';
import { ENDPOINTS } from '../../utils/URL';
import { UserStatus } from '../../utils/enums';

// Mock axios
vi.mock('axios');

const middlewares = [thunk];
const mockStore = configureMockStore(middlewares);

describe('User Management Actions', () => {
  let store;

  beforeEach(() => {
    store = mockStore({});
    vi.clearAllMocks();
  });

  describe('getAllUserProfile', () => {

    it('should handle errors when fetching user profiles', async () => {
      axios.get.mockRejectedValueOnce(new Error('Network error'));

      const expectedActions = [
        { type: 'FETCH_USER_PROFILES_START' },
        { type: 'FETCH_USER_PROFILES_ERROR' }
      ];

      await store.dispatch(actions.getAllUserProfile());
      expect(store.getActions()).toEqual(expectedActions);
    });
  });

  describe('updateRehireableStatus', () => {
    it('should update rehireable status successfully', async () => {
      const mockUser = { _id: '123', name: 'John Doe' };
      const isRehireable = true;

      axios.patch.mockResolvedValueOnce({ data: {} });

      const expectedActions = [
        {
          type: 'USER_PROFILE_UPDATE',
          user: { ...mockUser, isRehireable }
        }
      ];

      await store.dispatch(actions.updateRehireableStatus(mockUser, isRehireable));
      expect(store.getActions()).toEqual(expectedActions);
      expect(axios.patch).toHaveBeenCalledWith(
        ENDPOINTS.UPDATE_REHIREABLE_STATUS(mockUser._id),
        { isRehireable }
      );
    });

    it('should handle errors when updating rehireable status', async () => {
      const mockUser = { _id: '123', name: 'John Doe' };
      const isRehireable = true;
      const error = new Error('Update failed');

      axios.patch.mockRejectedValueOnce(error);

      await expect(
        store.dispatch(actions.updateRehireableStatus(mockUser, isRehireable))
      ).rejects.toThrow('Update failed');
    });

    it('persists a trimmed reason when changing to not rehireable', async () => {
      const mockUser = { _id: '123', notRehireableReason: 'Previous reason' };
      axios.patch.mockResolvedValueOnce({ data: {} });

      await store.dispatch(actions.updateRehireableStatus(mockUser, false, '  New reason  '));

      expect(axios.patch).toHaveBeenCalledWith(ENDPOINTS.UPDATE_REHIREABLE_STATUS(mockUser._id), {
        isRehireable: false,
        notRehireableReason: 'New reason',
      });
      expect(store.getActions()).toEqual([
        {
          type: 'USER_PROFILE_UPDATE',
          user: { _id: '123', isRehireable: false, notRehireableReason: 'New reason' },
        },
      ]);
    });

    it('stores the audit history returned by the backend', async () => {
      const mockUser = { _id: '123' };
      const history = [
        {
          action: 'submitted',
          reason: 'Missed commitments',
          changedAt: '2026-01-02T03:04:00.000Z',
          changedBy: { username: 'admin@example.org', firstName: 'Alex', lastName: 'Admin' },
        },
      ];
      axios.patch.mockResolvedValueOnce({
        data: {
          notRehireableReason: 'Missed commitments',
          notRehireableReasonHistory: history,
        },
      });

      await store.dispatch(actions.updateRehireableStatus(mockUser, false, 'Missed commitments'));

      expect(store.getActions()).toEqual([
        {
          type: 'USER_PROFILE_UPDATE',
          user: {
            _id: '123',
            isRehireable: false,
            notRehireableReason: 'Missed commitments',
            notRehireableReasonHistory: history,
          },
        },
      ]);
    });

    it('does not send an empty reason when changing to not rehireable', async () => {
      const mockUser = { _id: '123', notRehireableReason: 'Previous reason' };
      axios.patch.mockResolvedValueOnce({ data: {} });

      await expect(
        store.dispatch(actions.updateRehireableStatus(mockUser, false, '   ')),
      ).rejects.toThrow('A reason is required');

      expect(axios.patch).not.toHaveBeenCalled();
      expect(store.getActions()).toEqual([]);
    });

    it('clears a saved reason when changing back to rehireable', async () => {
      const mockUser = { _id: '123', notRehireableReason: 'Previous reason' };
      axios.patch.mockResolvedValueOnce({ data: {} });

      await store.dispatch(actions.updateRehireableStatus(mockUser, true, 'Ignored reason'));

      expect(axios.patch).toHaveBeenCalledWith(ENDPOINTS.UPDATE_REHIREABLE_STATUS(mockUser._id), {
        isRehireable: true,
      });
      expect(store.getActions()).toEqual([
        { type: 'USER_PROFILE_UPDATE', user: { _id: '123', isRehireable: true } },
      ]);
    });

    it('also dispatches EDIT_USER_PROFILE when state.userProfile matches the updated user', async () => {
      axios.patch.mockReset();
      const profileStore = mockStore({
        userProfile: { _id: '123', isRehireable: true, notRehireableReason: '' },
      });
      const history = [
        {
          action: 'submitted',
          reason: 'Missed deadlines',
          changedAt: '2026-01-02T03:04:00.000Z',
          changedBy: { firstName: 'Alex', lastName: 'Owner' },
        },
      ];
      axios.patch.mockResolvedValueOnce({
        data: {
          isRehireable: false,
          notRehireableReason: 'Missed deadlines',
          notRehireableReasonHistory: history,
        },
      });

      await profileStore.dispatch(
        actions.updateRehireableStatus({ _id: '123' }, false, 'Missed deadlines'),
      );

      expect(profileStore.getActions()).toEqual([
        {
          type: 'USER_PROFILE_UPDATE',
          user: {
            _id: '123',
            isRehireable: false,
            notRehireableReason: 'Missed deadlines',
            notRehireableReasonHistory: history,
          },
        },
        {
          type: 'EDIT_USER_PROFILE',
          payload: {
            isRehireable: false,
            notRehireableReason: 'Missed deadlines',
            notRehireableReasonHistory: history,
          },
        },
      ]);
    });
  });

  describe('toggleVisibility', () => {
    it('should toggle user visibility successfully', async () => {
      const mockUser = { _id: '123', name: 'John Doe', isVisible: false };
      const newVisibility = true;

      axios.patch.mockResolvedValueOnce({ data: {} });

      const expectedActions = [
        {
          type: 'USER_PROFILE_UPDATE',
          user: { ...mockUser, isVisible: newVisibility }
        }
      ];

      await store.dispatch(actions.toggleVisibility(mockUser, newVisibility));
      expect(axios.patch).toHaveBeenCalledWith(
        ENDPOINTS.TOGGLE_VISIBILITY(mockUser._id),
        { isVisible: newVisibility }
      );
    });
  });

  describe('deleteUser', () => {
    it('should delete user successfully', async () => {
      const mockUser = { _id: '123', name: 'John Doe' };
      const option = 'archive';

      axios.delete.mockResolvedValueOnce({ data: {} });

      const expectedActions = [
        {
          type: 'USER_PROFILE_DELETE',
          user: mockUser
        }
      ];

      await store.dispatch(actions.deleteUser(mockUser, option));
      expect(store.getActions()).toEqual(expectedActions);
      expect(axios.delete).toHaveBeenCalledWith(
        ENDPOINTS.USER_PROFILE(mockUser._id),
        {
          data: { option, userId: mockUser._id }
        }
      );
    });


  });

  describe('updateUserFinalDayStatus', () => {
    it('should update user final day status with date', async () => {
      const mockUser = { _id: '123', name: 'John Doe' };
      const status = 'InActive';
      const finalDayDate = '2024-03-01';

      axios.patch.mockResolvedValueOnce({ data: {} });

      const expectedActions = [
        {
          type: 'USER_PROFILE_UPDATE',
          user: {
            ...mockUser,
            endDate: moment(finalDayDate).format('YYYY-MM-DD'),
            isActive: false
          }
        }
      ];

      await store.dispatch(actions.updateUserFinalDayStatus(mockUser, status, finalDayDate));
      expect(store.getActions()).toEqual(expectedActions);
      expect(axios.patch).toHaveBeenCalledWith(
        ENDPOINTS.USER_PROFILE(mockUser._id),
        {
          status,
          endDate: moment(finalDayDate).format('YYYY-MM-DD')
        }
      );
    });

    it('should clear final day date when undefined', async () => {
      const mockUser = { _id: '123', name: 'John Doe' };
      const status = 'Active';
      const finalDayDate = undefined;

      axios.patch.mockResolvedValueOnce({ data: {} });

      const expectedActions = [
        {
          type: 'USER_PROFILE_UPDATE',
          user: {
            ...mockUser,
            endDate: undefined,
            isActive: true
          }
        }
      ];

      await store.dispatch(actions.updateUserFinalDayStatus(mockUser, status, finalDayDate));
      expect(store.getActions()).toEqual(expectedActions);
    });
  });

  describe('getUserProfileBasicInfo', () => {
    it('should fetch user profile basic info successfully', async () => {
      const mockBasicInfo = [
        { id: 1, name: 'John Doe', email: 'john@example.com' },
        { id: 2, name: 'Jane Smith', email: 'jane@example.com' }
      ];
      const mockSource = 'Report';

      axios.get.mockResolvedValueOnce({ data: mockBasicInfo });

      const expectedActions = [
        { type: 'FETCH_USER_PROFILE_BASIC_INFO' },
        { type: 'RECEIVE_USER_PROFILE_BASIC_INFO', payload: mockBasicInfo }
      ];

      await store.dispatch(actions.getUserProfileBasicInfo({ source: mockSource }));
      expect(store.getActions()).toEqual(expectedActions);
      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.USER_PROFILE_BASIC_INFO(mockSource));
    });

    it('should handle errors when fetching basic info', async () => {
      axios.get.mockRejectedValueOnce(new Error('Network error'));
      const mockSource = '';
      const expectedActions = [
        { type: 'FETCH_USER_PROFILE_BASIC_INFO' },
        { type: 'FETCH_USER_PROFILE_BASIC_INFO_ERROR' }
      ];

      await store.dispatch(actions.getUserProfileBasicInfo({ source: mockSource }));
      expect(store.getActions()).toEqual(expectedActions);
    });

    it('fetches a single user basic info by userId using the query-param contract', async () => {
      const mockUserId = 'user-123';
      const mockBasicInfo = { _id: mockUserId, firstName: 'John', lastName: 'Doe' };

      axios.get.mockResolvedValueOnce({ data: mockBasicInfo });

      const expectedActions = [
        { type: 'FETCH_USER_PROFILE_BASIC_INFO' },
        { type: 'RECEIVE_USER_PROFILE_BASIC_INFO', payload: mockBasicInfo }
      ];

      await store.dispatch(actions.getUserProfileBasicInfo({ userId: mockUserId }));
      expect(store.getActions()).toEqual(expectedActions);
      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.USER_PROFILE_BASIC_INFO_BY_ID(mockUserId));
    });

    it('does not leave the fetch pending when the userId lookup is rejected (400)', async () => {
      const mockUserId = 'user-123';
      const badRequestError = { response: { status: 400, data: { error: 'Source parameter is required' } } };

      axios.get.mockRejectedValueOnce(badRequestError);

      const expectedActions = [
        { type: 'FETCH_USER_PROFILE_BASIC_INFO' },
        { type: 'FETCH_USER_PROFILE_BASIC_INFO_ERROR' }
      ];

      await store.dispatch(actions.getUserProfileBasicInfo({ userId: mockUserId }));
      expect(store.getActions()).toEqual(expectedActions);
    });
  });

  describe('UI State Actions', () => {
    it('should dispatch enable edit user info action', () => {
      const value = true;
      const expectedAction = {
        type: 'ENABLE_USER_PROFILE_EDIT',
        payload: value
      };

      store.dispatch(actions.enableEditUserInfo(value));
      expect(store.getActions()).toContainEqual(expectedAction);
    });

    it('should dispatch disable edit user info action', () => {
      const value = false;
      const expectedAction = {
        type: 'DISABLE_USER_PROFILE_EDIT',
        payload: value
      };

      store.dispatch(actions.disableEditUserInfo(value));
      expect(store.getActions()).toContainEqual(expectedAction);
    });

    it('should dispatch change pagination action', () => {
      const value = 2;
      const expectedAction = {
        type: 'CHANGE_USER_PROFILE_PAGE',
        payload: value
      };

      store.dispatch(actions.changePagination(value));
      expect(store.getActions()).toContainEqual(expectedAction);
    });

    it('should dispatch start user info update action', () => {
      const value = { name: 'John Doe' };
      const expectedAction = {
        type: 'START_USER_INFO_UPDATE',
        payload: value
      };

      store.dispatch(actions.updateUserInfomation(value));
      expect(store.getActions()).toContainEqual(expectedAction);
    });
  });
});
