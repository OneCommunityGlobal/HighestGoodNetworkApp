// Maps GET /api/educator/reports/class/:classId to the shape the Class Performance tab renders.
// The API has no subject breakdown or strategy data, so the table lists students by score
// and the strategy charts are left out (null).

const average = values => {
  const nums = values.filter(Number.isFinite);
  return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : null;
};

const completionPercent = progress =>
  progress && progress.totalAtoms > 0
    ? (progress.totalCompleted / progress.totalAtoms) * 100
    : Number.NaN;

// The backend's categories (Excellent >= 85, Satisfactory >= 60) differ from the page's
// status scale, so the table shows the backend category; this maps it to a matching color.
export const CATEGORY_SCORE = { Excellent: 90, Satisfactory: 75, 'Needs Improvement': 55 };

// Bar colors per backend category; students without progress data get a neutral gray.
export const CATEGORY_COLOR = {
  Excellent: '#10b981',
  Satisfactory: '#3b82f6',
  'Needs Improvement': '#ef4444',
};
export const NO_DATA = 'No data';
const NO_DATA_COLOR = '#9ca3af';

const INSIGHT_TYPE = { Excellent: 'success', Satisfactory: 'info', 'Needs Improvement': 'warning' };

export const buildClassInsights = report => {
  const students = Array.isArray(report?.students) ? report.students : [];
  if (students.length === 0) {
    return [
      {
        type: 'info',
        title: 'No students yet',
        message: 'This class has no students yet. Add students to the group in Groups.',
      },
    ];
  }
  if (report?.classPerformance == null) {
    return [
      {
        type: 'info',
        title: `Class performance: ${NO_DATA}`,
        message: 'No class score yet: none of the students in this class has progress data.',
      },
    ];
  }
  const category = report?.performanceCategory || 'Needs Improvement';
  const score = Math.round(Number(report.classPerformance));
  const insights = [
    {
      type: INSIGHT_TYPE[category] || 'info',
      title: `Class performance: ${category}`,
      message: `Weighted score ${score} (70% completion, 20% average score, 10% engagement) across ${students.length} students.`,
    },
  ];
  const missing = students.filter(s => !Number.isFinite(s.score)).length;
  if (missing > 0) {
    insights.push({
      type: 'info',
      title: 'Missing data',
      message: `${missing} of ${students.length} students have no progress data yet, so they are not in the class score.`,
    });
  }
  return insights;
};

export const mapClassReport = (report, studentNames = new Map()) => {
  const students = Array.isArray(report?.students) ? report.students : [];
  const rows = students
    .map(s => {
      const hasScore = Number.isFinite(s.score);
      const category = hasScore ? s.performance || null : NO_DATA;
      return {
        subject:
          studentNames.get(String(s.studentId)) || `Student …${String(s.studentId).slice(-4)}`,
        performance: hasScore ? Math.round(s.score) : null,
        category,
        statusScore: hasScore ? CATEGORY_SCORE[s.performance] ?? null : null,
        color: CATEGORY_COLOR[category] ?? NO_DATA_COLOR,
      };
    })
    // Students without data go last
    .sort((a, b) => (b.performance ?? -1) - (a.performance ?? -1));
  return {
    class: { id: String(report?.classId || ''), name: report?.className || 'Unknown class' },
    metrics: {
      classAverage:
        report?.classPerformance == null ? null : Math.round(Number(report.classPerformance)),
      completionRate: average(students.map(s => completionPercent(s.progressSummary))),
      engagementRate: average(students.map(s => Number(s.metrics?.engagementRate))),
      activeLearners: Number(report?.totalStudents) || 0,
    },
    changes: {},
    subjectPerformance: rows,
    teachingStrategies: null,
    lifeStrategies: null,
    insights: buildClassInsights(report),
  };
};
