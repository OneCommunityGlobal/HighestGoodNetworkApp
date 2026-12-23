import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import ReportDownloadButton from '../../../AnalyticsDashboard/ReportDownloadButton';
import { getStudents } from '../../../../../services/studentGroupsService';
import styles from './ReportExportPanel.module.css';

/**
 * Export card for the Reports dashboard. Uses its own student list from the backend
 * (the tab dropdowns still use sample IDs), so the export request gets a real student ID.
 */
const ReportExportPanel = () => {
  const darkMode = useSelector(state => state.theme?.darkMode || false);
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let active = true;
    getStudents()
      .then(list => {
        if (!active) return;
        setStudents([...list].sort((a, b) => a.displayName.localeCompare(b.displayName)));
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <ReportDownloadButton reportType="student" studentId={studentId} disabled={!studentId}>
      <div className={`${styles.exportPanel} ${darkMode ? styles.dark : ''}`}>
        <label htmlFor="exportStudentSelect" className={styles.label}>
          Student to export
        </label>
        <select
          id="exportStudentSelect"
          className={styles.select}
          value={studentId}
          onChange={e => setStudentId(e.target.value)}
          disabled={loadError}
        >
          <option value="">-- Select a Student --</option>
          {students.map(student => (
            <option key={student.id} value={student.id}>
              {student.displayName || 'Unnamed student'}
            </option>
          ))}
        </select>
        {loadError && (
          <p role="alert" className={styles.hint}>
            Could not load the student list. Please refresh the page.
          </p>
        )}
        {!loadError && !studentId && (
          <p className={styles.hint}>Select a student to enable the download.</p>
        )}
      </div>
    </ReportDownloadButton>
  );
};

export default ReportExportPanel;
