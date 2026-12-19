import { useEffect, useMemo, useState } from 'react';
import { Input, Button, Dropdown, DropdownToggle, DropdownMenu, DropdownItem } from 'reactstrap';
import { useSelector, useDispatch } from 'react-redux';
import moment from 'moment-timezone';
import {
  setProjectFilter,
  setDateRangeFilter,
  setComparisonPeriodFilter,
} from '../../../actions/bmdashboard/weeklyProjectSummaryActions';
import { COMPARISON_OPTIONS, DEFAULT_COMPARISON } from './comparisonDateUtils';
import styles from './WeeklyProjectSummary.module.css';

export default function WeeklyProjectSummaryHeader({ handleSaveAsPDF, isGeneratingPDF = false }) {
  const dispatch = useDispatch();
  const [comparisonDropdownOpen, setComparisonDropdownOpen] = useState(false);
  const projectFilter = useSelector(state => state.weeklyProjectSummary?.projectFilter);
  const dateRangeFilter = useSelector(state => state.weeklyProjectSummary?.dateRangeFilter);
  const comparisonPeriodFilter = useSelector(
    state => state.weeklyProjectSummary?.comparisonPeriodFilter,
  );
  const bmProjects = useSelector(state => state.bmProjects || []);
  const darkMode = useSelector(state => state.theme.darkMode);

  const getLastTwoCompletedWeeks = () => {
    // const now = moment().tz('America/Los_Angeles');

    const lastWeekStart = moment()
      .subtract(1, 'week')
      .startOf('week')
      .format('MMM DD, YY');
    const lastWeekEnd = moment()
      .subtract(1, 'week')
      .endOf('week')
      .format('MMM DD, YY');

    const prevWeekStart = moment()
      .subtract(2, 'weeks')
      .startOf('week')
      .format('MMM DD, YY');
    const prevWeekEnd = moment()
      .subtract(2, 'weeks')
      .endOf('week')
      .format('MMM DD, YY');

    return {
      lastWeek: `${lastWeekStart} - ${lastWeekEnd}`,
      prevWeek: `${prevWeekStart} - ${prevWeekEnd}`,
    };
  };

  useEffect(() => {
    const { lastWeek } = getLastTwoCompletedWeeks();
    dispatch(setDateRangeFilter(lastWeek));
    dispatch(setComparisonPeriodFilter(DEFAULT_COMPARISON));
  }, [dispatch]);

  const projectOptions = useMemo(() => {
    const names = bmProjects.map(project => project.name).filter(Boolean);
    const currentProject = projectFilter && !names.includes(projectFilter) ? [projectFilter] : [];
    return ['All Projects', ...new Set([...currentProject, ...names])];
  }, [bmProjects, projectFilter]);
  const dateRangeOptions = useMemo(() => {
    const { lastWeek, prevWeek } = getLastTwoCompletedWeeks();
    return [lastWeek, prevWeek];
  }, []);
  const comparisonOptions = useMemo(() => COMPARISON_OPTIONS, []);

  return (
    <div className={`${styles.weeklySummaryHeaderWrapper} ${darkMode ? styles.darkMode : ''}`}>
      <header className={`${styles.weeklySummaryHeaderContainer}`}>
        <h1 className={`${styles.weeklySummaryHeaderTitle}`}>Weekly Project Summary</h1>

        <div className={`${styles.weeklySummaryHeaderControls}`}>
          <Input
            type="select"
            value={projectFilter}
            onChange={e => dispatch(setProjectFilter(e.target.value))}
            aria-label="Project Filter"
          >
            {projectOptions.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Input>

          <Input
            type="select"
            value={dateRangeFilter}
            onChange={e => dispatch(setDateRangeFilter(e.target.value))}
            aria-label="Select Date Range"
          >
            {dateRangeOptions.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Input>

          <Dropdown
            className={styles.weeklySummaryComparisonDropdown}
            isOpen={comparisonDropdownOpen}
            toggle={() => setComparisonDropdownOpen(prev => !prev)}
          >
            <DropdownToggle caret>{comparisonPeriodFilter || DEFAULT_COMPARISON}</DropdownToggle>
            <DropdownMenu>
              {comparisonOptions.map(option => (
                <DropdownItem
                  key={option}
                  onClick={() => dispatch(setComparisonPeriodFilter(option))}
                >
                  {option}
                </DropdownItem>
              ))}
            </DropdownMenu>
          </Dropdown>

          <Button
            className={`${styles.weeklySummaryShareBtn}`}
            onClick={handleSaveAsPDF}
            disabled={isGeneratingPDF}
          >
            {isGeneratingPDF ? (
              <>
                <span className={styles.spinner} /> Generating PDF...
              </>
            ) : (
              'Share PDF'
            )}
          </Button>
        </div>
      </header>
    </div>
  );
}
