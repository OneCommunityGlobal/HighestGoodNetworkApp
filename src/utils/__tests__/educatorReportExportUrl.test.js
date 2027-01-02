import { describe, it, expect } from 'vitest';
import { ENDPOINTS } from '../URL';

describe('ENDPOINTS.EDUCATOR_REPORT_EXPORT', () => {
  it('uses the backend export route (/educator/reportdownload/export)', () => {
    const url = ENDPOINTS.EDUCATOR_REPORT_EXPORT('student', 'pdf');
    expect(url).toContain('/educator/reportdownload/export?type=student&format=pdf');
    expect(url).not.toContain('/educator/reports/export');
  });

  it('adds the optional filters', () => {
    const url = ENDPOINTS.EDUCATOR_REPORT_EXPORT('class', 'csv', {
      classId: 'abc123',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
    });
    expect(url).toContain('type=class&format=csv');
    expect(url).toContain('&classId=abc123');
    expect(url).toContain('&startDate=2026-01-01');
    expect(url).toContain('&endDate=2026-12-31');
  });
});
