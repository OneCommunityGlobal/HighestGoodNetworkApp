import { useState } from 'react';
import PropTypes from 'prop-types';
import { useSelector } from 'react-redux';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import styles from './FoodCategoriesPieChart.module.css';

const colors = {
  Vegetables: '#6b8e23',
  'Grains & Legumes': '#c4a35a',
  Dairy: '#d5c4b0',
  'Oils & Condiments': '#a0522d',
  'Preserved Foods': '#436b92',
};

const RADIAN = Math.PI / 180;

const renderSliceLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent, payload }) => {
  if (percent < 0.03) return null;
  const radius = innerRadius + (outerRadius - innerRadius) * 0.55;
  const x = cx + radius * Math.cos(-midAngle * RADIAN);
  const y = cy + radius * Math.sin(-midAngle * RADIAN);
  return (
    <text
      x={x}
      y={y}
      fill={payload.labelColor}
      textAnchor="middle"
      dominantBaseline="central"
      fontWeight={700}
      fontSize={16}
    >
      {`${Math.round(percent)}%`}
    </text>
  );
};

export default function FoodCategoriesPieChart({ categories, error }) {
  const darkMode = useSelector(state => state.theme.darkMode);
  const [unit, setUnit] = useState('');
  const units = [
    ...new Set(categories.flatMap(item => item.quantities.map(q => q.unit))),
  ].sort((a, b) => a.localeCompare(b));
  const chartData = categories
    .map(item => ({
      name: item.name,
      value: unit ? item.quantities.find(q => q.unit === unit)?.quantity : item.inStock,
      color: colors[item.name],
      labelColor: ['Dairy', 'Grains & Legumes'].includes(item.name) ? '#3d3d3d' : '#ffffff',
    }))
    .filter(item => item.value > 0);
  const total = chartData.reduce((sum, item) => sum + item.value, 0);
  const formatValue = value => {
    if (unit) return `${value.toLocaleString()} ${unit}`;
    return value === 1 ? '1 item' : `${value.toLocaleString()} items`;
  };

  return (
    <div className={[styles.container, darkMode ? styles.darkMode : ''].join(' ')}>
      {units.length > 0 && (
        <div className={styles.filters}>
          <label className={styles.field}>
            <span className={styles.fieldLabel}>Current inventory by</span>
            <select className={styles.control} value={unit} onChange={e => setUnit(e.target.value)}>
              <option value="">In-stock item count</option>
              {units.map(name => (
                <option key={name} value={name}>
                  Quantity ({name})
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <h2 className={styles.chartTitle}>Food Categories by Current Inventory</h2>

      <div className={styles.chartWrapper}>
        {chartData.length === 0 ? (
          <output className={styles.noDataMessage}>
            {error && 'Unable to load food categories.'}
            {!error &&
              (categories.length
                ? 'No categorized ingredients in stock.'
                : 'No food categories to display.')}
          </output>
        ) : (
          <>
            <div className={styles.pieBox}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius="90%"
                    startAngle={90}
                    endAngle={-270}
                    paddingAngle={1}
                    stroke={darkMode ? '#0f1522' : '#ffffff'}
                    strokeWidth={3}
                    label={renderSliceLabel}
                    labelLine={false}
                    isAnimationActive={false}
                  >
                    {chartData.map(entry => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [formatValue(value), name]}
                    contentStyle={{
                      backgroundColor: 'var(--tooltip-bg)',
                      color: 'var(--text-color)',
                      border: '1px solid var(--border-color)',
                    }}
                    itemStyle={{ color: 'var(--text-color)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className={styles.legend}>
              {chartData.map(item => (
                <span key={item.name} className={styles.legendItem}>
                  <span
                    className={styles.legendSwatch}
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span>{`${item.name} (${Math.round((item.value / total) * 100)}%)`}</span>
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

FoodCategoriesPieChart.propTypes = {
  categories: PropTypes.arrayOf(
    PropTypes.shape({
      name: PropTypes.string.isRequired,
      inStock: PropTypes.number.isRequired,
      quantities: PropTypes.arrayOf(
        PropTypes.shape({
          unit: PropTypes.string.isRequired,
          quantity: PropTypes.number.isRequired,
        }),
      ).isRequired,
    }),
  ).isRequired,
  error: PropTypes.bool.isRequired,
};
