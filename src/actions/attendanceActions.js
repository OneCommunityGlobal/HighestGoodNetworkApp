import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';

export async function getEventById(eventId) {
  try {
    const url = ENDPOINTS.EVENT_BY_ID(eventId);
    const response = await axios.get(url);
    return response;
  } catch (error) {
    return {
      message: error.response?.data?.error || error.message,
      errorCode: error.response?.status,
      status: error.response?.status || 500,
    };
  }
}

export async function getAttendanceByEvent(eventId, status = null) {
  try {
    const url = ENDPOINTS.ATTENDANCE_BY_EVENT(eventId);
    const params = status ? { status } : {};
    const response = await axios.get(url, { params });
    return response;
  } catch (error) {
    return {
      message: error.response?.data?.error || error.message,
      errorCode: error.response?.status,
      status: error.response?.status || 500,
    };
  }
}

export async function getAttendanceSummary(eventId, totalRegistrations = null) {
  try {
    const url = ENDPOINTS.ATTENDANCE_SUMMARY(eventId);
    const params = totalRegistrations ? { registrations: totalRegistrations } : {};
    const response = await axios.get(url, { params });
    return response;
  } catch (error) {
    return {
      message: error.response?.data?.error || error.message,
      errorCode: error.response?.status,
      status: error.response?.status || 500,
    };
  }
}

export async function createAttendanceLog(attendanceData) {
  try {
    const url = ENDPOINTS.ATTENDANCE;
    const response = await axios.post(url, attendanceData);
    return response;
  } catch (error) {
    return {
      message: error.response?.data?.error || error.message,
      errorCode: error.response?.status,
      status: error.response?.status || 500,
    };
  }
}

export async function updateAttendanceLog(attendanceId, updateData) {
  try {
    const url = ENDPOINTS.ATTENDANCE_BY_ID(attendanceId);
    const response = await axios.put(url, updateData);
    return response;
  } catch (error) {
    return {
      message: error.response?.data?.error || error.message,
      errorCode: error.response?.status,
      status: error.response?.status || 500,
    };
  }
}

export async function deleteAttendanceLog(attendanceId) {
  try {
    const url = ENDPOINTS.ATTENDANCE_BY_ID(attendanceId);
    const response = await axios.delete(url);
    return response;
  } catch (error) {
    return {
      message: error.response?.data?.error || error.message,
      errorCode: error.response?.status,
      status: error.response?.status || 500,
    };
  }
}

export async function seedAttendanceForEvent(eventId, attendees = []) {
  try {
    const url = ENDPOINTS.ATTENDANCE_SEED(eventId);
    const response = await axios.post(url, { attendees });
    return response;
  } catch (error) {
    return {
      message: error.response?.data?.error || error.message,
      errorCode: error.response?.status,
      status: error.response?.status || 500,
    };
  }
}

export async function getMockAttendanceForEvent(eventId) {
  try {
    const url = ENDPOINTS.ATTENDANCE_MOCK(eventId);
    const response = await axios.get(url);
    return response;
  } catch (error) {
    return {
      message: error.response?.data?.error || error.message,
      errorCode: error.response?.status,
      status: error.response?.status || 500,
    };
  }
}

// On-site check-in returns a `result` field on both success and rejection
// (e.g. already_checked_in, wrong_event, expired) so the scanner can show it.
export async function checkInAttendee(eventId, code, method = 'qr') {
  try {
    const response = await axios.post(ENDPOINTS.ATTENDANCE_CHECK_IN(eventId), { code, method });
    return { status: response.status, data: response.data };
  } catch (error) {
    return {
      status: error.response?.status || 500,
      data: {
        result: error.response?.data?.result || 'error',
        error: error.response?.data?.error || 'Check-in could not be saved.',
      },
    };
  }
}

export async function getCheckInCodes(eventId) {
  try {
    const response = await axios.get(ENDPOINTS.ATTENDANCE_CHECK_IN_CODES(eventId));
    return response;
  } catch (error) {
    return {
      message: error.response?.data?.error || error.message,
      errorCode: error.response?.status,
      status: error.response?.status || 500,
    };
  }
}
