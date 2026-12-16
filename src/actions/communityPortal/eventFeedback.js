import axios from 'axios';
import { ENDPOINTS } from '../../utils/URL';
import { toast } from 'react-toastify';
import { ADD_EVENT_FEEDBACK } from '../../constants/communityPortal/eventFeedbackConstant';

export const addEventFeedback = eventFeedback => async dispatch => {
  try {
    const response = await axios.post(ENDPOINTS.CP_ADD_EVENT_FEEDBACK, eventFeedback);
    if (response.status < 200 || response.status >= 300) {
      throw new Error(`Unexpected feedback response: ${response.status}`);
    }

    const savedFeedback = response.data || eventFeedback;
    dispatch({ type: ADD_EVENT_FEEDBACK, payload: savedFeedback });
    toast.success('Event Feedback submitted successfully!');
    return savedFeedback;
  } catch (error) {
    const status = error.response?.status;
    if (status === 400 || status === 403 || status === 404) {
      toast.error('Permission or validation error. Please check your input or access rights.');
    } else {
      toast.error('Error submitting Event Feedback. Please try again.');
    }
    throw error;
  }
};

export const getEventFeedback = eventId => async () => {
  const response = await axios.get(ENDPOINTS.CP_GET_EVENT_FEEDBACK(eventId));
  return response.data?.feedback || null;
};
