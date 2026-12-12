import axios from 'axios';
import { ENDPOINTS } from '../../../../utils/URL';
import { mapStudentReport } from './studentReportMapper';
import { mapClassReport } from './classReportMapper';
import { buildOverview } from './overviewMapper';

export const fetchEducatorStudents = async () => {
  const { data } = await axios.get(ENDPOINTS.EDUCATOR_STUDENTS());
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

export const fetchReportClasses = async () => {
  const { data } = await axios.get(ENDPOINTS.EDUCATOR_REPORT_CLASSES);
  return (Array.isArray(data) ? data : []).map(c => ({
    id: String(c.classId),
    name: `${c.className} (${c.totalStudents} students)`,
  }));
};

export const fetchClassReport = async classId => {
  const [{ data }, students] = await Promise.all([
    axios.get(ENDPOINTS.EDUCATOR_CLASS_REPORT(classId)),
    // Student names are only a nicety: if the list fails, the table shows short ids instead
    fetchEducatorStudents().catch(() => []),
  ]);
  return mapClassReport(data, new Map(students.map(s => [s.id, s.name])));
};

export const fetchOverview = async () => {
  const { data } = await axios.get(ENDPOINTS.EDUCATOR_REPORT_CLASSES);
  const classes = Array.isArray(data) ? data : [];
  const reports = await Promise.all(
    classes.map(c => axios.get(ENDPOINTS.EDUCATOR_CLASS_REPORT(c.classId)).then(res => res.data)),
  );
  return buildOverview(reports);
};
