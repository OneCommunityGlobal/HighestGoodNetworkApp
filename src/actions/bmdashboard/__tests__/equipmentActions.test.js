import axios from 'axios';
import { toast } from 'react-toastify';
import { vi } from 'vitest';

import {
  addEquipmentType,
  fetchAllEquipments,
  fetchEquipmentById,
  purchaseEquipment,
  setEquipment,
  setEquipments,
  setErrors,
  updateEquipment,
  updateEquipmentById,
  updateMultipleEquipmentLogs,
} from '../equipmentActions';
import {
  GET_EQUIPMENT_BY_ID,
  SET_EQUIPMENTS,
  UPDATE_EQUIPMENT_ERROR,
  UPDATE_EQUIPMENT_START,
  UPDATE_EQUIPMENT_SUCCESS,
} from '~/constants/bmdashboard/equipmentConstants';
import { GET_ERRORS } from '~/constants/errors';
import { ENDPOINTS } from '~/utils/URL';

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('react-toastify', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

const equipment = { _id: 'equipment-1', name: 'Loader' };
const errors = { message: 'Request failed' };

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));

describe('equipment actions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  describe('action creators', () => {
    it('creates an equipment action', () => {
      expect(setEquipment(equipment)).toEqual({ type: GET_EQUIPMENT_BY_ID, payload: equipment });
    });

    it('creates an equipment collection action', () => {
      expect(setEquipments([equipment])).toEqual({ type: SET_EQUIPMENTS, payload: [equipment] });
    });

    it('creates an error action', () => {
      expect(setErrors(errors)).toEqual({ type: GET_ERRORS, payload: errors });
    });
  });

  describe('fetchEquipmentById', () => {
    it('dispatches the fetched equipment', async () => {
      axios.get.mockResolvedValue({ data: equipment });
      const dispatch = vi.fn();

      await fetchEquipmentById('equipment-1')(dispatch);
      await flushPromises();

      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.BM_EQUIPMENT_BY_ID('equipment-1'));
      expect(dispatch).toHaveBeenCalledWith(setEquipment(equipment));
    });

    it('dispatches errors when the request fails', async () => {
      axios.get.mockRejectedValue(errors);
      const dispatch = vi.fn();

      await fetchEquipmentById('equipment-1')(dispatch);
      await flushPromises();

      expect(dispatch).toHaveBeenCalledWith(setErrors(errors));
    });
  });

  describe('fetchAllEquipments', () => {
    it('fetches all equipment for a project when a project id is supplied', async () => {
      axios.get.mockResolvedValue({ data: [equipment] });
      const dispatch = vi.fn();

      await fetchAllEquipments('project-1')(dispatch);

      expect(axios.get).toHaveBeenCalledWith(`${ENDPOINTS.BM_EQUIPMENTS}?project=project-1`);
      expect(dispatch).toHaveBeenCalledWith(setEquipments([equipment]));
    });

    it('fetches all equipment without a project filter by default', async () => {
      axios.get.mockResolvedValue({ data: [equipment] });
      const dispatch = vi.fn();

      await fetchAllEquipments()(dispatch);

      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.BM_EQUIPMENTS);
      expect(dispatch).toHaveBeenCalledWith(setEquipments([equipment]));
    });

    it('dispatches errors when fetching all equipment fails', async () => {
      axios.get.mockRejectedValue(errors);
      const dispatch = vi.fn();

      await fetchAllEquipments()(dispatch);

      expect(dispatch).toHaveBeenCalledWith(setErrors(errors));
    });
  });

  describe('addEquipmentType and purchaseEquipment', () => {
    it.each([
      ['addEquipmentType', addEquipmentType, 'post', `${ENDPOINTS.BM_INVTYPE_ROOT}/equipment`],
      ['purchaseEquipment', purchaseEquipment, 'post', ENDPOINTS.BM_EQUIPMENT_PURCHASE],
    ])('returns the response from %s', async (_, action, method, url) => {
      const body = { quantity: 2 };
      const response = { status: 201, data: equipment };
      axios[method].mockResolvedValue(response);

      await expect(action(body)).resolves.toBe(response);
      expect(axios[method]).toHaveBeenCalledWith(url, body);
    });

    it.each([
      ['addEquipmentType', addEquipmentType],
      ['purchaseEquipment', purchaseEquipment],
    ])('returns an API response error from %s', async (_, action) => {
      const response = { status: 400, data: { message: 'Invalid equipment' } };
      axios.post.mockRejectedValue({ response });

      await expect(action({})).resolves.toBe(response);
    });

    it.each([
      ['addEquipmentType', addEquipmentType],
      ['purchaseEquipment', purchaseEquipment],
    ])('returns a request error from %s', async (_, action) => {
      const request = { readyState: 4 };
      axios.post.mockRejectedValue({ request });

      await expect(action({})).resolves.toBe(request);
    });

    it.each([
      ['addEquipmentType', addEquipmentType],
      ['purchaseEquipment', purchaseEquipment],
    ])('returns a message for an unknown error from %s', async (_, action) => {
      axios.post.mockRejectedValue({ message: 'Network error' });

      await expect(action({})).resolves.toBe('Network error');
    });
  });

  describe('updateMultipleEquipmentLogs', () => {
    it('updates equipment and returns the response data', async () => {
      const updatedEquipment = [equipment, { _id: 'equipment-2' }];
      axios.put.mockResolvedValue({ data: updatedEquipment });
      const dispatch = vi.fn();

      const result = await updateMultipleEquipmentLogs('project-1', updatedEquipment)(dispatch);

      expect(result).toBe(updatedEquipment);
      expect(axios.put).toHaveBeenCalledWith(
        `${ENDPOINTS.BM_EQUIPMENT_LOGS}?project=project-1`,
        updatedEquipment,
      );
      expect(dispatch).toHaveBeenCalledWith(setEquipments(updatedEquipment));
    });

    it('dispatches the error, shows a toast, and rethrows failures', async () => {
      axios.put.mockRejectedValue(errors);
      const dispatch = vi.fn();

      await expect(updateMultipleEquipmentLogs('project-1', [])(dispatch)).rejects.toBe(errors);

      expect(dispatch).toHaveBeenCalledWith(setErrors(errors));
      expect(toast.error).toHaveBeenCalledWith('Failed to update equipment logs.');
    });
  });

  describe('updateEquipment', () => {
    const updateData = {
      condition: 'Good',
      lastUsedBy: 'user-2',
      lastUsedFor: 'Project work',
      replacementRequired: 'no',
      description: 'Updated description',
      notes: 'Updated notes',
    };

    it('rejects unauthenticated updates without dispatching or showing a toast', async () => {
      const dispatch = vi.fn();

      await expect(
        updateEquipment('equipment-1', updateData)(dispatch, () => ({})),
      ).rejects.toThrow('User not authenticated. Please log in.');

      expect(axios.put).not.toHaveBeenCalled();
      expect(dispatch).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('updates equipment with JSON data using the primary user id', async () => {
      axios.put.mockResolvedValue({ data: equipment });
      const dispatch = vi.fn();
      const getState = () => ({ auth: { user: { userid: 'user-1' } } });

      const result = await updateEquipment('equipment-1', updateData)(dispatch, getState);

      expect(result).toBe(equipment);
      expect(axios.put).toHaveBeenCalledWith(ENDPOINTS.BM_EQUIPMENT_STATUS_UPDATE('equipment-1'), {
        ...updateData,
        replacementReason: '',
        createdBy: 'user-1',
      });
      expect(dispatch).toHaveBeenNthCalledWith(1, setEquipment(equipment));
      expect(dispatch).toHaveBeenNthCalledWith(2, expect.any(Function));
      expect(toast.success).not.toHaveBeenCalled();
    });

    it('uses fallback state ids and default values for an update', async () => {
      axios.put.mockResolvedValue({ data: equipment });
      const dispatch = vi.fn();
      const getState = () => ({ auth: { user: { id: 'user-2' } } });

      await updateEquipment('equipment-1', { condition: 'Needs repair' })(dispatch, getState);

      expect(axios.put).toHaveBeenCalledWith(ENDPOINTS.BM_EQUIPMENT_STATUS_UPDATE('equipment-1'), {
        condition: 'Needs repair',
        createdBy: 'user-2',
        lastUsedBy: '',
        lastUsedFor: '',
        replacementRequired: '',
        replacementReason: '',
        description: '',
        notes: '',
      });
    });

    it('uses the stored user id and uploads an image as form data', async () => {
      axios.put.mockResolvedValue({ data: equipment });
      localStorage.setItem('userId', 'stored-user');
      const dispatch = vi.fn();
      const imageFile = new File(['image'], 'equipment.png', { type: 'image/png' });

      await updateEquipment('equipment-1', updateData, imageFile)(dispatch, () => ({ auth: {} }));

      const [url, formData] = axios.put.mock.calls[0];
      expect(url).toBe(ENDPOINTS.BM_EQUIPMENT_STATUS_UPDATE('equipment-1'));
      expect(Object.fromEntries(formData.entries())).toEqual({
        ...updateData,
        replacementReason: '',
        createdBy: 'stored-user',
        image: imageFile,
      });
      expect(axios.put.mock.calls[0]).toHaveLength(2);
    });

    it('uses top-level auth ids when nested user ids are absent', async () => {
      axios.put.mockResolvedValue({ data: equipment });
      const dispatch = vi.fn();

      await updateEquipment('equipment-1', updateData)(dispatch, () => ({
        auth: { id: 'user-3' },
      }));

      expect(axios.put.mock.calls[0][1].createdBy).toBe('user-3');
    });

    it('handles server errors and dispatches the server error payload', async () => {
      const error = { response: { data: { message: 'Invalid status', error: 'Bad request' } } };
      axios.put.mockRejectedValue(error);
      const dispatch = vi.fn();

      await expect(
        updateEquipment('equipment-1', updateData)(dispatch, () => ({
          auth: { user: { _id: 'user-1' } },
        })),
      ).rejects.toBe(error);

      expect(error.message).toBe('Bad request');
      expect(dispatch).toHaveBeenCalledTimes(1);
      expect(dispatch).toHaveBeenCalledWith(setErrors(error.response.data));
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('handles requests without a response', async () => {
      const error = { request: {} };
      axios.put.mockRejectedValue(error);
      const dispatch = vi.fn();

      await expect(
        updateEquipment('equipment-1', updateData)(dispatch, () => ({
          auth: { user: { _id: 'user-1' } },
        })),
      ).rejects.toBe(error);

      expect(error.message).toBe('No response from server. Please check your connection.');
      expect(dispatch).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });

    it('handles unexpected update errors', async () => {
      const error = new Error('Unexpected failure');
      axios.put.mockRejectedValue(error);
      const dispatch = vi.fn();

      await expect(
        updateEquipment('equipment-1', updateData)(dispatch, () => ({
          auth: { user: { _id: 'user-1' } },
        })),
      ).rejects.toBe(error);

      expect(error.message).toBe('Unexpected failure');
      expect(dispatch).not.toHaveBeenCalled();
      expect(toast.error).not.toHaveBeenCalled();
    });
  });

  describe('updateEquipmentById', () => {
    it('updates equipment and dispatches success actions', async () => {
      axios.put.mockResolvedValue({ data: equipment });
      const dispatch = vi.fn();

      const result = await updateEquipmentById('equipment-1', { name: 'New loader' })(dispatch);

      expect(result).toBe(equipment);
      expect(axios.put).toHaveBeenCalledWith(ENDPOINTS.BM_EQUIPMENT_BY_ID('equipment-1'), {
        name: 'New loader',
      });
      expect(dispatch).toHaveBeenNthCalledWith(1, { type: UPDATE_EQUIPMENT_START });
      expect(dispatch).toHaveBeenNthCalledWith(2, {
        type: UPDATE_EQUIPMENT_SUCCESS,
        payload: equipment,
      });
      expect(dispatch).toHaveBeenNthCalledWith(3, setEquipment(equipment));
      expect(toast.success).toHaveBeenCalledWith('Equipment updated successfully!');
    });

    it('dispatches an error action and rethrows update failures', async () => {
      const error = { response: { data: { message: 'Update rejected' } } };
      axios.put.mockRejectedValue(error);
      const dispatch = vi.fn();

      await expect(updateEquipmentById('equipment-1', {})(dispatch)).rejects.toBe(error);

      expect(dispatch).toHaveBeenNthCalledWith(1, { type: UPDATE_EQUIPMENT_START });
      expect(dispatch).toHaveBeenNthCalledWith(2, {
        type: UPDATE_EQUIPMENT_ERROR,
        payload: 'Update rejected',
      });
      expect(toast.error).toHaveBeenCalledWith('Update rejected');
    });

    it('uses the fallback error message when the server omits one', async () => {
      axios.put.mockRejectedValue({ response: { data: {} } });
      const dispatch = vi.fn();

      await expect(updateEquipmentById('equipment-1', {})(dispatch)).rejects.toEqual({
        response: { data: {} },
      });

      expect(dispatch).toHaveBeenCalledWith({
        type: UPDATE_EQUIPMENT_ERROR,
        payload: 'Failed to update equipment.',
      });
      expect(toast.error).toHaveBeenCalledWith('Failed to update equipment.');
    });
  });
});
