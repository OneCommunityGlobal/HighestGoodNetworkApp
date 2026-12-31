import React, { useEffect, useState } from 'react';
import { Row, Col, Nav, NavItem, NavLink } from 'reactstrap';
import { useSelector } from 'react-redux';
import DashboardLayout from './DashboardLayout/DashboardLayout';
import styles from './ReportsView.module.css';
import ReportExportPanel from './components/ReportExportPanel/ReportExportPanel';
import InsightsWidget from '../AnalyticsDashboard/InsightsWidget';
import IndividualReportView from './components/IndividualReportView/IndividualReportView';
import ClassPerformanceView from './components/ClassPerformanceView/ClassPerformanceView';
import OverviewReportView from './components/OverviewReportView/OverviewReportView';
import ReportDownloadButton from '../AnalyticsDashboard/ReportDownloadButton';
import { fetchEducatorStudents, fetchReportClasses } from './utils/reportsApi';

const ReportsView = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [students, setStudents] = useState([]);
  const [studentsError, setStudentsError] = useState(null);
  const [classes, setClasses] = useState([]);
  const [classesError, setClassesError] = useState(null);

  // Classes the user may see (GET /api/educator/reports/classes)
  useEffect(() => {
    let cancelled = false;
    fetchReportClasses()
      .then(list => {
        if (!cancelled) setClasses(list);
      })
      .catch(err => {
        if (!cancelled) {
          setClassesError(err?.response?.data?.error || 'Could not load the class list.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Real students for the Individual tab (GET /api/educator/students)
  useEffect(() => {
    let cancelled = false;
    fetchEducatorStudents()
      .then(list => {
        if (!cancelled) setStudents(list);
      })
      .catch(err => {
        if (!cancelled) {
          setStudentsError(err?.response?.data?.error || 'Could not load the student list.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);
  const [filters, setFilters] = useState({
    studentId: null,
    classId: null,
    subject: 'All Subjects',
    dateRange: null,
  });

  const darkMode = useSelector(state => state.theme?.darkMode || false);

  return (
    <DashboardLayout>
      <div className={`${darkMode ? styles.darkMode : ''}`}>
        <div className={`${styles.dashboardContainer} ${darkMode ? styles.darkMode : ''}`}>
          {/* Header */}
          <div className={`${styles.dashboardHeader} ${darkMode ? styles.darkMode : ''}`}>
            <h1 className={`${styles.dashboardTitle} ${darkMode ? styles.darkMode : ''}`}>
              Analytics: Actionable Visualizations
            </h1>
          </div>

          {/* Tab Navigation */}
          <div className={`${styles.tabNavigation}`}>
            <Nav tabs className={`${styles.navTabs}`}>
              <NavItem>
                <NavLink
                  className={`${activeTab === 'overview' ? styles.activeTab : ''}`}
                  onClick={() => setActiveTab('overview')}
                >
                  Overview
                </NavLink>
              </NavItem>
              <NavItem>
                <NavLink
                  className={`${activeTab === 'individual' ? styles.activeTab : ''}`}
                  onClick={() => setActiveTab('individual')}
                >
                  Individual Student Report
                </NavLink>
              </NavItem>
              <NavItem>
                <NavLink
                  className={`${activeTab === 'class' ? styles.activeTab : ''}`}
                  onClick={() => setActiveTab('class')}
                >
                  Class Performance
                </NavLink>
              </NavItem>
            </Nav>
          </div>

          {/* Filter Bar for Individual/Class Views */}
          {(activeTab === 'individual' || activeTab === 'class') && (
            <div className={`${styles.filterBar}`}>
              <Row>
                <Col md={6}>
                  <label htmlFor="studentClassSelect">
                    {activeTab === 'individual' ? 'Select Student:' : 'Select Class:'}
                  </label>
                  <select
                    id="studentClassSelect"
                    className={styles.formControl}
                    value={
                      activeTab === 'individual' ? filters.studentId || '' : filters.classId || ''
                    }
                    onChange={e => {
                      if (activeTab === 'individual') {
                        setFilters({ ...filters, studentId: e.target.value || null });
                      } else {
                        setFilters({ ...filters, classId: e.target.value || null });
                      }
                    }}
                  >
                    <option value="">
                      {activeTab === 'individual'
                        ? '-- Select a Student --'
                        : '-- Select a Class --'}
                    </option>
                    {activeTab === 'individual'
                      ? students.map(student => (
                          <option key={student.id} value={student.id}>
                            {student.name}
                          </option>
                        ))
                      : classes.map(cls => (
                          <option key={cls.id} value={cls.id}>
                            {cls.name}
                          </option>
                        ))}
                  </select>
                  {activeTab === 'individual' && studentsError && (
                    <p role="alert">{studentsError}</p>
                  )}
                  {activeTab === 'class' && classesError && <p role="alert">{classesError}</p>}
                </Col>
              </Row>
            </div>
          )}

          {/* Render Active Tab Content */}
          {activeTab === 'individual' && filters.studentId && (
            <ReportDownloadButton reportType="student" studentId={filters.studentId} />
          )}
          {/* Class export is hidden until the backend exports by class id (action item 16). */}
          {activeTab === 'overview' && (
            <>
              {/* Live key insights and report export (kept from development) */}
              <div className={styles.overviewWidgets}>
                <InsightsWidget />
                <div id="report-export">
                  <ReportExportPanel />
                </div>
              </div>
              <OverviewReportView />
            </>
          )}

          {activeTab === 'individual' && <IndividualReportView filters={filters} />}

          {activeTab === 'class' && <ClassPerformanceView filters={filters} />}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default ReportsView;
