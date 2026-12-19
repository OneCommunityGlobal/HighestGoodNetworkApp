import React, { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import moment from 'moment';
import styles from './DemandOverTime.module.css';
import VillageDemandChart from './VillageDemandChart';
import PropertyDemandChart from './PropertyDemandChart';

function randomInt(min, max) {
  const range = max - min + 1;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    if (range <= 256) {
      const arr = new Uint8Array(1);
      const limit = 256 - (256 % range);
      let r;
      do {
        crypto.getRandomValues(arr);
        r = arr[0];
      } while (r >= limit);
      return min + (r % range);
    } else {
      const arr = new Uint32Array(1);
      const MAX = 0x100000000; // 2^32
      const limit = MAX - (MAX % range);
      let r;
      do {
        crypto.getRandomValues(arr);
        r = arr[0];
      } while (r >= limit);
      return min + (r % range);
    }
  }
  return 0;
}

const DemandOverTime = ({
  compareType = 'villages',
  metric = 'pageVisits',
  darkMode,
  chartLabel,
  dateRange,
}) => {
  const [data, setData] = useState([]);

  const dateRangeBoundsKey = useMemo(() => {
    if (!dateRange?.length || dateRange.length < 2) return '';
    return `${moment(dateRange[0]).valueOf()}-${moment(dateRange[1]).valueOf()}`;
  }, [dateRange]);

  useEffect(() => {
    const METRIC_RANGES = {
      pageVisits: [500, 5000],
      numberOfBids: [5, 80],
      averageRating: [3, 5],
      averageBid: [100, 800],
      finalPrice: [500, 3000],
      occupancyRate: [40, 95],
      averageDuration: [2, 21],
    };

    const getItems = () => {
      return compareType === 'villages'
        ? ['Tree House Village', 'Cob Village', 'Earthbag Village']
        : [
            'Tree House Village - Unit 402',
            'Cob Village - Unit 206',
            'Earthbag Village - Unit 105',
            'Straw Bale Village - Unit 504',
          ];
    };

    const generateMonths = () => {
      const months = [];
      let current = moment(dateRange[0]).startOf('month');
      const end = moment(dateRange[1]).endOf('month');
      while (current <= end) {
        months.push(current.format('MMM YYYY'));
        current = current.add(1, 'month');
      }
      return months;
    };

    const [min, max] = METRIC_RANGES[metric] || [20, 119];
    const createDataPoint = month => ({
      month,
      value: randomInt(min, max),
    });

    const generateDummyData = () => {
      const items = getItems();
      const months = generateMonths();

      return items.map(item => ({
        name: item,
        data: months.map(createDataPoint),
      }));
    };

    setTimeout(() => setData(generateDummyData()), 300);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dateRange bounds are in dateRangeBoundsKey
  }, [compareType, metric, dateRangeBoundsKey]);

  return (
    <div className={`${styles.container} ${darkMode ? styles.darkContainer : ''}`}>
      <div className={styles.chartContainer}>
        {compareType === 'villages' ? (
          <VillageDemandChart
            data={data}
            metric={metric}
            dateRange={dateRange}
            darkMode={darkMode}
            chartLabel={chartLabel}
          />
        ) : (
          <PropertyDemandChart
            data={data}
            metric={metric}
            dateRange={dateRange}
            darkMode={darkMode}
            chartLabel={chartLabel}
          />
        )}
      </div>
    </div>
  );
};

DemandOverTime.propTypes = {
  compareType: PropTypes.string,
  metric: PropTypes.string,
  darkMode: PropTypes.bool,
  chartLabel: PropTypes.string,
  dateRange: PropTypes.arrayOf(PropTypes.object).isRequired,
};

export default DemandOverTime;
