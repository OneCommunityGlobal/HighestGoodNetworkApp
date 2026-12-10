// Maps GET /api/educator/reports/class/:classId to the shape the Class Performance tab renders.
// The API has no subject breakdown or strategy data, so the table lists students by score
// and the strategy charts are left out (null).

const average = values => {
  const nums = values.filter(Number.isFinite);
  return nums.length ? Math.round(nums.reduce((a, b) => a + b, 0) / nums.length) : 0;
};

const completionPercent = progress =>
  progress && progress.totalAtoms > 0
    ? (progress.totalCompleted / progress.totalAtoms) * 100
    : Number.NaN;

// The backend's categories (Excellent >= 85, Satisfactory >= 60) differ from the page's
// status scale, so the table shows the backend category; this maps it to a matching color.
export const CATEGORY_SCORE = { Excellent: 90, Satisfactory: 75, 'Needs Improvement': 55 };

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
  const category = report?.performanceCategory || 'Needs Improvement';
  const score = Math.round(Number(report?.classPerformance) || 0);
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
    .map(s => ({
      subject: studentNames.get(String(s.studentId)) || `Student …${String(s.studentId).slice(-4)}`,
      performance: Number.isFinite(s.score) ? Math.round(s.score) : 0,
      category: s.performance || null,
      statusScore: CATEGORY_SCORE[s.performance] ?? null,
    }))
    .sort((a, b) => b.performance - a.performance);
  return {
    class: { id: String(report?.classId || ''), name: report?.className || 'Unknown class' },
    metrics: {
      classAverage: Math.round(Number(report?.classPerformance) || 0),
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
