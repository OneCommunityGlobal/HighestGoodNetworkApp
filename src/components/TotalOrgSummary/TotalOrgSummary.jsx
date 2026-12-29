/* eslint-disable testing-library/no-node-access */
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { getPdfCaptureScale, PDF_JPEG_QUALITY } from './pdfCapture';
import { generateTotalOrgJpeg } from './jpegExport';
import {
  bakeDarkMapTilesForExport,
  copyLiveCanvasesToClone,
  getExportBackgroundColor,
  removeCollapsedSections,
  replaceCanvasesWithImages,
  restoreCanvases,
  tagLiveCanvasesForExport,
  untagLiveCanvasesForExport,
} from './exportDomHelpers';
import 'moment-timezone';
import { useEffect, useRef, useState } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { connect } from 'react-redux';
import {
  Alert,
  Button,
  Col,
  Container,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
} from 'reactstrap';

import hasPermission from '~/utils/permissions';

// actions
import { getTaskAndProjectStats, getTotalOrgSummary } from '~/actions/totalOrgSummary';

import { clsx } from 'clsx';
import '../Header/index.module.css';
import AccordianWrapper from './AccordianWrapper/AccordianWrapper';
import AnniversaryCelebrated from './AnniversaryCelebrated/AnniversaryCelebrated';
import BlueSquareStats from './BlueSquareStats/BlueSquareStats';
import GlobalVolunteerMap from './GlobalVolunteerMap/GlobalVolunteerMap';
import HoursCompletedBarChart from './HoursCompleted/HoursCompletedBarChart';
import NumbersVolunteerWorked from './NumbersVolunteerWorked/NumbersVolunteerWorked';
import TaskCompletedBarChart from './TaskCompleted/TaskCompletedBarChart';
import TeamStats from './TeamStats/TeamStats';
import styles from './TotalOrgSummary.module.css';
import VolunteerActivities from './VolunteerActivities/VolunteerActivities';
import VolunteerHoursDistribution, {
  mergeHoursBuckets,
} from './VolunteerHoursDistribution/VolunteerHoursDistribution';
import RoleDistributionPieChart from './VolunteerRolesTeamDynamics/RoleDistributionPieChart';
import WorkDistributionBarChart from './VolunteerRolesTeamDynamics/WorkDistributionBarChart';
import VolunteerStatus from './VolunteerStatus/VolunteerStatus';
import VolunteerStatusChart from './VolunteerStatus/VolunteerStatusChart';
import VolunteerTrendsLineChart from './VolunteerTrendsLineChart/VolunteerTrendsLineChart';
import { formatLocalDateForApi, getCurrentWeekDates, getPreviousWeekDates } from './dateRangeUtils';
import { hideSectionInSet, loadStoredFilters, saveStoredFilters } from './sectionVisibility';

function shiftDate(date, diffDays, type) {
  if (type === 'Week Over Week') return new Date(date.setDate(date.getDate() - diffDays));
  if (type === 'Month Over Month') return new Date(date.setMonth(date.getMonth() - 1));
  if (type === 'Year Over Year') return new Date(date.setFullYear(date.getFullYear() - 1));
  return null;
}

function calculateComparisonDates(comparisonType, fromDate, toDate) {
  const start = new Date(fromDate);
  const end = new Date(toDate);
  const diffDays = Math.ceil(Math.abs(end - start) / (1000 * 60 * 60 * 24));
  const shiftedStart = shiftDate(start, diffDays, comparisonType);
  const shiftedEnd = shiftDate(end, diffDays, comparisonType);
  return {
    comparisonStartDate: shiftedStart ? shiftedStart.toISOString().split('T')[0] : null,
    comparisonEndDate: shiftedEnd ? shiftedEnd.toISOString().split('T')[0] : null,
  };
}

function validatePDFPrerequisites(volunteerStats, isLoading) {
  if (typeof jsPDF === 'undefined' || typeof html2canvas === 'undefined') {
    // eslint-disable-next-line no-alert
    alert('Required PDF libraries not loaded. Please refresh the page.');
    return false;
  }
  if (!volunteerStats || isLoading) {
    // eslint-disable-next-line no-alert
    alert('Please wait for data to load before generating PDF.');
    return false;
  }
  return true;
}

function adjustTitleRowForPDF(clonedContent) {
  const titleRow = clonedContent.querySelector('[data-pdf-title-row]');
  if (!titleRow) return;
  titleRow.style.setProperty('background-color', '#fff', 'important');
  const titleCol = titleRow.querySelector('[data-pdf-title-col]');
  if (titleCol) titleCol.style.width = '100%';
  const mainTitle = titleRow.querySelector('h3');
  if (mainTitle) {
    mainTitle.style.fontSize = '24pt';
    mainTitle.style.fontWeight = 'bold';
    mainTitle.style.textAlign = 'left';
    mainTitle.style.setProperty('color', '#000', 'important');
    mainTitle.style.setProperty('text-shadow', 'none', 'important');
    mainTitle.style.margin = '0';
  }
}

function buildPDFContainer() {
  const pdfContainer = document.createElement('div');
  pdfContainer.id = 'pdf-export-container';
  Object.assign(pdfContainer.style, {
    width: '100%',
    padding: '0',
    position: 'absolute',
    left: '-9999px',
    top: '0',
    zIndex: '9999',
    boxSizing: 'border-box',
    minHeight: '100%',
    margin: '0',
  });
  return pdfContainer;
}

async function captureAndSavePDF(pdfContainer, darkMode) {
  const width = pdfContainer.scrollWidth;
  const height = pdfContainer.scrollHeight;
  const screenshotCanvas = await html2canvas(pdfContainer, {
    scale: getPdfCaptureScale(width, height),
    useCORS: true,
    // JPEG has no transparency, so paint the theme background instead of black.
    backgroundColor: getExportBackgroundColor(darkMode),
    windowWidth: width,
    windowHeight: height,
    logging: false,
  });
  if (!screenshotCanvas) throw new Error('html2canvas failed to capture the content.');
  const imgData = screenshotCanvas.toDataURL('image/jpeg', PDF_JPEG_QUALITY);
  if (!imgData || imgData.length < 100) throw new Error('Invalid image data generated.');
  const pdfWidth = 210;
  const imgHeight = (screenshotCanvas.height * pdfWidth) / screenshotCanvas.width;
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: [pdfWidth, imgHeight],
    compress: true,
  });
  doc.addImage(imgData, 'JPEG', 0, 0, pdfWidth, imgHeight, undefined, 'FAST');
  doc.save(`volunteer-report-${new Date().toLocaleDateString('en-CA')}.pdf`);
}

function buildPDFStyles(darkMode) {
  const styleElem = document.createElement('style');
  styleElem.textContent = `
    [data-pdf-root] {
      padding: 20px !important; margin: 0 !important; box-shadow: none !important;
      border: none !important; width: 100% !important; min-height: 100% !important;
    }
    [data-pdf-title-row] {
      display: flex !important; justify-content: space-between !important;
      align-items: center !important; margin-bottom: 20px !important;
      width: 100% !important; padding: 0 !important;
    }
    [data-pdf-block] {
      page-break-inside: avoid; break-inside: avoid; margin: 15px 0 !important;
      padding: 20px !important;
      background-color: ${darkMode ? '#1C2541' : '#fff'} !important;
      border: 1px solid ${darkMode ? '#3a3a3a' : '#e0e0e0'} !important;
      border-radius: 10px !important;
      box-shadow: ${
        darkMode
          ? '0 2px 12px 0 rgba(255,255,255,0.18), 0 1.5px 8px 0 rgba(255,255,255,0.10)'
          : '0 2px 4px rgba(0, 0, 0, 0.08)'
      } !important;
      overflow: hidden !important;
    }
    img, svg { max-width: 100% !important; height: auto !important; page-break-inside: avoid !important; }
    .recharts-wrapper { width: 100% !important; height: auto !important; }
    table { page-break-inside: avoid !important; }
    .Collapsible__trigger:not(.org-section-header) {
      background-color: ${darkMode ? '#1C2541' : '#fff'} !important;
      color: ${darkMode ? '#fff' : '#000'} !important;
    }
    .volunteerStatusGrid {
      display: grid !important; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)) !important;
      gap: 1.5rem !important; width: 100% !important; margin-top: 15px !important;
    }
    .component-pie-chart-label {
      font-size: 12px !important; font-weight: 600 !important; color: #000 !important;
      overflow: hidden !important; text-overflow: ellipsis !important;
    }
    [data-pdf-title] p {
      font-size: 1.5em !important; font-weight: bold !important; text-align: center !important;
      margin: 10px !important; color: ${darkMode ? '#fff' : '#333'} !important;
      text-shadow: ${darkMode ? '0 1px 4px #000, 0 0 2px #000' : 'none'} !important;
    }
    [data-pdf-label] {
      color: ${darkMode ? '#fff' : '#000'} !important;
      background-color: transparent !important;
      border-color: ${darkMode ? '#64748b' : '#e0e0e0'} !important;
      opacity: 1 !important;
    }
    ${
      darkMode
        ? `
      .componentContainer h1, .componentContainer h2, .componentContainer h3,
      .componentContainer h4, .componentContainer h5, .componentContainer h6,
      .componentContainer p, .componentContainer .totalOrgChartTitle,
      .componentContainer .volunteerStatusGrid h3, .componentContainer .card-title,
      .componentContainer .statistics-title, .componentContainer .Collapsible__trigger,
      .componentContainer .volunteer-status-header, .componentContainer .volunteer-status-title {
        color: #fff !important; text-shadow: 0 1px 4px #000, 0 0 2px #000 !important;
      }
      .componentContainer [data-pdf-title] p, .componentContainer [data-pdf-title] {
        color: #fff !important; text-shadow: 0 1px 4px #000, 0 0 2px #000 !important;
      }`
        : ''
    }
  `;
  return styleElem;
}

async function fetchOrgStats(props, selectedComparison, currentFromDate, currentToDate) {
  const { comparisonStartDate, comparisonEndDate } = calculateComparisonDates(
    selectedComparison,
    currentFromDate,
    currentToDate,
  );
  const volunteerStatsResponse = await props.getTotalOrgSummary(
    currentFromDate,
    currentToDate,
    comparisonStartDate,
    comparisonEndDate,
  );
  const taskAndProjectStatsResponse = await props.getTaskAndProjectStats(
    currentFromDate,
    currentToDate,
  );
  return { ...volunteerStatsResponse.data, taskAndProjectStats: taskAndProjectStatsResponse };
}

// Mentors card must match the TOTAL MENTORS donut: same source
// (top-level mentorNumberStats) and same total (sum of the donut segments).
function getMentorDonutTotal(mentorNumberStats) {
  if (!mentorNumberStats) return null;
  const { donutChartData, activeMentors, newMentors, deactivatedMentors } = mentorNumberStats;
  if (donutChartData?.existingActive !== undefined) {
    return (
      (donutChartData.existingActive?.count || 0) +
      (donutChartData.newActive?.count || 0) +
      (donutChartData.deactivated?.count || 0)
    );
  }
  return (activeMentors?.count || 0) + (newMentors?.count || 0) + (deactivatedMentors?.count || 0);
}

function buildMentorsCardValue(mentorNumberStats, fallbackMentors) {
  const total = getMentorDonutTotal(mentorNumberStats);
  if (total === null) return fallbackMentors;
  const base = mentorNumberStats.totalMentors || fallbackMentors;
  return base && typeof base === 'object' ? { ...base, count: total } : total;
}

async function generateTotalOrgPdf({ rootRef, darkMode, volunteerStats, isLoading }) {
  if (!validatePDFPrerequisites(volunteerStats, isLoading)) return;
  await new Promise(resolve => setTimeout(resolve, 5000));
  // Tagged before anything is cloned or swapped to images, so each clone can be paired back
  // with the one live canvas it came from instead of guessing from size/parent class.
  const taggedCanvases = tagLiveCanvasesForExport(rootRef.current);
  const chartCanvases = document.querySelectorAll(
    '[data-chart="volunteer-status"] canvas, [data-chart="mentor-status"] canvas',
  );
  const originalCanvases = replaceCanvasesWithImages(chartCanvases);
  const pdfContainer = buildPDFContainer();
  pdfContainer.classList.toggle('bg-oxford-blue', darkMode);
  const clonedContent = rootRef.current.cloneNode(true);
  clonedContent
    .querySelectorAll('[data-pdf-hide], .controls, .no-print')
    .forEach(el => el.remove());
  removeCollapsedSections(clonedContent);
  copyLiveCanvasesToClone(
    Array.from(rootRef.current.querySelectorAll('canvas')),
    Array.from(clonedContent.querySelectorAll('canvas')),
  );
  if (darkMode) {
    await bakeDarkMapTilesForExport(clonedContent);
  }
  adjustTitleRowForPDF(clonedContent);
  pdfContainer.appendChild(buildPDFStyles(darkMode));
  pdfContainer.appendChild(clonedContent);
  document.body.appendChild(pdfContainer);
  await captureAndSavePDF(pdfContainer, darkMode);
  restoreCanvases(originalCanvases);
  untagLiveCanvasesForExport(taggedCanvases);
  document.body.removeChild(pdfContainer);
}

export function ReportHeader({
  darkMode,
  selectedDateRange,
  selectedComparison,
  dateRangeDropdownOpen,
  comparisonDropdownOpen,
  isGeneratingPDF,
  isGeneratingJpeg,
  onDateRangeToggle,
  onComparisonToggle,
  onDateRangeSelect,
  onComparisonSelect,
  onSavePDF,
  onExportJpeg,
}) {
  return (
    <Row className={styles.totalOrgReportHeaderRow} data-pdf-title-row>
      <div className={styles.reportHeaderTitle} data-pdf-title-col>
        <h3 className="my-0">Total Org Summary</h3>
      </div>
      <div className={styles.reportHeaderActions}>
        <Dropdown isOpen={dateRangeDropdownOpen} toggle={onDateRangeToggle}>
          <DropdownToggle caret>{selectedDateRange}</DropdownToggle>
          <DropdownMenu>
            <DropdownItem onClick={() => onDateRangeSelect('Current Week')}>
              Current Week
            </DropdownItem>
            <DropdownItem onClick={() => onDateRangeSelect('Previous Week')}>
              Previous Week
            </DropdownItem>
            <DropdownItem onClick={() => onDateRangeSelect('Select Date Range')}>
              Select Date Range
            </DropdownItem>
          </DropdownMenu>
        </Dropdown>
        <Dropdown isOpen={comparisonDropdownOpen} toggle={onComparisonToggle}>
          <DropdownToggle caret>{selectedComparison}</DropdownToggle>
          <DropdownMenu>
            <DropdownItem onClick={() => onComparisonSelect('No Comparison')}>
              No Comparison
            </DropdownItem>
            <DropdownItem onClick={() => onComparisonSelect('Week Over Week')}>
              Week Over Week
            </DropdownItem>
            <DropdownItem onClick={() => onComparisonSelect('Month Over Month')}>
              Month Over Month
            </DropdownItem>
            <DropdownItem onClick={() => onComparisonSelect('Year Over Year')}>
              Year Over Year
            </DropdownItem>
          </DropdownMenu>
        </Dropdown>
        <Button
          className={styles.sharePdfBtn}
          data-pdf-hide
          onClick={onSavePDF}
          disabled={isGeneratingPDF || isGeneratingJpeg}
        >
          {isGeneratingPDF ? 'Generating PDF...' : 'Save as PDF'}
        </Button>
        <Button
          className={styles.exportJpegBtn}
          data-pdf-hide
          onClick={onExportJpeg}
          disabled={isGeneratingPDF || isGeneratingJpeg}
        >
          {isGeneratingJpeg ? 'Exporting Images...' : 'Download Website Images'}
        </Button>
      </div>
    </Row>
  );
}

function DateRangeModal({
  showDatePicker,
  darkMode,
  startDate,
  endDate,
  onToggle,
  onStartChange,
  onEndChange,
  onCancel,
  onApply,
}) {
  return (
    <Modal
      isOpen={showDatePicker}
      toggle={onToggle}
      className={darkMode ? styles.dateRangeModalDark : undefined}
    >
      <ModalHeader toggle={onToggle}>Select Date Range</ModalHeader>
      <ModalBody>
        <div className="d-flex flex-column gap-4">
          <div>
            <label htmlFor="start-date" style={{ display: 'block', marginBottom: '1rem' }}>
              Start Date
            </label>
            <div style={{ padding: '0.5rem 0' }}>
              <DatePicker
                id="start-date"
                selected={startDate}
                onChange={onStartChange}
                className={clsx('form-control', darkMode && styles.datePickerInputDark)}
                calendarClassName={darkMode ? 'total-org-datepicker-dark' : undefined}
                dateFormat="MM/dd/yyyy"
                placeholderText="Select start date"
              />
            </div>
          </div>
          <div>
            <label htmlFor="end-date" style={{ display: 'block', marginBottom: '1rem' }}>
              End Date
            </label>
            <div style={{ padding: '0.5rem 0' }}>
              <DatePicker
                id="end-date"
                selected={endDate}
                onChange={onEndChange}
                className={clsx('form-control', darkMode && styles.datePickerInputDark)}
                calendarClassName={darkMode ? 'total-org-datepicker-dark' : undefined}
                dateFormat="MM/dd/yyyy"
                placeholderText="Select end date"
                minDate={startDate}
              />
            </div>
          </div>
        </div>
      </ModalBody>
      <ModalFooter>
        <Button color="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button color="primary" onClick={onApply} disabled={!startDate || !endDate}>
          Apply
        </Button>
      </ModalFooter>
    </Modal>
  );
}

const { start: fromDate, end: toDate } = getPreviousWeekDates();

function TotalOrgSummary(props) {
  const { darkMode, error } = props;
  const storedFilters = loadStoredFilters();
  const [isVolunteerFetchingError, setIsVolunteerFetchingError] = useState(false);
  const [volunteerStats, setVolunteerStats] = useState(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isGeneratingJpeg, setIsGeneratingJpeg] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [dateRangeDropdownOpen, setDateRangeDropdownOpen] = useState(false);
  const [comparisonDropdownOpen, setComparisonDropdownOpen] = useState(false);
  const [selectedDateRange, setSelectedDateRange] = useState(
    storedFilters?.selectedDateRange ?? 'Previous Week',
  );
  const [selectedComparison, setSelectedComparison] = useState(
    storedFilters?.selectedComparison ?? 'No Comparison',
  );
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [startDate, setStartDate] = useState(() =>
    storedFilters?.startDate ? new Date(storedFilters.startDate) : null,
  );
  const [endDate, setEndDate] = useState(() =>
    storedFilters?.endDate ? new Date(storedFilters.endDate) : null,
  );
  const [hiddenSections, setHiddenSections] = useState(() => new Set());

  /* BUG FIX:
  fromDate/toDate are already the previous week (computed above via getPreviousWeekDates() above).
  Use them directly as the initial date range to match the 'Previous Week' default label.
  */

  const [currentFromDate, setCurrentFromDate] = useState(
    storedFilters?.currentFromDate ?? fromDate,
  );
  const [currentToDate, setCurrentToDate] = useState(storedFilters?.currentToDate ?? toDate);

  const rootRef = useRef(null);
  const cacheRef = useRef({});

  useEffect(() => {
    saveStoredFilters({
      selectedDateRange,
      selectedComparison,
      currentFromDate,
      currentToDate,
      startDate: startDate ? startDate.toISOString() : null,
      endDate: endDate ? endDate.toISOString() : null,
    });
  }, [selectedDateRange, selectedComparison, currentFromDate, currentToDate, startDate, endDate]);

  const hideSection = sectionId => {
    setHiddenSections(prev => hideSectionInSet(prev, sectionId));
  };

  const restoreAllSections = () => setHiddenSections(new Set());

  useEffect(() => {
    let cancelled = false;

    const fetchVolunteerStats = async () => {
      try {
        setIsLoading(true);

        const { comparisonStartDate, comparisonEndDate } = calculateComparisonDates(
          selectedComparison,
          currentFromDate,
          currentToDate,
        );

        const cacheKey = `${currentFromDate}_${currentToDate}_${selectedComparison}`;

        if (cacheRef.current[cacheKey]) {
          if (!cancelled) {
            setVolunteerStats(cacheRef.current[cacheKey]);
            setIsLoading(false);
          }
          return;
        }

        const [volunteerStatsResponse, taskAndProjectStatsResponse] = await Promise.all([
          props.getTotalOrgSummary(
            currentFromDate,
            currentToDate,
            comparisonStartDate,
            comparisonEndDate,
          ),
          props.getTaskAndProjectStats(currentFromDate, currentToDate),
        ]);

        if (!cancelled) {
          const merged = {
            ...volunteerStatsResponse.data,
            taskAndProjectStats: taskAndProjectStatsResponse,
          };
          cacheRef.current[cacheKey] = merged;
          setVolunteerStats(merged);
          setIsLoading(false);
        }
      } catch (catchFetchError) {
        if (!cancelled) setIsVolunteerFetchingError(true);
      }
    };

    const debounceTimer = setTimeout(fetchVolunteerStats, 300);

    return () => {
      cancelled = true;
      clearTimeout(debounceTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentFromDate, currentToDate, selectedComparison]);

  const handleSaveAsPDF = async () => {
    if (isGeneratingPDF) return;
    setIsGeneratingPDF(true);
    try {
      await generateTotalOrgPdf({ rootRef, darkMode, volunteerStats, isLoading });
    } catch (pdfError) {
      // eslint-disable-next-line no-console
      console.error('PDF generation failed:', pdfError);
      // eslint-disable-next-line no-alert
      alert(`Error generating PDF: ${pdfError.message}`);
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleExportAsJpeg = async () => {
    if (isGeneratingJpeg || isGeneratingPDF) return;
    if (!volunteerStats || isLoading) {
      // eslint-disable-next-line no-alert
      alert('Please wait for data to load before exporting.');
      return;
    }
    setIsGeneratingJpeg(true);
    try {
      await generateTotalOrgJpeg({
        rootRef,
        darkMode,
        fromDate: currentFromDate,
        toDate: currentToDate,
      });
    } catch (jpegError) {
      // eslint-disable-next-line no-console
      console.error('JPEG export failed:', jpegError);
      // eslint-disable-next-line no-alert
      alert(`Error exporting JPEG: ${jpegError.message}`);
    } finally {
      setIsGeneratingJpeg(false);
    }
  };

  const handleDateRangeSelect = option => {
    if (option === 'Select Date Range') {
      setShowDatePicker(true);
      return;
    }
    setSelectedDateRange(option);
    setShowDatePicker(false);
    setSelectedComparison('No Comparison');
    if (option === 'Current Week') {
      const { start, end } = getCurrentWeekDates();
      setCurrentFromDate(start);
      setCurrentToDate(end);
    } else if (option === 'Previous Week') {
      const { start, end } = getPreviousWeekDates();
      setCurrentFromDate(start);
      setCurrentToDate(end);
    }
  };

  const handleDatePickerSubmit = () => {
    if (startDate && endDate) {
      setSelectedDateRange(`${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`);
      setShowDatePicker(false);
      setSelectedComparison('No Comparison');
      setCurrentFromDate(formatLocalDateForApi(startDate));
      setCurrentToDate(formatLocalDateForApi(endDate));
    }
  };

  if (error || isVolunteerFetchingError) {
    return (
      <Container className={clsx(styles.containerTotalOrgWrapper, darkMode && 'bg-oxford-blue')}>
        <Row
          className="align-self-center pt-2"
          data-testid="error"
          style={{ width: '30%', margin: '0 auto' }}
        >
          <Col>
            <Alert color="danger">Error! {error?.message}</Alert>
          </Col>
        </Row>
      </Container>
    );
  }

  return (
    <Container
      fluid
      className={clsx(
        styles.containerTotalOrgWrapper,
        'py-3 mb-5',
        darkMode ? 'bg-oxford-blue text-light' : 'cbg--white-smoke',
      )}
    >
      <div ref={rootRef} data-pdf-root>
        {/*
          NOTE: The header Row and the date-range Modal used to also be written out
          inline here (duplicating ReportHeader / DateRangeModal below), which caused
          "Total Org Summary" + the dropdowns + Save as PDF button to render twice on
          the page. That inline JSX has been removed — ReportHeader and DateRangeModal
          are the single source of truth for this UI now.
        */}
        <ReportHeader
          darkMode={darkMode}
          selectedDateRange={selectedDateRange}
          selectedComparison={selectedComparison}
          dateRangeDropdownOpen={dateRangeDropdownOpen}
          comparisonDropdownOpen={comparisonDropdownOpen}
          isGeneratingPDF={isGeneratingPDF}
          isGeneratingJpeg={isGeneratingJpeg}
          onDateRangeToggle={() => setDateRangeDropdownOpen(!dateRangeDropdownOpen)}
          onComparisonToggle={() => setComparisonDropdownOpen(!comparisonDropdownOpen)}
          onDateRangeSelect={handleDateRangeSelect}
          onComparisonSelect={setSelectedComparison}
          onSavePDF={handleSaveAsPDF}
          onExportJpeg={handleExportAsJpeg}
        />
        {hiddenSections.size > 0 && (
          <div
            className={clsx(
              styles.hiddenSectionsNotice,
              darkMode && styles.hiddenSectionsNoticeDark,
            )}
            data-pdf-hide
          >
            <span>Hidden sections: click Restore All or refresh the page to restore them.</span>
            <Button
              size="sm"
              color="secondary"
              className={styles.restoreAllBtn}
              onClick={restoreAllSections}
            >
              Restore All
            </Button>
          </div>
        )}
        <DateRangeModal
          showDatePicker={showDatePicker}
          darkMode={darkMode}
          startDate={startDate}
          endDate={endDate}
          onToggle={() => setShowDatePicker(!showDatePicker)}
          onStartChange={date => setStartDate(date)}
          onEndChange={date => setEndDate(date)}
          onCancel={() => setShowDatePicker(false)}
          onApply={handleDatePickerSubmit}
        />
        <hr />
        {!hiddenSections.has('volunteer-status') && (
          <AccordianWrapper
            title="Volunteer Status"
            section="volunteer-status"
            onHide={() => hideSection('volunteer-status')}
          >
            <Row>
              <Col lg={{ size: 12 }}>
                <VolunteerStatus
                  isLoading={isLoading}
                  volunteerNumberStats={
                    volunteerStats?.volunteerNumberStats
                      ? {
                          ...volunteerStats.volunteerNumberStats,
                          mentors: buildMentorsCardValue(
                            volunteerStats.mentorNumberStats,
                            volunteerStats.volunteerNumberStats?.mentors,
                          ),
                        }
                      : null
                  }
                  totalHoursWorked={volunteerStats?.totalHoursWorked}
                  mentorNumberStats={volunteerStats?.mentorNumberStats}
                  comparisonType={selectedComparison}
                />
              </Col>
            </Row>
          </AccordianWrapper>
        )}
        {!hiddenSections.has('volunteer-activities') && (
          <AccordianWrapper
            title="Volunteer Activities"
            section="volunteer-activities"
            onHide={() => hideSection('volunteer-activities')}
          >
            <Row>
              <Col lg={{ size: 12 }}>
                <VolunteerActivities
                  isLoading={isLoading}
                  totalSummariesSubmitted={volunteerStats?.totalSummariesSubmitted}
                  completedAssignedHours={volunteerStats?.completedAssignedHours}
                  totalBadgesAwarded={volunteerStats?.totalBadgesAwarded}
                  tasksStats={volunteerStats?.tasksStats}
                  totalActiveTeams={volunteerStats?.totalActiveTeams}
                  comparisonType={selectedComparison}
                />
              </Col>
            </Row>
          </AccordianWrapper>
        )}
        {!hiddenSections.has('global-distribution') && (
          <AccordianWrapper
            title="Global Distribution and Volunteer Status Overview"
            section="global-distribution"
            onHide={() => hideSection('global-distribution')}
          >
            <Row className={styles.globalDistributionRow} data-export-row="global-distribution">
              <Col lg={{ size: 6 }} className={styles.globalDistributionCol}>
                <div
                  className={clsx(
                    styles.componentContainer,
                    styles.componentBorder,
                    styles.globalDistributionPanel,
                  )}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      styles.mapTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Global Volunteer Network: Uniting Communities Worldwide</p>
                  </div>
                  {!isLoading && volunteerStats?.countryCounts && (
                    <div className={styles.countryCounts} aria-label="Volunteer country counts">
                      <p>
                        All-time contributing countries:{' '}
                        <strong>{volunteerStats.countryCounts.allTime}</strong>
                      </p>
                      <p>
                        Currently active countries:{' '}
                        <strong>{volunteerStats.countryCounts.active}</strong>
                      </p>
                    </div>
                  )}
                  <GlobalVolunteerMap
                    isLoading={isLoading}
                    locations={volunteerStats?.userLocations}
                    darkMode={darkMode}
                  />
                </div>
              </Col>
              <Col lg={{ size: 6 }} className={styles.globalDistributionCol}>
                <div
                  className={clsx(
                    styles.componentContainer,
                    styles.componentBorder,
                    styles.componentBorderLoose,
                    styles.globalDistributionPanel,
                  )}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Volunteer Status</p>
                  </div>
                  <VolunteerStatusChart
                    isLoading={isLoading}
                    volunteerNumberStats={volunteerStats?.volunteerNumberStats}
                    mentorNumberStats={volunteerStats?.mentorNumberStats}
                    comparisonType={selectedComparison}
                    darkMode={darkMode}
                  />
                </div>
              </Col>
            </Row>
          </AccordianWrapper>
        )}
        {!hiddenSections.has('volunteer-workload') && (
          <AccordianWrapper
            title="Volunteer Workload and Task Completion Analysis"
            section="volunteer-workload"
            onHide={() => hideSection('volunteer-workload')}
          >
            <Row>
              <Col lg={{ size: 12 }}>
                <div
                  className={clsx(styles.componentContainer, styles.componentBorder)}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Volunteer Hours Distribution</p>
                  </div>
                  <div
                    className="d-flex flex-column justify-content-center mt-4 gap-3"
                    style={{ gap: '20px' }}
                  >
                    <div
                      className="d-flex flex-row flex-wrap justify-content-center gap-4"
                      data-export-row="hours-distribution"
                    >
                      <VolunteerHoursDistribution
                        isLoading={isLoading}
                        darkMode={darkMode}
                        hoursData={
                          volunteerStats?.volunteerWorkedHoursStats ??
                          volunteerStats?.volunteerHoursStats
                        }
                        totalHoursData={volunteerStats?.totalHoursWorked}
                        title="Actual Hours Worked"
                      />
                      <VolunteerHoursDistribution
                        isLoading={isLoading}
                        darkMode={darkMode}
                        hoursData={volunteerStats?.volunteerCommittedHoursStats}
                        title="Weekly Committed Hours"
                        centerLabelLines={['TOTAL', 'VOLUNTEERS']}
                        useBucketCounts
                      />
                    </div>
                    <div className="d-flex flex-column align-items-center justify-content-center">
                      <NumbersVolunteerWorked
                        isLoading={isLoading}
                        data={{
                          count: mergeHoursBuckets(volunteerStats?.volunteerHoursStats).reduce(
                            (sum, bucket) => sum + (Number(bucket?.count) || 0),
                            0,
                          ),
                        }}
                        totalVolunteers={
                          volunteerStats?.volunteerNumberStats?.totalVolunteers?.count
                        }
                        rangeText="1+ hours"
                        darkMode={darkMode}
                      />
                    </div>
                  </div>
                </div>
              </Col>
              <Col lg={{ size: 6 }}>
                <div
                  className={clsx(styles.componentContainer, styles.componentBorder)}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Task Completed</p>
                  </div>
                  <div className="mt-4">
                    <TaskCompletedBarChart
                      isLoading={isLoading}
                      data={volunteerStats?.tasksStats}
                      darkMode={darkMode}
                    />
                  </div>
                </div>
              </Col>
              <Col lg={{ size: 6 }}>
                <div
                  className={clsx(styles.componentContainer, styles.componentBorder)}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Hours Completed</p>
                  </div>
                  <div className="mt-4">
                    <HoursCompletedBarChart
                      isLoading={isLoading}
                      data={volunteerStats?.taskAndProjectStats}
                      darkMode={darkMode}
                      comparisonType={selectedComparison}
                    />
                  </div>
                </div>
              </Col>
            </Row>
          </AccordianWrapper>
        )}
        {!hiddenSections.has('engagement-trends') && (
          <AccordianWrapper
            title="Volunteer Engagement Trends and Milestones"
            onHide={() => hideSection('engagement-trends')}
          >
            <Row>
              <Col lg={{ size: 7 }}>
                <div
                  className={clsx(styles.componentContainer, styles.componentBorder)}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Volunteer Trends by Time</p>
                  </div>
                  <VolunteerTrendsLineChart darkMode={darkMode} />
                </div>
              </Col>
              <Col lg={{ size: 5 }}>
                <div
                  className={clsx(styles.componentContainer, styles.componentBorder)}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Anniversary Celebrated</p>
                  </div>
                  <AnniversaryCelebrated
                    isLoading={isLoading}
                    data={volunteerStats?.anniversaryStats}
                    darkMode={darkMode}
                    comparisonType={selectedComparison}
                  />
                </div>
              </Col>
            </Row>
          </AccordianWrapper>
        )}
        {!hiddenSections.has('work-role-distribution') && (
          <AccordianWrapper
            title="Volunteer Work and Role Distribution"
            onHide={() => hideSection('work-role-distribution')}
          >
            <Row>
              <Col lg={{ size: 7 }}>
                <div
                  className={clsx(styles.componentContainer, styles.componentBorder)}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Work Distribution</p>
                  </div>
                  <WorkDistributionBarChart
                    isLoading={isLoading}
                    workDistributionStats={volunteerStats?.workDistributionStats}
                    comparisonType={selectedComparison}
                    darkMode={darkMode}
                  />
                </div>
              </Col>
              <Col lg={{ size: 5 }}>
                <div
                  className={clsx(styles.componentContainer, styles.componentBorder)}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Role Distribution</p>
                  </div>
                  <RoleDistributionPieChart
                    isLoading={isLoading}
                    roleDistributionStats={volunteerStats?.roleDistributionStats}
                    darkMode={darkMode}
                    comparisonType={selectedComparison}
                  />
                </div>
              </Col>
            </Row>
          </AccordianWrapper>
        )}
        {!hiddenSections.has('teams-blue-squares') && (
          <AccordianWrapper
            title="Teams and Blue Squares"
            section="teams-blue-squares"
            onHide={() => hideSection('teams-blue-squares')}
          >
            <Row>
              <Col lg={{ size: 6 }}>
                <div
                  className={clsx(styles.componentContainer, styles.componentBorder)}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Team Stats</p>
                  </div>
                  <TeamStats
                    isLoading={isLoading}
                    usersInTeamStats={volunteerStats?.usersInTeamStats}
                    endDate={currentToDate}
                    comparisonType={selectedComparison}
                    darkMode={darkMode}
                  />
                </div>
              </Col>
              <Col lg={{ size: 6 }}>
                <div
                  className={clsx(styles.componentContainer, styles.componentBorder)}
                  data-pdf-block
                >
                  <div
                    className={clsx(
                      styles.totalOrgChartTitle,
                      darkMode && styles.totalOrgChartTitleDark,
                    )}
                    data-pdf-title
                  >
                    <p>Blue Square Stats</p>
                  </div>
                  <BlueSquareStats
                    isLoading={isLoading}
                    blueSquareStats={volunteerStats?.blueSquareStats}
                    comparisonType={selectedComparison}
                    darkMode={darkMode}
                  />
                </div>
              </Col>
            </Row>
          </AccordianWrapper>
        )}
      </div>
      {/* ← closes ref wrapper */}
    </Container>
  );
}

const mapStateToProps = state => ({
  error: state.error,
  loading: state.loading,
  role: state.auth.user.role,
  auth: state.auth,
  darkMode: state.theme.darkMode,
});

const mapDispatchToProps = dispatch => ({
  getTotalOrgSummary: (startDate, endDate, comparisonStartDate, comparisonEndDate) =>
    dispatch(getTotalOrgSummary(startDate, endDate, comparisonStartDate, comparisonEndDate)),
  getTaskAndProjectStats: (startDate, endDate) =>
    dispatch(getTaskAndProjectStats(startDate, endDate)),
  hasPermission: permission => dispatch(hasPermission(permission)),
});

export default connect(mapStateToProps, mapDispatchToProps)(TotalOrgSummary);
