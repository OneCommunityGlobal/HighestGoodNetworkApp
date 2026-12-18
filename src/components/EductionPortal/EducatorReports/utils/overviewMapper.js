// Builds the Reports Overview from the class reports the user may see.
const categoryFor = (r, hasScore) => {
  if (!(Number(r.totalStudents) > 0)) return 'No students';
  if (!hasScore(r)) return 'No data';
  return r.performanceCategory || '-';
};

export const buildOverview = (reports = []) => {
  const list = Array.isArray(reports) ? reports : [];
  const withStudents = list.filter(r => Number(r.totalStudents) > 0);
  // A class whose students have no progress data yet has no score (null), not 0.
  const hasScore = r => r.classPerformance !== null && r.classPerformance !== undefined;
  const scored = withStudents.filter(hasScore);
  const students = list.reduce((sum, r) => sum + (Number(r.totalStudents) || 0), 0);
  const averageScore = scored.length
    ? Math.round(
        scored.reduce((sum, r) => sum + (Number(r.classPerformance) || 0), 0) / scored.length,
      )
    : 0;
  const rows = list
    .map(r => ({
      id: String(r.classId || r.className),
      name: r.className || 'Unknown class',
      students: Number(r.totalStudents) || 0,
      score: hasScore(r) ? Math.round(Number(r.classPerformance) || 0) : null,
      category: categoryFor(r, hasScore),
    }))
    .sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name));

  const insights = [];
  if (list.length === 0) {
    insights.push({
      type: 'info',
      title: 'No classes yet',
      message: 'Create a group in Groups to see class reports here.',
    });
  } else if (withStudents.length === 0) {
    insights.push({
      type: 'info',
      title: 'No students yet',
      message: 'None of the classes have students yet.',
    });
  } else {
    const ranked = rows.filter(r => r.students > 0 && r.score !== null);
    if (ranked.length === 0) {
      insights.push({
        type: 'info',
        title: 'No scores yet',
        message: 'Students in these classes have no progress data yet.',
      });
    } else {
      insights.push({
        type: 'success',
        title: 'Strongest class',
        message: `${ranked[0].name}: score ${ranked[0].score} (${ranked[0].category}).`,
      });
      const weakest = ranked.at(-1);
      if (ranked.length > 1 && weakest.score < 60) {
        insights.push({
          type: 'warning',
          title: 'Needs attention',
          message: `${weakest.name}: score ${weakest.score} (${weakest.category}).`,
        });
      }
    }
  }
  const empty = list.length - withStudents.length;
  if (list.length > 0 && empty > 0) {
    insights.push({
      type: 'info',
      title: 'Empty classes',
      message: `${empty} of ${list.length} classes have no students yet.`,
    });
  }
  return {
    metrics: {
      classes: list.length,
      students,
      averageScore,
      classesWithStudents: withStudents.length,
    },
    rows,
    insights,
  };
};
