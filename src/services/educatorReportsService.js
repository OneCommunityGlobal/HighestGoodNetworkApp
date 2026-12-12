import httpService from './httpService';
import { ENDPOINTS } from '../utils/URL';

export const getStudentReport = async studentId => {
  const response = await httpService.get(ENDPOINTS.EDUCATOR_STUDENT_REPORT(studentId));
  return response.data;
};

export const getClassReport = async classId => {
  const response = await httpService.get(ENDPOINTS.EDUCATOR_CLASS_REPORT(classId));
  return response.data;
};
