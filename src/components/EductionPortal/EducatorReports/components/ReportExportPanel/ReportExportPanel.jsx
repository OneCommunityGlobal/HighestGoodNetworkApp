import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import ReportDownloadButton from '../../../AnalyticsDashboard/ReportDownloadButton';
import { getStudents } from '../../../../../services/studentGroupsService';
import { getExportClasses } from '../../../../../services/reportExportService';
import styles from './ReportExportPanel.module.css';

/** Export selections come from backend records, independently of the tab filters. */
const ReportExportPanel = () => {
  const darkMode = useSelector(state => state.theme?.darkMode || false);
  const [reportType, setReportType] = useState('student');
  const [options, setOptions] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const isStudent = reportType === 'student';
  const label = isStudent ? 'Student' : 'Class';
  const selectId = isStudent ? 'exportStudentSelect' : 'exportClassSelect';

  useEffect(() => {
    let active = true;
    const loadOptions = reportType === 'student' ? getStudents : getExportClasses;
    loadOptions()
      .then(list => {
        if (!active) return;
        setOptions([...list].sort((a, b) => a.displayName.localeCompare(b.displayName)));
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    // Ignore responses from the previous export type or an unmounted panel.
    return () => {
      active = false;
    };
  }, [reportType]);

  const changeReportType = event => {
    setReportType(event.target.value);
    setSelectedId('');
    setOptions([]);
    setLoadError(false);
    setLoading(true);
  };
  const selectedOption = options.find(option => option.id === selectedId);

  return (
    <ReportDownloadButton
      reportType={reportType}
      studentId={isStudent ? selectedId : null}
      classId={isStudent ? null : selectedId}
      displayName={selectedOption?.displayName}
      disabled={loading || loadError || !selectedOption}
    >
      <div className={`${styles.exportPanel} ${darkMode ? styles.dark : ''}`}>
        <label htmlFor="exportTypeSelect" className={styles.label}>
          Export report for
        </label>
        <select
          id="exportTypeSelect"
          className={styles.select}
          value={reportType}
          onChange={changeReportType}
        >
          <option value="student">Student</option>
          <option value="class">Class</option>
        </select>
        <label htmlFor={selectId} className={styles.label}>
          {label} to export
        </label>
        <select
          id={selectId}
          className={styles.select}
          value={selectedId}
          onChange={e => setSelectedId(e.target.value)}
          disabled={loading || loadError || !options.length}
        >
          <option value="">-- Select a {label} --</option>
          {options.map(option => (
            <option key={option.id} value={option.id}>
              {option.displayName || `Unnamed ${reportType}`}
            </option>
          ))}
        </select>
        {loading && <p className={styles.hint}>Loading {reportType} list...</p>}
        {loadError && (
          <p role="alert" className={styles.hint}>
            Could not load the {reportType} list. Please refresh the page.
          </p>
        )}
        {!loading && !loadError && !options.length && (
          <p className={styles.hint}>
            {isStudent ? 'No students available to export.' : 'No classes available to export.'}
          </p>
        )}
        {!loading && !loadError && options.length > 0 && !selectedId && (
          <p className={styles.hint}>Select a {reportType} to enable the download.</p>
        )}
      </div>
    </ReportDownloadButton>
  );
};

export default ReportExportPanel;
