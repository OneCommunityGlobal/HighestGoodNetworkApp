import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import moment from 'moment';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { MultiSelect } from 'react-multi-select-component';
import Plot from 'react-plotly.js';
import styles from './ConversionFunnel.module.css';
import { ENDPOINTS } from '../../../../utils/URL';

/**
 * ConversionFunnelFilters Component
 * Provides filtering controls for the conversion funnel
 */
const ConversionFunnelFilters = ({
  dateRange,
  category,
  selectedVillages,
  selectedProperties,
  villageOptions,
  propertyOptions,
  onDateRangeChange,
  onCategoryChange,
  onVillagesChange,
  onPropertiesChange,
  darkMode,
}) => {
  const handleStartDateChange = date => {
    onDateRangeChange([date, dateRange[1]]);
  };

  const handleEndDateChange = date => {
    onDateRangeChange([dateRange[0], date]);
  };

  return (
    <div className={`${styles.filtersContainer} ${darkMode ? styles.darkFiltersContainer : ''}`}>
      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>Date Range:</span>
        <div className={styles.dateRangePicker}>
          <div className={styles.datePickerWrapper}>
            <span className={styles.dateLabel}>From:</span>
            <DatePicker
              selected={dateRange[0]}
              onChange={handleStartDateChange}
              popperPlacement="bottom-start"
              popperProps={{ strategy: 'fixed' }}
              withPortal
              selectsStart
              startDate={dateRange[0]}
              endDate={dateRange[1]}
              maxDate={dateRange[1]}
              dateFormat="MMM d, yyyy"
              className={`${styles.datePicker} ${darkMode ? styles.darkDatePicker : ''}`}
            />
          </div>
          <div className={styles.datePickerWrapper}>
            <span className={styles.dateLabel}>To:</span>
            <DatePicker
              selected={dateRange[1]}
              onChange={handleEndDateChange}
              selectsEnd
              startDate={dateRange[0]}
              endDate={dateRange[1]}
              minDate={dateRange[0]}
              maxDate={new Date()}
              dateFormat="MMM d, yyyy"
              className={`${styles.datePicker} ${darkMode ? styles.darkDatePicker : ''}`}
            />
          </div>
        </div>
      </div>

      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>Category:</span>
        <div className={styles.categoryButtons}>
          <button
            type="button"
            className={`${styles.categoryButton} ${
              category === 'village' ? styles.categoryButtonActive : ''
            } ${darkMode ? styles.darkCategoryButton : ''}`}
            onClick={() => onCategoryChange('village')}
          >
            By Village
          </button>
          <button
            type="button"
            className={`${styles.categoryButton} ${
              category === 'property' ? styles.categoryButtonActive : ''
            } ${darkMode ? styles.darkCategoryButton : ''}`}
            onClick={() => onCategoryChange('property')}
          >
            By Property
          </button>
        </div>
      </div>

      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>
          {category === 'village' ? 'Select Villages:' : 'Select Properties:'}
        </span>
        <div className={styles.multiSelectWrapper}>
          {category === 'village' ? (
            <MultiSelect
              options={villageOptions}
              value={selectedVillages}
              onChange={onVillagesChange}
              labelledBy="Select Villages"
              className={darkMode ? styles.darkMultiSelect : ''}
              hasSelectAll={true}
              disableSearch={false}
              overrideStrings={{
                selectSomeItems: 'Select villages...',
                allItemsAreSelected: 'All villages selected',
                selectAll: 'Select All',
                search: 'Search villages',
              }}
            />
          ) : (
            <MultiSelect
              options={propertyOptions}
              value={selectedProperties}
              onChange={onPropertiesChange}
              labelledBy="Select Properties"
              className={darkMode ? styles.darkMultiSelect : ''}
              hasSelectAll={true}
              disableSearch={false}
              overrideStrings={{
                selectSomeItems: 'Select properties...',
                allItemsAreSelected: 'All properties selected',
                selectAll: 'Select All',
                search: 'Search properties',
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * ConversionFunnelChart Component
 * Renders a Sankey diagram using Plotly to visualize the conversion funnel
 */

const ConversionFunnelChart = ({ data, darkMode }) => {
  if (!data) return null;

  const { labels, nodeValues, nodeColors } = data;
  const textColor = darkMode ? '#ffffff' : '#333333';

  // Stage totals come directly from the backend.
  // Link widths are illustrative, not verified user transitions.
  const plotData = [
    {
      type: 'sankey',
      orientation: 'h',
      arrangement: 'fixed',
      node: {
        pad: 25,
        thickness: 20,
        label: ['', '', '', ''],
        color: nodeColors,
        x: [0.02, 0.34, 0.66, 0.98],
        y: [0.5, 0.5, 0.5, 0.5],
        hoverinfo: 'skip',
      },
      link: {
        source: data.source,
        target: data.target,
        value: data.value,
        color: data.linkColors,
        hoverinfo: 'skip',
      },
    },
  ];

  const layout = {
    font: {
      size: 12,
      color: textColor,
      family: 'Arial, sans-serif',
    },
    plot_bgcolor: darkMode ? '#1c2541' : '#ffffff',
    paper_bgcolor: darkMode ? '#1c2541' : '#ffffff',
    margin: {
      l: 35,
      r: 35,
      t: 100,
      b: 50,
    },
    height: 420,
    annotations: labels.map((label, index) => ({
      x: [0.02, 0.34, 0.66, 0.98][index],
      y: 1.12,
      xref: 'paper',
      yref: 'paper',
      text: `<b>${label}</b><br>${
        nodeValues[index] == null ? 'N/A' : nodeValues[index].toLocaleString()
      }`,
      showarrow: false,
      xanchor: 'center',
      align: 'center',
      font: {
        size: 12,
        color: nodeColors[index],
      },
    })),
  };

  const config = {
    displayModeBar: false,
    displaylogo: false,
    responsive: true,
  };

  return (
    <div className={`${styles.chartCard} ${darkMode ? styles.darkChartCard : ''}`}>
      <Plot
        data={plotData}
        layout={layout}
        config={config}
        style={{ width: '100%', height: '100%' }}
        useResizeHandler
      />
    </div>
  );
};

/**
 * ConversionFunnel Component
 * Main component displaying conversion funnel with filters
 */
const ConversionFunnel = ({ darkMode }) => {
  const [dateRange, setDateRange] = useState([
    moment()
      .subtract(6, 'months')
      .toDate(),
    moment().toDate(),
  ]);
  const [category, setCategory] = useState('village'); // 'village' or 'property'
  const [selectedVillages, setSelectedVillages] = useState([]);
  const [selectedProperties, setSelectedProperties] = useState([]);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [funnelMetrics, setFunnelMetrics] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchFunnelMetrics = async () => {
      try {
        setLoading(true);
        setError(null);

        const token = localStorage.getItem('token');

        const params = new URLSearchParams();

        if (dateRange[0]) {
          params.set(
            'startDate',
            moment(dateRange[0])
              .startOf('day')
              .toISOString(),
          );
        }

        if (dateRange[1]) {
          params.set(
            'endDate',
            moment(dateRange[1])
              .endOf('day')
              .toISOString(),
          );
        }

        if (category === 'village' && selectedVillages.length) {
          params.set('villageIds', selectedVillages.map(v => v.value).join(','));
        }

        if (category === 'property' && selectedProperties.length) {
          params.set('propertyIds', selectedProperties.map(p => p.value).join(','));
        }

        const response = await fetch(`${ENDPOINTS.LB_CONVERSION_FUNNEL}?${params.toString()}`, {
          method: 'GET',
          headers: {
            ...(token && { Authorization: token }),
          },
        });

        if (!response.ok) {
          throw new Error('Unable to load conversion funnel data. Please try again.');
        }

        const result = await response.json();

        if (result.error) {
          throw new Error(result.error);
        }

        setFunnelMetrics(result.data ?? null);
      } catch (err) {
        setError(err.message);
        setFunnelMetrics(null);
        setData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchFunnelMetrics();
  }, [dateRange, category, selectedVillages, selectedProperties]);

  // Village and property options fetched from the backend
  const [villageOptions, setVillageOptions] = useState([]);

  useEffect(() => {
    const fetchVillages = async () => {
      try {
        const token = localStorage.getItem('token');

        const response = await fetch(ENDPOINTS.LB_VILLAGES, {
          headers: {
            ...(token && { Authorization: token }),
          },
        });

        if (!response.ok) {
          throw new Error('Failed to fetch villages');
        }

        const villages = await response.json();

        setVillageOptions(
          villages.map(village => ({
            label: village.name,
            value: village._id,
          })),
        );
      } catch (error) {
        console.error('Error fetching villages:', error);
      }
    };

    fetchVillages();
  }, []);

  const [propertyOptions, setPropertyOptions] = useState([]);

  useEffect(() => {
    const fetchProperties = async () => {
      try {
        const token = localStorage.getItem('token');

        const response = await fetch(ENDPOINTS.LB_LISTINGS, {
          headers: {
            ...(token && { Authorization: token }),
            page: '1',
            size: '100',
          },
        });

        if (!response.ok) {
          throw new Error('Failed to fetch properties');
        }

        const result = await response.json();

        setPropertyOptions(
          result.data.items.map(listing => ({
            label: listing.title,
            value: listing._id,
          })),
        );
      } catch (error) {
        console.error('Error fetching properties:', error);
      }
    };

    fetchProperties();
  }, []);

  // Build an illustrative Sankey diagram using backend conversion metrics.
  useEffect(() => {
    if (!funnelMetrics) {
      setData(null);
      return;
    }

    const attracted = funnelMetrics.usersAttracted;
    const interested = funnelMetrics.showedInterest ?? 0;
    const bidders = funnelMetrics.placedBids ?? 0;
    const guests = funnelMetrics.payingGuests ?? 0;

    setData({
      labels: ['Users Attracted', 'Showed Interest', 'Placed Bids', 'Paying Guests'],
      source: [0, 1, 2],
      target: [1, 2, 3],
      value: [
        attracted == null ? 0 : Math.min(attracted, interested),
        Math.min(interested, bidders),
        Math.min(bidders, guests),
      ],
      nodeValues: [attracted, interested, bidders, guests],
      nodeColors: ['#5DBEAF', '#6B5B95', '#F39C12', '#E74C3C'],
      linkColors: ['#5DBEAF80', '#6B5B9580', '#F39C1280'],
    });
  }, [funnelMetrics]);

  const handleDateRangeChange = range => {
    setDateRange(range);
  };

  const handleCategoryChange = newCategory => {
    setCategory(newCategory);
    // Reset selections when category changes
    if (newCategory === 'village') {
      setSelectedProperties([]);
    } else {
      setSelectedVillages([]);
    }
  };

  const handleVillagesChange = villages => {
    setSelectedVillages(villages);
  };

  const handlePropertiesChange = properties => {
    setSelectedProperties(properties);
  };

  return (
    <div className={`${styles.container} ${darkMode ? styles.darkContainer : ''}`}>
      <ConversionFunnelFilters
        dateRange={dateRange}
        category={category}
        selectedVillages={selectedVillages}
        selectedProperties={selectedProperties}
        villageOptions={villageOptions}
        propertyOptions={propertyOptions}
        onDateRangeChange={handleDateRangeChange}
        onCategoryChange={handleCategoryChange}
        onVillagesChange={handleVillagesChange}
        onPropertiesChange={handlePropertiesChange}
        darkMode={darkMode}
      />

      <div className={styles.chartContainer}>
        {loading ? (
          <div className={styles.loading}>Loading conversion funnel data...</div>
        ) : error ? (
          <div className={styles.noData}>{error}</div>
        ) : funnelMetrics ? (
          <>
            {data && <ConversionFunnelChart data={data} darkMode={darkMode} />}

            <p style={{ textAlign: 'center' }}>
              This Sankey diagram illustrates conversion metrics using backend stage totals.
              Individual user transitions and drop-offs are not verified.
            </p>
          </>
        ) : (
          <div className={styles.noData}>No data available</div>
        )}
      </div>
    </div>
  );
};

ConversionFunnel.propTypes = {
  darkMode: PropTypes.bool,
};

ConversionFunnel.defaultProps = {
  darkMode: false,
};

export default ConversionFunnel;
