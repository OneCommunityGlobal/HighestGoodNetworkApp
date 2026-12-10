import axios from 'axios';
import { ENDPOINTS } from '../../../../utils/URL';
import { mapStudentReport } from './studentReportMapper';

export const fetchEducatorStudents = async () => {
  const { data } = await axios.get(ENDPOINTS.EDUCATOR_STUDENTS);
  return (Array.isArray(data) ? data : [])
    .map(s => ({
      id: String(s._id),
      name: [s.firstName, s.lastName].filter(Boolean).join(' ') || 'Unnamed student',
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
};

export const fetchStudentReport = async (studentId, { startDate, endDate } = {}) => {
  const params = startDate && endDate ? { startDate, endDate } : {};
  const { data } = await axios.get(ENDPOINTS.EDUCATOR_STUDENT_REPORT(studentId), { params });
  return mapStudentReport(data);
};
