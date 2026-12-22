import { getReportFilename } from '../reportFilename';

const date = new Date(2026, 11, 22, 12);

describe('getReportFilename', () => {
  it.each([
    ['Aisha Cohen', 'student', 'pdf', 'Aisha_Cohen_2026-12-22.pdf'],
    ['Creative Writing Workshop', 'class', 'pdf', 'Creative_Writing_Workshop_2026-12-22.pdf'],
    ['Creative Writing Workshop', 'class', 'csv', 'Creative_Writing_Workshop_2026-12-22.csv'],
    [' ../Aisha\\Cohen:<team>|?*" ', 'student', 'pdf', 'Aisha_Cohen_team_2026-12-22.pdf'],
    ['José 李', 'student', 'pdf', 'José_李_2026-12-22.pdf'],
    ['CON', 'class', 'pdf', 'CON_2026-12-22.pdf'],
    ['Aisha\nCohen\t', 'student', 'pdf', 'Aisha_Cohen_2026-12-22.pdf'],
  ])('formats %j with the correct extension', (name, type, format, expected) => {
    expect(getReportFilename(name, type, format, date)).toBe(expected);
  });

  it.each(['', undefined, null, '  ', '../:*?'])('preserves the legacy fallback for %j', name => {
    expect(getReportFilename(name, 'student', 'pdf', date)).toBe(
      `student_report_${date.toISOString().split('T')[0]}.pdf`,
    );
    expect(getReportFilename(name, 'class', 'csv', date)).toBe(
      `class_report_${date.toISOString().split('T')[0]}.csv`,
    );
  });

  it('bounds long names while preserving the date and extension', () => {
    expect(getReportFilename('A'.repeat(300), 'class', 'pdf', date)).toBe(
      `${'A'.repeat(50)}_2026-12-22.pdf`,
    );
  });
});
