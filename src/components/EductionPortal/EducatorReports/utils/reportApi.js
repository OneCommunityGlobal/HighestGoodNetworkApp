import httpService from '../../../../services/httpService';
import { ENDPOINTS } from '../../../../utils/URL';

export async function getClassPerformance(classId) {
  const { data } = await httpService.get(ENDPOINTS.EDUCATOR_GROUP_PERFORMANCE(classId));
  if (!Array.isArray(data?.students)) throw new Error('Missing class performance');
  return data;
}

export async function getStudentReport(studentId) {
  const { data } = await httpService.get(ENDPOINTS.EDUCATOR_STUDENT_REPORT(studentId));
  if (String(data?.studentInfo?.id) !== studentId || !data.overallPerformanceSummary) {
    throw new Error('Missing student report');
  }
  return data;
}
