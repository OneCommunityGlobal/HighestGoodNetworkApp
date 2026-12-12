import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Legend,
  Tooltip,
  Title as ChartTitle,
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { Container, Row, Col, Card, CardBody, FormGroup, Label, Button, Spinner } from 'reactstrap';
import Select from 'react-select';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import styles from './WinningVsAverageBidChart.module.css';

ChartJS.register(
  BarElement,
  CategoryScale,
  LinearScale,
  Legend,
  Tooltip,
  ChartTitle,
  ChartDataLabels,
);

const LIMIT_OPTIONS = [
  { value: 5, label: '5' },
  { value: 10, label: '10' },
  { value: 20, label: '20' },
  { value: 50, label: '50' },
];

const CATEGORY_OPTIONS = [
  { value: 'property', label: 'By Property' },
  { value: 'village', label: 'By Village' },
];

const getDatePickerSlotProps = isDark => ({
  textField: {
    size: 'small',
    fullWidth: true,
    sx: isDark
      ? {
          '& .MuiOutlinedInput-root': {
            backgroundColor: '#2c2c2c',
            color: '#ffffff',
            '& fieldset': { borderColor: '#555555' },
            '&:hover fieldset': { borderColor: '#777777' },
            '&.Mui-focused fieldset': { borderColor: '#9370db' },
          },
          '& .MuiInputAdornment-root .MuiButtonBase-root': { color: '#ffffff' },
        }
      : {},
  },
  popper: {
    sx: isDark
      ? {
          '& .MuiPaper-root': { backgroundColor: '#2c2c2c', color: '#ffffff' },
          '& .MuiPickersDay-root': {
            color: '#ffffff',
            '&:hover': { backgroundColor: '#444444' },
            '&.Mui-selected': { backgroundColor: '#9370db' },
          },
          '& .MuiPickersCalendarHeader-label': { color: '#ffffff' },
          '& .MuiIconButton-root': { color: '#ffffff' },
          '& .MuiDayCalendar-weekDayLabel': { color: '#aaaaaa' },
        }
      : {},
  },
});

const WinningVsAverageBidChart = ({ darkMode = false }) => {
  // Filter states
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [category, setCategory] = useState('property');
  const [selectedVillages, setSelectedVillages] = useState([]);
  const [selectedListings, setSelectedListings] = useState([]);
  const [limit, setLimit] = useState(10);

  // Data states
  const [chartData, setChartData] = useState(null);
  const [villages, setVillages] = useState([]);
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchVillageOptions = async () => {
    try {
      const token = localStorage.getItem('token');

      const response = await fetch('http://localhost:4500/api/villages', {
        headers: {
          Authorization: token,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch villages: ${response.status}`);
      }

      const data = await response.json();

      const options = data.map(village => ({
        value: village.name,
        label: village.name,
      }));

      setVillages(options);
    } catch (err) {
      console.error('Failed to load village options:', err);
    }
  };

  const fetchPropertyOptions = async () => {
    try {
      const token = localStorage.getItem('token');

      const response = await fetch('http://localhost:4500/api/lb/listings', {
        headers: {
          Authorization: token,
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch properties: ${response.status}`);
      }

      const result = await response.json();

      const options = result.data.items.map(listing => ({
        value: listing._id,
        label: listing.title,
      }));

      setListings(options);
    } catch (err) {
      console.error('Failed to load property options:', err);
    }
  };

  // Fetch bid comparison data from the backend API
  const fetchChartData = async () => {
    setLoading(true);
    setError(null);
    setChartData(null);

    try {
      const token = localStorage.getItem('token');

      const params = new URLSearchParams({
        category,
        limit: String(limit),
      });

      const selectedIds = category === 'property' ? selectedListings : selectedVillages;

      if (selectedIds.length > 0) {
        params.append('selectedIds', selectedIds.map(item => item.value).join(','));
      }

      if (startDate) {
        params.append('startDate', startDate.startOf('day').toISOString());
      }

      if (endDate) {
        params.append('endDate', endDate.endOf('day').toISOString());
      }

      const response = await fetch(
        `http://localhost:4500/api/lb/analytics/bid-comparison?${params}`,
        {
          headers: {
            Authorization: token,
          },
        },
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch bid data: ${response.status}`);
      }

      const result = await response.json();

      if (result.data && result.data.length > 0) {
        prepareChartData(result.data);
      } else {
        setError('No bidding data available for the selected filters.');
      }
    } catch (err) {
      setError(`Failed to load chart data: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Prepare chart data for Chart.js
  const prepareChartData = data => {
    const labels = data.map(item => item.identifier);

    const highestBids = data.map(item => item.highestBid);
    const averageBids = data.map(item => item.averageBid);

    const labelColor = '#ffffff';
    const highestBidBarColor = '#555555';

    setChartData({
      labels,
      datasets: [
        {
          label: 'Average Bid',
          data: averageBids,
          backgroundColor: '#9370db',
          borderColor: '#9370db',
          borderWidth: 0,
          datalabels: {
            color: labelColor,
            font: { weight: 'bold', size: 12 },
            anchor: 'center',
            align: 'center',
          },
        },
        {
          label: 'Highest Bid',
          data: highestBids,
          backgroundColor: highestBidBarColor,
          borderColor: highestBidBarColor,
          borderWidth: 0,
          datalabels: {
            color: labelColor,
            font: { weight: 'bold', size: 12 },
            anchor: 'center',
            align: 'center',
          },
        },
      ],
    });
  };

  // Chart options
  const textColor = darkMode ? '#ffffff' : '#000000';
  const gridColor = darkMode ? 'rgba(255, 255, 255, 0.15)' : 'rgba(200, 200, 200, 0.3)';

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      datalabels: {
        display: true,
        formatter: value => {
          return Math.round(value);
        },
      },
      legend: {
        position: 'top',
        labels: {
          color: textColor,
          font: {
            size: 13,
            weight: '500',
          },
          padding: 15,
          boxWidth: 15,
        },
      },
      title: {
        display: true,
        text: 'Highest Bid vs Average Bid',
        color: textColor,
        font: {
          size: 20,
          weight: 'bold',
        },
        padding: 20,
      },
      tooltip: {
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: '#ffffff',
        bodyColor: '#ffffff',
        borderColor: '#999999',
        borderWidth: 1,
        padding: 10,
        displayColors: true,
        callbacks: {
          label: function(context) {
            return `${context.dataset.label}: $${Math.round(context.parsed.y)}`;
          },
        },
      },
    },
    scales: {
      x: {
        stacked: false,
        title: {
          display: true,
          text: category === 'village' ? 'Village Name' : 'Property Name',
          color: textColor,
          font: {
            size: 12,
            weight: 'bold',
          },
          padding: 10,
        },
        ticks: {
          color: textColor,
          font: {
            size: 11,
          },
        },
        grid: {
          display: true,
          color: gridColor,
          drawBorder: true,
        },
      },
      y: {
        stacked: false,
        beginAtZero: true,
        title: {
          display: true,
          text: 'Bid Amount in USD',
          color: textColor,
          font: {
            size: 12,
            weight: 'bold',
          },
          padding: 10,
        },
        ticks: {
          color: textColor,
          font: {
            size: 11,
          },
          callback: function(value) {
            return '$' + value;
          },
        },
        grid: {
          display: true,
          color: gridColor,
          drawBorder: true,
        },
      },
    },
  };

  // Fetch data on initial load
  useEffect(() => {
    fetchChartData();
  }, [category, limit]);

  // Load village dropdown options on initial render
  useEffect(() => {
    fetchVillageOptions();
    fetchPropertyOptions();
  }, []);

  const handleApplyFilters = () => {
    fetchChartData();
  };

  const handleCategoryChange = selectedOption => {
    setCategory(selectedOption.value);
    // Reset selections when category changes
    setSelectedVillages([]);
    setSelectedListings([]);
  };

  const customSelectStyles = {
    control: provided => ({
      ...provided,
      backgroundColor: darkMode ? '#2c2c2c' : '#ffffff',
      borderColor: darkMode ? '#555555' : '#cccccc',
      color: darkMode ? '#ffffff' : '#000000',
    }),
    menu: provided => ({
      ...provided,
      backgroundColor: darkMode ? '#2c2c2c' : '#ffffff',
    }),
    option: (provided, state) => {
      let bgColor;
      if (state.isFocused) {
        bgColor = darkMode ? '#444444' : '#f0f0f0';
      } else {
        bgColor = darkMode ? '#2c2c2c' : '#ffffff';
      }
      return { ...provided, backgroundColor: bgColor, color: darkMode ? '#ffffff' : '#000000' };
    },
    singleValue: provided => ({
      ...provided,
      color: darkMode ? '#ffffff' : '#000000',
    }),
    multiValue: provided => ({
      ...provided,
      backgroundColor: darkMode ? '#444444' : '#e0e0e0',
    }),
    multiValueLabel: provided => ({
      ...provided,
      color: darkMode ? '#ffffff' : '#000000',
    }),
    input: provided => ({
      ...provided,
      color: darkMode ? '#ffffff' : '#000000',
    }),
  };

  return (
    <Container fluid className={`${styles.container} ${darkMode ? styles.darkContainer : ''}`}>
      <Card className={`${styles.card} ${darkMode ? styles.darkCard : ''}`}>
        <CardBody>
          {/* Filters Section */}
          <div className={styles.filtersSection}>
            <Row className="mb-2">
              {/* Date Range Filters */}
              <Col md={3}>
                <FormGroup className="mb-2">
                  <Label
                    className={darkMode ? styles.darkText : ''}
                    style={{ fontSize: '14px', marginBottom: '4px' }}
                  >
                    From Date
                  </Label>
                  <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DatePicker
                      value={startDate}
                      onChange={setStartDate}
                      slotProps={getDatePickerSlotProps(darkMode)}
                    />
                  </LocalizationProvider>
                </FormGroup>
              </Col>

              <Col md={3}>
                <FormGroup className="mb-2">
                  <Label
                    className={darkMode ? styles.darkText : ''}
                    style={{ fontSize: '14px', marginBottom: '4px' }}
                  >
                    To Date
                  </Label>
                  <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DatePicker
                      value={endDate}
                      onChange={setEndDate}
                      slotProps={getDatePickerSlotProps(darkMode)}
                    />
                  </LocalizationProvider>
                </FormGroup>
              </Col>

              {/* Category Filter */}
              <Col md={3}>
                <FormGroup className="mb-2">
                  <Label
                    className={darkMode ? styles.darkText : ''}
                    style={{ fontSize: '14px', marginBottom: '4px' }}
                  >
                    Category
                  </Label>
                  <Select
                    value={CATEGORY_OPTIONS.find(opt => opt.value === category)}
                    onChange={handleCategoryChange}
                    options={CATEGORY_OPTIONS}
                    styles={customSelectStyles}
                    placeholder="Select category..."
                  />
                </FormGroup>
              </Col>

              {/* Limit Filter */}
              <Col md={3}>
                <FormGroup className="mb-2">
                  <Label
                    className={darkMode ? styles.darkText : ''}
                    style={{ fontSize: '14px', marginBottom: '4px' }}
                  >
                    Number of Results
                  </Label>
                  <Select
                    value={LIMIT_OPTIONS.find(opt => opt.value === limit)}
                    onChange={selectedOption => setLimit(selectedOption.value)}
                    options={LIMIT_OPTIONS}
                    styles={customSelectStyles}
                    placeholder="Select limit..."
                  />
                </FormGroup>
              </Col>
            </Row>

            <Row className="mb-2">
              {/* Village Multi-Select */}
              {category === 'village' && (
                <Col md={10}>
                  <FormGroup className="mb-0">
                    <Label
                      className={darkMode ? styles.darkText : ''}
                      style={{ fontSize: '14px', marginBottom: '4px' }}
                    >
                      Select Villages
                    </Label>
                    <Select
                      isMulti
                      value={selectedVillages}
                      onChange={setSelectedVillages}
                      options={villages}
                      styles={customSelectStyles}
                      placeholder="Select villages..."
                    />
                  </FormGroup>
                </Col>
              )}

              {/* Listing Multi-Select */}
              {category === 'property' && (
                <Col md={10}>
                  <FormGroup className="mb-0">
                    <Label
                      className={darkMode ? styles.darkText : ''}
                      style={{ fontSize: '14px', marginBottom: '4px' }}
                    >
                      Select Properties
                    </Label>
                    <Select
                      isMulti
                      value={selectedListings}
                      onChange={setSelectedListings}
                      options={listings}
                      styles={customSelectStyles}
                      placeholder="Select properties..."
                    />
                  </FormGroup>
                </Col>
              )}

              <Col md={2} className="d-flex align-items-end">
                <Button
                  color="primary"
                  onClick={handleApplyFilters}
                  disabled={loading}
                  className={styles.applyBtn}
                  style={{ marginBottom: '0' }}
                >
                  {loading ? <Spinner size="sm" /> : 'Apply Filters'}
                </Button>
              </Col>
            </Row>
          </div>

          {/* Chart Section */}
          <div className={styles.chartSection}>
            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            {loading && (
              <div className={styles.loadingContainer}>
                <Spinner color="primary" />
                <p className={darkMode ? styles.darkText : ''}>Loading chart data...</p>
              </div>
            )}

            {!loading && chartData && (
              <div className={styles.chartContainer}>
                <Bar
                  data={{
                    ...chartData,
                    datasets: chartData.datasets.map(dataset =>
                      dataset.label === 'Highest Bid'
                        ? {
                            ...dataset,
                            backgroundColor: darkMode ? '#888888' : '#555555',
                            borderColor: darkMode ? '#888888' : '#555555',
                          }
                        : dataset,
                    ),
                  }}
                  options={chartOptions}
                  height={400}
                  plugins={[ChartDataLabels]}
                />
              </div>
            )}

            {!loading && !chartData && !error && (
              <div className={styles.emptyState}>
                <p className={darkMode ? styles.darkText : ''}>
                  No data available. Please adjust your filters and try again.
                </p>
              </div>
            )}
          </div>
        </CardBody>
      </Card>
    </Container>
  );
};

WinningVsAverageBidChart.propTypes = {
  darkMode: PropTypes.bool,
};

export default WinningVsAverageBidChart;
