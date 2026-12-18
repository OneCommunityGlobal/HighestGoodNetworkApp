import { buildStrengthsInsight } from './insightUtils';
import { getStatusText } from './statusUtils';

const WEEKS_SHOWN = 4;
const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;
const GRADE_POINTS_MAX = 4;
const PERCENT = 100;

const average = values => {
  const valid = values.filter(Number.isFinite);
  return valid.length === 0 ? null : valid.reduce((a, b) => a + b, 0) / valid.length;
};

export const round1 = value => (Number.isFinite(value) ? Math.round(value * 10) / 10 : null);

const insightTypeFor = performance => {
  if (!Number.isFinite(performance)) return 'info';
  if (performance >= 85) return 'success';
  if (performance >= 70) return 'info';
  return 'warning';
};

export const formatHours = hours => {
  const total = Math.round((Number(hours) || 0) * 60);
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}min`;
};

export const fullName = (first, last) =>
  [first, last]
    .filter(Boolean)
    .join(' ')
    .trim();

// One row per lesson theme, performance = average lesson completion for that theme.
export const buildStudentSubjectPerformance = lessons => {
  const byTheme = new Map();
  (lessons || []).forEach(lesson => {
    const theme = lesson?.theme || lesson?.title;
    if (!theme || !Number.isFinite(lesson.completionPercentage)) return;
    byTheme.set(theme, [...(byTheme.get(theme) || []), lesson.completionPercentage]);
  });
  return [...byTheme.entries()]
    .map(([subject, values]) => ({ subject, performance: round1(average(values)) }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
};

// Completed activities per week over the last WEEKS_SHOWN weeks, oldest first.
export const buildStudentTrend = (timeline, now = new Date()) => {
  const counts = new Array(WEEKS_SHOWN).fill(0);
  (timeline || []).forEach(entry => {
    if (!['completed', 'graded'].includes(entry?.status)) return;
    const age = Math.floor((now.getTime() - new Date(entry.date).getTime()) / MS_PER_WEEK);
    if (age >= 0 && age < WEEKS_SHOWN) counts[WEEKS_SHOWN - 1 - age] += 1;
  });
  const labels = counts.map((_, i) =>
    i === WEEKS_SHOWN - 1 ? 'This week' : `${WEEKS_SHOWN - 1 - i}w ago`,
  );
  return {
    labels,
    datasets: [
      {
        label: 'Completed activities',
        data: counts,
        borderColor: '#4f46e5',
        backgroundColor: '#4f46e520',
      },
    ],
  };
};

export const buildStudentInsights = (subjectPerformance, averageScore, totalTasks) => {
  if (!totalTasks) {
    return [
      {
        type: 'info',
        title: 'No activity yet',
        message: 'This student has no assigned tasks in the selected period.',
      },
    ];
  }
  const insights = [
    {
      type: insightTypeFor(averageScore),
      title: getStatusText(averageScore),
      message: `Average performance across lessons is ${round1(averageScore)}%.`,
    },
  ];
  const detail = buildStrengthsInsight(subjectPerformance);
  if (detail) insights.push({ type: 'info', title: 'Actionable Insight', message: detail });
  return insights;
};

export const buildStudentReportViewModel = (report, now = new Date()) => {
  const info = report.studentInfo || {};
  const overall = report.overallPerformanceSummary || {};
  const progress = report.progressMetrics || {};
  const subjectPerformance = buildStudentSubjectPerformance(report.lessonCompletionSummary);
  const tableAverage = average(subjectPerformance.map(row => row.performance));
  const assessment = Number(progress.averageScore);
  const averageScore = round1(
    tableAverage ?? (assessment > 0 ? (assessment / GRADE_POINTS_MAX) * PERCENT : null),
  );
  return {
    student: {
      id: String(info.id),
      name: fullName(info.firstName, info.lastName),
      grade: info.grade,
    },
    metrics: {
      averageScore: averageScore ?? 0,
      lessonsCompleted: overall.totalTasksCompleted ?? 0,
      completionRate: overall.completionPercentage ?? 0,
      timeSpent: formatHours(report.taskPerformance?.totalHoursLogged),
    },
    subjectPerformance,
    performanceTrend: buildStudentTrend(report.timeline, now),
    insights: buildStudentInsights(subjectPerformance, averageScore, overall.totalTasksAssigned),
    isEmpty: !overall.totalTasksAssigned && subjectPerformance.length === 0,
  };
};

// The profile's subjects shape is not fixed: accept an array of entries or a name -> score map.
const subjectEntries = subjects => {
  if (Array.isArray(subjects)) {
    return subjects.map(item => [
      item?.name ?? item?.subject,
      Number(item?.score ?? item?.performance ?? item?.progress),
    ]);
  }
  if (subjects && typeof subjects === 'object') {
    return Object.entries(subjects).map(([name, value]) => [
      name,
      Number(typeof value === 'object' ? value?.score ?? value?.performance : value),
    ]);
  }
  return [];
};

export const buildClassSubjectPerformance = students => {
  const bySubject = new Map();
  (students || []).forEach(student => {
    subjectEntries(student.subjects).forEach(([name, value]) => {
      if (!name || !Number.isFinite(value)) return;
      bySubject.set(name, [...(bySubject.get(name) || []), value]);
    });
  });
  return [...bySubject.entries()]
    .map(([subject, values]) => ({ subject, performance: round1(average(values)) }))
    .sort((a, b) => a.subject.localeCompare(b.subject));
};

export const buildClassInsights = viewModel => {
  const { classAverage, studentRows, subjectPerformance } = viewModel;
  if (studentRows.length === 0) {
    return [{ type: 'info', title: 'No students', message: 'This class has no students yet.' }];
  }
  const insights = [
    Number.isFinite(classAverage)
      ? {
          type: insightTypeFor(classAverage),
          title: `Class average: ${classAverage}%`,
          message: `${getStatusText(classAverage)} overall across ${studentRows.length} students.`,
        }
      : {
          type: 'info',
          title: 'Class average: No data',
          message: 'No student in this class has a score yet.',
        },
  ];
  const needSupport = studentRows.filter(
    row => row.performance === 'Needs Improvement' && Number.isFinite(row.score),
  );
  if (needSupport.length > 0) {
    insights.push({
      type: 'warning',
      title: 'Students needing support',
      message: `${needSupport.length} of ${studentRows.length} students are in the Needs Improvement range.`,
    });
  }
  const detail = buildStrengthsInsight(subjectPerformance);
  if (detail) insights.push({ type: 'info', title: 'Actionable Insight', message: detail });
  return insights;
};

export const buildClassReportViewModel = (report, nameById = {}) => {
  const students = report.students || [];
  const studentRows = students
    .map(student => ({
      id: String(student.studentId),
      name: nameById[String(student.studentId)] || `Student ${String(student.studentId).slice(-6)}`,
      score: round1(student.score),
      performance: student.performance,
    }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1));

  const completion = students.map(s => {
    const ps = s.progressSummary;
    return ps?.totalAtoms ? (ps.totalCompleted / ps.totalAtoms) * PERCENT : null;
  });
  const scored = students.filter(s => Number.isFinite(s.score));
  const viewModel = {
    className: report.className,
    classAverage: round1(report.classPerformance),
    metrics: {
      completionRate: round1(average(completion)) ?? 0,
      engagementRate: round1(average(students.map(s => s.metrics?.engagementRate))) ?? 0,
      activeLearners: scored.length,
    },
    totalStudents: report.totalStudents ?? students.length,
    studentRows,
    subjectPerformance: buildClassSubjectPerformance(students),
  };
  return { ...viewModel, insights: buildClassInsights(viewModel) };
};
