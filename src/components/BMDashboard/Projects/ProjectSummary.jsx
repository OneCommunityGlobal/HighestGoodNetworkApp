import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import ProjectKpiCard from './ProjectKpiCard';
import { adaptProjectKpiReport } from './projectKpiAdapter';
import styles from './ProjectSummary.module.css';

function ProjectSummary({ project, kpiReport, reportingPeriod, trendDays = 7, kpiStatus }) {
  const darkMode = useSelector(state => state.theme?.darkMode || false);
  const projectId = typeof project._id === 'string' ? project._id.trim() : '';
  const matchesReport =
    projectId &&
    typeof kpiReport?.projectId === 'string' &&
    kpiReport.projectId.toLowerCase() === projectId.toLowerCase();
  const adapted = matchesReport
    ? adaptProjectKpiReport(kpiReport, { reportingPeriod, trendDays })
    : null;
  const unavailable = kpiStatus === 'error' || kpiStatus === 'empty';
  const reason =
    kpiStatus === 'error' ? 'KPI data could not be loaded.' : 'KPI data is unavailable.';
  const cards = [
    {
      key: 'hours',
      title: 'Hours',
      unavailableReason: 'Reliable total project hours are not available.',
      detailsTo: projectId ? `/bmdashboard/timelog/${encodeURIComponent(projectId)}` : null,
      detailsContext: 'project timelog',
    },
    {
      key: 'materialsCost',
      title: 'Materials Cost',
      unavailableReason: 'Actual materials costs are not available.',
      detailsTo: '/bmdashboard/materials',
      detailsContext: 'materials, all projects',
    },
    {
      key: 'equipmentCost',
      title: 'Equipment Cost',
      unavailableReason: 'Actual equipment costs are not available.',
      detailsTo: '/bmdashboard/equipment',
      detailsContext: 'equipment, all projects',
    },
    {
      key: 'wastePercentage',
      title: 'Waste %',
      unavailableReason: 'A waste percentage formula has not been established.',
      detailsTo: '/bmdashboard/materials',
      detailsContext: 'materials, all projects',
    },
    {
      key: 'members',
      title: 'Members',
      value: Array.isArray(project.members) ? project.members.length : null,
      unavailableReason: 'Project member data is not available.',
      detailsTo: projectId ? `/bmdashboard/projects/${encodeURIComponent(projectId)}/teams` : null,
      detailsContext: 'project teams',
    },
    {
      key: 'rentals',
      title: 'Rentals',
      unavailableReason: 'Reliable rental and due-date information is not available.',
      detailsTo: '/bmdashboard/rentalchart',
      detailsContext: 'rental costs, all projects',
    },
    {
      key: 'mostBoughtMaterial',
      title: 'Most-Bought Material',
      unavailableReason: 'A reliable comparison across material units is not available.',
      detailsTo: '/bmdashboard/materials',
      detailsContext: 'materials, all projects',
    },
    {
      key: 'stockHealth',
      title: 'Stock Health',
      unavailableReason: 'Inventory reorder thresholds are not available.',
      detailsTo: '/bmdashboard/materials',
      detailsContext: 'materials, all projects',
    },
  ];

  return (
    <section
      className={darkMode ? styles.darkProjectSummaryContent : styles.projectSummaryContent}
      aria-label={`${project.name} Summary`}
      data-project-id={projectId}
    >
      <h2 className={styles.projectSummaryHeader}>{project.name} Summary</h2>
      <div className={styles.kpiGrid} role="group" aria-label="Project KPI cards">
        {cards.map(({ key, ...card }) => (
          <ProjectKpiCard
            key={key}
            metricKey={key}
            {...card}
            {...adapted?.[key]}
            {...(unavailable
              ? {
                  value: null,
                  availability: 'UNAVAILABLE',
                  unavailableReason: reason,
                  dataExplanation: reason,
                }
              : {})}
            loading={kpiStatus === 'loading'}
            darkMode={darkMode}
          />
        ))}
      </div>
    </section>
  );
}

ProjectSummary.propTypes = {
  project: PropTypes.shape({
    name: PropTypes.string.isRequired,
    _id: PropTypes.string,
    members: PropTypes.array,
  }).isRequired,
  kpiReport: PropTypes.shape({
    projectId: PropTypes.string,
    metrics: PropTypes.object,
  }),
  reportingPeriod: PropTypes.shape({
    startDate: PropTypes.string,
    endDate: PropTypes.string,
    timezone: PropTypes.string,
  }),
  trendDays: PropTypes.oneOf([7, 30, 90]),
  kpiStatus: PropTypes.oneOf(['loading', 'success', 'empty', 'error']),
};

export default ProjectSummary;
