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

export const getReportClasses = async () => {
  const response = await httpService.get(ENDPOINTS.EDUCATOR_REPORT_CLASSES());
  return response.data.map(cls => ({ id: String(cls.classId), name: cls.className }));
};
