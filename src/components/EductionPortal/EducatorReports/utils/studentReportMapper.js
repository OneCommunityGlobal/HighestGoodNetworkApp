// Maps GET /api/educator/report/student/:studentId to the shape the Individual tab renders.
// The API has no per-subject scores or previous-period changes, so lesson themes stand in
// for subjects (completion %) and change badges are left empty.

const GRADE_POINTS_MAX = 4; // averageAssessmentScore is on a 0-4 grade-point scale

export const toPercent = (value, max) => {
  const num = Number(value);
  if (!Number.isFinite(num) || max <= 0) return 0;
  return Math.round((num / max) * 100);
};

export const formatHours = hours => {
  const num = Number(hours);
  if (!Number.isFinite(num) || num <= 0) return '0h';
  const totalMinutes = Math.round(num * 60);
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return m ? `${h}h ${m}min` : `${h}h`;
};

export const buildThemePerformance = (lessons = []) => {
  const byTheme = new Map();
  (Array.isArray(lessons) ? lessons : []).forEach(lesson => {
    const key = lesson.theme || lesson.title || 'Other';
    const entry = byTheme.get(key) || { total: 0, completed: 0 };
    entry.total += Number(lesson.totalTasks) || 0;
    entry.completed += Number(lesson.completedTasks) || 0;
    byTheme.set(key, entry);
  });
  return [...byTheme.entries()]
    .map(([subject, e]) => ({
      subject,
      performance: e.total > 0 ? Math.round((e.completed / e.total) * 100) : 0,
    }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
};

// Task counts by status; anything the report doesn't break down goes into "Other",
// so the bars always add up to the total number of tasks.
export const buildStatusChart = (byStatus = {}, totalTasks = 0) => {
  const status = byStatus || {};
  const labels = ['Assigned', 'In progress', 'Completed', 'Graded'];
  const data = [status.assigned, status.in_progress, status.completed, status.graded].map(
    n => Number(n) || 0,
  );
  const other = Math.max(0, (Number(totalTasks) || 0) - data.reduce((a, b) => a + b, 0));
  if (other > 0) {
    labels.push('Other');
    data.push(other);
  }
  return {
    labels,
    datasets: [{ label: 'Tasks', data, borderColor: '#4f46e5', backgroundColor: '#4f46e5' }],
  };
};

export const buildStudentInsights = (subjects, tasksAssigned = 0) => {
  if (subjects.length === 0) {
    return [
      {
        type: 'info',
        title: 'No lesson data yet',
        message: 'This student has no tasks linked to lesson plans in the selected period.',
      },
    ];
  }
  const sorted = [...subjects].sort((a, b) => b.performance - a.performance);
  const best = sorted[0];
  if (best.performance === 0) {
    return [
      {
        type: 'info',
        title: 'No completed tasks yet',
        message:
          tasksAssigned > 0
            ? `None of the ${tasksAssigned} assigned tasks are completed yet.`
            : 'None of the assigned tasks are completed yet.',
      },
    ];
  }
  const worst = sorted[sorted.length - 1];
  const insights = [
    {
      type: 'success',
      title: 'Strongest area',
      message: `${best.subject}: ${best.performance}% of tasks completed.`,
    },
  ];
  if (worst.subject !== best.subject && worst.performance < 70) {
    insights.push({
      type: 'warning',
      title: 'Needs attention',
      message: `${worst.subject}: only ${worst.performance}% of tasks completed.`,
    });
  }
  return insights;
};

export const mapStudentReport = report => {
  const summary = report?.overallPerformanceSummary || {};
  const info = report?.studentInfo || {};
  const tasksAssigned = Number(summary.totalTasksAssigned) || 0;
  const subjects = buildThemePerformance(report?.lessonCompletionSummary);
  return {
    student: {
      id: String(info.id || ''),
      name: [info.firstName, info.lastName].filter(Boolean).join(' ') || 'Unknown student',
      grade: info.grade || '',
    },
    metrics: {
      averageScore: toPercent(summary.averageAssessmentScore, GRADE_POINTS_MAX),
      lessonsCompleted: Number(summary.totalTasksCompleted) || 0,
      engagementRate: Number(report?.progressMetrics?.completionRate) || 0,
      timeSpent: formatHours(report?.taskPerformance?.totalHoursLogged),
    },
    changes: {},
    subjectPerformance: subjects,
    performanceTrend: buildStatusChart(report?.taskPerformance?.byStatus, tasksAssigned),
    insights: buildStudentInsights(subjects, tasksAssigned),
    totals: {
      tasksAssigned,
      completionPercentage: Number(summary.completionPercentage) || 0,
    },
  };
};
