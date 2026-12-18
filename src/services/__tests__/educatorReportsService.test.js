import httpService from '../httpService';
import { getStudentReport, getClassReport, getReportClasses } from '../educatorReportsService';

vi.mock('../httpService', () => ({ default: { get: vi.fn() } }));

describe('educatorReportsService', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('gets a student report from the student endpoint', async () => {
    httpService.get.mockResolvedValue({ data: { studentInfo: { id: 's1' } } });
    const report = await getStudentReport('s1');
    expect(httpService.get).toHaveBeenCalledWith(
      expect.stringContaining('/educator/report/student/s1'),
    );
    expect(report).toEqual({ studentInfo: { id: 's1' } });
  });

  it('gets a class report from the class endpoint', async () => {
    httpService.get.mockResolvedValue({ data: { classId: 'c1' } });
    const report = await getClassReport('c1');
    expect(httpService.get).toHaveBeenCalledWith(
      expect.stringContaining('/educator/reports/class/c1'),
    );
    expect(report).toEqual({ classId: 'c1' });
  });

  it('lists report classes from the reports classes endpoint', async () => {
    httpService.get.mockResolvedValue({
      data: [{ classId: 'c1', className: 'Grade 5A', totalStudents: 3 }],
    });
    const classes = await getReportClasses();
    expect(httpService.get).toHaveBeenCalledWith(
      expect.stringContaining('/educator/reports/classes'),
    );
    expect(classes).toEqual([{ id: 'c1', name: 'Grade 5A' }]);
  });

  it('encodes ids in the url', async () => {
    httpService.get.mockResolvedValue({ data: {} });
    await getClassReport('a/b');
    expect(httpService.get).toHaveBeenCalledWith(expect.stringContaining('a%2Fb'));
  });
});
