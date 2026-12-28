/* eslint-disable no-alert */
import { Link } from 'react-router-dom';
import TinyBarChart from '../TinyBarChart';
import Loading from '../../common/Loading';

// Completed = member assignments resolved with the Dashboard green check in the period.
export default function TaskCompletedBarChart({ isLoading, data, darkMode, startDate, endDate }) {
  const historyParams = new URLSearchParams();
  if (startDate) historyParams.set('startDate', startDate);
  if (endDate) historyParams.set('endDate', endDate);
  const historyQuery = historyParams.toString();
  const historySearch = historyQuery ? '?' + historyQuery : '';
  const historyLink = `/taskshistory${historySearch}`;

  const active = data?.active || {};
  const complete = data?.complete || {};
  const raw = data?.raw || {};

  const stats = [
    {
      name: 'Assigned',
      amount: active.current || 0,
      change: active.percentage || 0,
    },
    {
      name: 'Completed',
      amount: complete.current || 0,
      change: complete.percentage || 0,
    },
  ];
  const total = stats.reduce((sum, item) => sum + item.amount, 0);
  const chartData = stats.map(item => {
    let fontcolor = 'red';
    if (item.change >= 0) {
      fontcolor = darkMode ? 'lightgreen' : 'green';
    }
    return {
      name: item.name,
      amount: item.amount,
      percentage: total > 0 ? `${((item.amount / total) * 100).toFixed(2)}%` : '0%',
      change: `${item.change >= 0 ? '+' : ''}${item.change}%`,
      fontcolor,
      color: ['#8e44ad', '#3498db'],
    };
  });

  const maxY =
    Math.ceil(Math.max(...stats.map(s => s.amount))) +
    Math.floor(Math.max(...stats.map(s => s.amount)) / 10);
  const tickInterval = Math.floor(maxY / 10) || 1;

  const renderCustomizedLabel = props => {
    const { x, y, width, value, index } = props;
    const { percentage, change, fontcolor } = chartData[index];
    return (
      <g>
        <text
          x={x + width / 2}
          y={y - 40}
          fill={darkMode ? 'white' : 'black'}
          fontWeight="bold"
          textAnchor="middle"
        >
          {value}
        </text>
        <text
          x={x + width / 2}
          y={y - 25}
          fill={darkMode ? 'white' : 'black'}
          fontSize="0.8em"
          textAnchor="middle"
        >
          ({percentage})
        </text>
        <text x={x + width / 2} y={y - 10} fill={fontcolor} fontSize="0.8em" textAnchor="middle">
          {change}
        </text>
      </g>
    );
  };

  // --- Export CSV helper ---
  const exportCSV = () => {
    if (!raw?.current?.length && !raw?.comparison?.length) {
      // eslint-disable no-alert
      alert('No raw data available to export.');
      return;
    }

    let csv = 'Range,Status,Count\n';

    if (raw.current) {
      raw.current.forEach(item => {
        csv += `Current,${item._id},${item.count}\n`;
      });
    }

    if (raw.comparison) {
      raw.comparison.forEach(item => {
        csv += `Comparison,${item._id},${item.count}\n`;
      });
    }

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'task-stats.csv';
    // eslint-disable-next-line testing-library/no-node-access
    a.click();

    URL.revokeObjectURL(url);
  };

  return (
    <div
      style={{
        height: '380px',
        minHeight: '300px',
        maxHeight: '548px',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Tasks History link + Export button */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '8px',
          marginBottom: '8px',
        }}
      >
        <Link
          to={historyLink}
          style={{ color: darkMode ? '#66bfff' : '#0d6efd', textDecoration: 'underline' }}
        >
          View Tasks History
        </Link>
        <button
          onClick={exportCSV}
          style={{
            padding: '6px 12px',
            borderRadius: '6px',
            border: '1px solid',
            borderColor: darkMode ? '#555' : '#ccc',
            background: darkMode ? '#333' : '#f9f9f9',
            color: darkMode ? 'white' : 'black',
            cursor: 'pointer',
          }}
        >
          Export CSV
        </button>
      </div>

      <div style={{ flex: 1, minHeight: 0 }}>
        {isLoading ? (
          <div className="d-flex justify-content-center align-items-center">
            <div className="w-100vh" />
            <Loading />
          </div>
        ) : (
          <TinyBarChart
            chartData={chartData}
            maxY={maxY + 1}
            tickInterval={tickInterval}
            renderCustomizedLabel={renderCustomizedLabel}
            darkMode={darkMode}
            yAxisLabel="Total Tasks"
          />
        )}
      </div>
    </div>
  );
}
