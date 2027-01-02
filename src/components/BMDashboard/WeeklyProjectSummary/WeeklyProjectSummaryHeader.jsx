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

export default function WeeklyProjectSummaryHeader({
  handleSaveAsPDF,
  isGeneratingPDF = false,
  handleSaveAsJPEG,
  isGeneratingJPEG = false,
}) {
  const isExporting = isGeneratingPDF || isGeneratingJPEG;
  const dispatch = useDispatch();
  const [comparisonDropdownOpen, setComparisonDropdownOpen] = useState(false);
  const projectFilter = useSelector(state => state.weeklyProjectSummary?.projectFilter);
  const dateRangeFilter = useSelector(state => state.weeklyProjectSummary?.dateRangeFilter);
  const comparisonPeriodFilter = useSelector(
    state => state.weeklyProjectSummary?.comparisonPeriodFilter,
  );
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

  const projectOptions = useMemo(() => ['One Community'], []);
  const dateRangeOptions = useMemo(() => [getLastTwoCompletedWeeks().lastWeek], []);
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
            disabled={isExporting}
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
            disabled={isExporting}
          >
            {dateRangeOptions.map(option => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Input>

          <Dropdown
            className={styles.weeklySummaryComparisonDropdown}
            isOpen={comparisonDropdownOpen && !isExporting}
            toggle={() => setComparisonDropdownOpen(prev => !prev)}
          >
            <DropdownToggle caret disabled={isExporting}>
              {comparisonPeriodFilter || DEFAULT_COMPARISON}
            </DropdownToggle>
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
            disabled={isExporting}
          >
            {isGeneratingPDF ? (
              <>
                <span className={styles.spinner} /> Generating PDF...
              </>
            ) : (
              'Share PDF'
            )}
          </Button>

          <Button
            className={`${styles.weeklySummaryShareBtn}`}
            onClick={handleSaveAsJPEG}
            disabled={isExporting}
          >
            {isGeneratingJPEG ? (
              <>
                <span className={styles.spinner} /> Generating JPEG...
              </>
            ) : (
              'Export as JPEG'
            )}
          </Button>
        </div>
      </header>
    </div>
  );
}
