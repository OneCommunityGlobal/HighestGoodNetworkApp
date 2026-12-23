import { Pie } from 'react-chartjs-2';
import PropTypes from 'prop-types';
import sharedStyles from './ReviewsInsight.module.css';
import { useSelector } from 'react-redux';
import { Chart } from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';

Chart.register(ChartDataLabels);

function PRQualityGraph({
  selectedTeams,
  qualityData,
  isDataViewActive,
  orderedTeamIds,
  teamData,
}) {
  const darkMode = useSelector(state => state.theme.darkMode);

  if (!selectedTeams || selectedTeams.length === 0) {
    return (
      <div className={sharedStyles.riQualityGraph}>
        <h2
          className={`${sharedStyles.heading} ${darkMode ? sharedStyles.darkModeForeground : ''}`}
        >
          PR Quality Distribution
        </h2>
        <div className={sharedStyles.noData}>
          Please select at least one team to view Quality Graph.
        </div>
      </div>
    );
  }

  if (!qualityData || Object.keys(qualityData).length === 0) {
    return (
      <div className={sharedStyles.riQualityGraph}>
        <h2
          className={`${sharedStyles.heading} ${darkMode ? sharedStyles.darkModeForeground : ''}`}
        >
          PR Quality Distribution
        </h2>
        <div className={sharedStyles.noData}>No data available for Quality Graph.</div>
      </div>
    );
  }

  const isAllTeams = selectedTeams.some(team => team.value === 'All');
  const teamsToDisplay = isAllTeams ? orderedTeamIds : selectedTeams.map(team => team.value);

  const generateChartData = team => {
    const teamQualityData = qualityData[team] || {};

    const counts = [
      teamQualityData.NotApproved || 0,
      teamQualityData.LowQuality || 0,
      teamQualityData.Sufficient || 0,
      teamQualityData.Exceptional || 0,
    ];

    const total = counts.reduce((sum, v) => sum + v, 0);
    const values = isDataViewActive ? counts.map(v => (total ? (v / total) * 100 : 0)) : counts;

    return {
      labels: ['Not Approved', 'Low Quality', 'Sufficient', 'Exceptional'],
      datasets: [
        {
          label: `PR Quality Distribution for ${team}`,
          data: values,
          backgroundColor: ['#DC3545', '#FFC107', '#28A745', '#5940CB'],
          hoverOffset: 4,
        },
      ],
    };
  };

  const options = {
    responsive: true,
    interaction: {
      mode: 'dataset',
    },
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          font: { size: 12 },
          color: darkMode ? '#fff' : '#333',
        },
      },
      // tooltip: {
      //   enabled: true,
      // },
      tooltip: {
        displayColors: false,
        enabled: true,
        callbacks: {
          title: () => '',
          label: ctx => `${ctx.label}: ${isDataViewActive ? `${ctx.raw.toFixed(1)}%` : ctx.raw}`,
        },
      },
      datalabels: {
        color: darkMode ? '#fff' : '#000',
        font: { weight: 'bold', size: 11 },
        formatter: value => {
          if (!value) return '';
          return isDataViewActive ? `${value}%` : value;
        },
      },
    },
  };

  return (
    <div className={sharedStyles.riQualityGraph}>
      <h2 className={`${sharedStyles.heading} ${darkMode ? sharedStyles.darkModeForeground : ''}`}>
        PR Quality Distribution
      </h2>

      <div className={`${sharedStyles.riCharts}`}>
        {teamsToDisplay.map(team => {
          const chartData = generateChartData(team);
          const hasData = chartData.datasets[0].data.some(value => value > 0);
          return (
            <div
              key={team}
              className={`${sharedStyles.riChart} ${darkMode ? sharedStyles.riChartDarkMode : ''}`}
            >
              <h3
                className={`${sharedStyles.heading} ${
                  darkMode ? sharedStyles.darkModeForeground : ''
                }`}
              >
                {team}
                <span
                  className={`${sharedStyles.riTeamMemberCount} ${
                    darkMode ? sharedStyles.darkModeForeground : ''
                  }`}
                >
                  {' '}
                  ({teamData[team]?.memberCount || 0} members)
                </span>
              </h3>
              {hasData ? (
                <Pie data={chartData} options={options} />
              ) : (
                <div className={sharedStyles.noTeamPieData}>
                  No PR quality data for the selected period.
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

PRQualityGraph.propTypes = {
  selectedTeams: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.string,
      label: PropTypes.string,
    }),
  ),
  qualityData: PropTypes.objectOf(
    PropTypes.shape({
      NotApproved: PropTypes.number,
      LowQuality: PropTypes.number,
      Sufficient: PropTypes.number,
      Exceptional: PropTypes.number,
    }),
  ),
  isDataViewActive: PropTypes.bool,
  orderedTeamIds: PropTypes.arrayOf(PropTypes.string),
  teamData: PropTypes.objectOf(
    PropTypes.shape({
      memberCount: PropTypes.number,
    }),
  ),
};

PRQualityGraph.defaultProps = {
  selectedTeams: [],
  qualityData: {},
  isDataViewActive: false,
  orderedTeamIds: [],
  teamData: {},
};

export default PRQualityGraph;
