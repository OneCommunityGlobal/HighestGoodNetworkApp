import axios from 'axios';


import { updatePassword, forcePasswordUpdate } from '../updatePassword';
import { authReducer } from '../../reducers/authReducer';
import { SET_CURRENT_USER } from '../../constants/auth';
import { GET_ERRORS } from '../../constants/errors';
import { ENDPOINTS } from '~/utils/URL';

vi.mock('axios');

describe('Password Actions', () => {
  let mockDispatch;

  beforeEach(() => {
    mockDispatch = vi.fn();
    axios.patch.mockClear();
  });

  describe('updatePassword', () => {
    const userId = '123';
    const newpasswordData = { password: 'newPassword123' };

    it('should return the status code on successful password update', async () => {
      axios.patch.mockResolvedValue({ status: 200 });

      const status = await updatePassword(userId, newpasswordData)(mockDispatch);

      expect(axios.patch).toHaveBeenCalledWith(ENDPOINTS.UPDATE_PASSWORD(userId), newpasswordData);
      expect(status).toBe(200);
      expect(mockDispatch).not.toHaveBeenCalled();
    });

    it('should dispatch GET_ERRORS on failure and return the error status code', async () => {
      const errorResponse = { response: { status: 400, data: { error: 'Invalid request' } } };
      axios.patch.mockRejectedValue(errorResponse);

      const status = await updatePassword(userId, newpasswordData)(mockDispatch);

      expect(axios.patch).toHaveBeenCalledWith(ENDPOINTS.UPDATE_PASSWORD(userId), newpasswordData);
      expect(mockDispatch).toHaveBeenCalledWith({
        type: GET_ERRORS,
        payload: errorResponse.response.data,
      });
      expect(status).toBe(400);
    });
  });

  describe('forcePasswordUpdate', () => {
    const data = { userId: '123', forceUpdate: true };
    const token = 'force-password-token';
    // The state after a first login, and after a reload
    const afterLogin = () => ({
      auth: authReducer(undefined, {
        type: SET_CURRENT_USER,
        payload: { new: true, userId: '123', forcePasswordToken: token },
      }),
    });
    const afterReload = () => ({ auth: authReducer(undefined, {}) });

    it('should return the status code on successful forced password update', async () => {
      axios.patch.mockResolvedValue({ status: 200 });

      const status = await forcePasswordUpdate(data)(mockDispatch, afterLogin);

      expect(axios.patch).toHaveBeenCalledWith(ENDPOINTS.FORCE_PASSWORD, data, {
        headers: { Authorization: token },
      });
      expect(status).toBe(200);
      expect(mockDispatch).not.toHaveBeenCalled();
    });

    it('should dispatch GET_ERRORS on failure and return the error status code', async () => {
      const errorResponse = { response: { status: 400, data: { error: 'Invalid request' } } };
      axios.patch.mockRejectedValue(errorResponse);

      const status = await forcePasswordUpdate(data)(mockDispatch, afterLogin);

      expect(axios.patch).toHaveBeenCalledWith(ENDPOINTS.FORCE_PASSWORD, data, {
        headers: { Authorization: token },
      });
      expect(mockDispatch).toHaveBeenCalledWith({
        type: GET_ERRORS,
        payload: errorResponse.response.data,
      });
      expect(status).toBe(400);
    });

    it('should return the 401 when a reload has cleared the token', async () => {
      const errorResponse = { response: { status: 401, data: { error: 'Please log in again' } } };
      axios.patch.mockRejectedValue(errorResponse);

      const status = await forcePasswordUpdate(data)(mockDispatch, afterReload);

      expect(axios.patch.mock.calls[0][2].headers.Authorization).toBeUndefined();
      expect(status).toBe(401);
    });
  });
});
