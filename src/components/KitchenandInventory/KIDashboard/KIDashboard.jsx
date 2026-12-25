import React, { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import { fetchInventoryItems, fetchInventoryStats } from '~/actions/KIInventoryActions';
import styles from './KIDashboard.module.css';
import FoodCategoriesPieChart from './FoodCategoriesPieChart/FoodCategoriesPieChart';

// Upcoming Meals has no backend data yet - keep this as a placeholder for now.
const UPCOMING_MEALS = 25;

const PENDING_ORDER_STATUS = 'Pending';

// Matches the backend's reorderAt-based thresholds (KIInventoryController.getInventoryStats)
// so the Low Stock Alert lists exactly the items the stats counts are based on.
const isLowOrCriticalItem = item =>
  typeof item.presentQuantity === 'number' &&
  typeof item.reorderAt === 'number' &&
  item.presentQuantity <= item.reorderAt;

const stockHealth = [
  {
    name: 'Vegetables',
    percentage: 85,
    status: 'healthy',
  },
  {
    name: 'Grains & Legumes',
    percentage: 45,
    status: 'warning',
  },
  {
    name: 'Dairy Products',
    percentage: 92,
    status: 'healthy',
  },
  {
    name: 'Oils & Condiments',
    percentage: 18,
    status: 'critical',
  },
  {
    name: 'Preserved Foods',
    percentage: 68,
    status: 'healthy',
  },
];

// Creates sample harvest dates relative to the current date.
// Replace these sample entries with backend data later.
const getInitialHarvests = () => {
  const today = new Date();

  const getDateAfterDays = days => {
    const date = new Date(today);
    date.setDate(date.getDate() + days);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  };

  return [
    {
      id: 'strawberries',
      name: 'Strawberries',
      yield: '8 lbs',
      date: getDateAfterDays(-1),
    },
    {
      id: 'blueberries',
      name: 'Blueberries',
      yield: '12 lbs',
      date: getDateAfterDays(0),
    },
    {
      id: 'tomatoes',
      name: 'Tomatoes',
      yield: '25 lbs',
      date: getDateAfterDays(3),
    },
    {
      id: 'lettuce',
      name: 'Lettuce',
      yield: '15 lbs',
      date: getDateAfterDays(5),
    },
    {
      id: 'carrots',
      name: 'Carrots',
      yield: '40 lbs',
      date: getDateAfterDays(10),
    },
  ];
};

// Compares calendar dates without time-of-day or timezone issues.
const getDaysUntil = dateString => {
  const [year, month, day] = dateString.split('-').map(Number);
  const harvestDate = Date.UTC(year, month - 1, day);

  const today = new Date();
  const todayDate = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());

  return Math.round((harvestDate - todayDate) / (1000 * 60 * 60 * 24));
};

const getHarvestDetails = date => {
  const daysUntil = getDaysUntil(date);

  if (daysUntil < 0) {
    const overdueDays = Math.abs(daysUntil);

    return {
      status: `${overdueDays} ${overdueDays === 1 ? 'day' : 'days'} overdue`,
      type: 'overdue',
      canHarvest: true,
    };
  }

  if (daysUntil === 0) {
    return {
      status: 'Due today',
      type: 'today',
      canHarvest: true,
    };
  }

  return {
    status: `${daysUntil} ${daysUntil === 1 ? 'day' : 'days'} remaining`,
    type: 'upcoming',
    canHarvest: false,
  };
};

const formatDate = dateString => {
  const [year, month, day] = dateString.split('-').map(Number);

  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const KIDashboard = () => {
  const [harvests, setHarvests] = useState(getInitialHarvests);
  const dispatch = useDispatch();
  const { items, stats, loading, statsLoading, error } = useSelector(state => state.kiInventory);

  const [pendingOrders, setPendingOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState(null);

  useEffect(() => {
    dispatch(fetchInventoryItems());
    dispatch(fetchInventoryStats());
  }, [dispatch]);

  useEffect(() => {
    let isMounted = true;
    setOrdersLoading(true);
    setOrdersError(null);
    axios
      .get(ENDPOINTS.KI_ORDERS(PENDING_ORDER_STATUS))
      .then(res => {
        if (isMounted) setPendingOrders(Array.isArray(res.data) ? res.data : []);
      })
      .catch(err => {
        if (isMounted) {
          setOrdersError(err.response?.data?.message || 'Failed to load pending orders.');
        }
      })
      .finally(() => {
        if (isMounted) setOrdersLoading(false);
      });
    return () => {
      isMounted = false;
    };
  }, []);

  const metricsLoading = loading || statsLoading;

  const totalIngredients = stats.totalItems;
  const onsiteGrown = items.filter(item => item.onsite).length;
  const purchasedIngredients = Math.max(items.length - onsiteGrown, 0);
  const onsitePercentage = items.length > 0 ? Math.round((onsiteGrown / items.length) * 100) : 0;
  const purchasedPercentage = items.length > 0 ? 100 - onsitePercentage : 0;

  const priorityCount = (stats.criticalStock || 0) + (stats.lowStock || 0);
  const lowStockItems = items.filter(isLowOrCriticalItem);

  const pendingOrdersCount = pendingOrders.length;
  const pendingOrdersValue = pendingOrders.reduce(
    (sum, order) => sum + (Number(order.totalAmount) || 0),
    0,
  );

  const nextHarvest = [...harvests].sort((a, b) => a.date.localeCompare(b.date))[0];

  // Temporary frontend behavior. Harvested items reset when the page reloads.
  // Backend persistence can be added when the API is available.
  const handleHarvest = harvestId => {
    setHarvests(currentHarvests => currentHarvests.filter(harvest => harvest.id !== harvestId));
  };

  const metrics = [
    {
      title: 'Total Ingredients',
      value: metricsLoading ? '…' : totalIngredients,
      info: error ? 'Unable to load live inventory data' : 'Current inventory',
      icon: '◈',
      iconClass: 'blue',
    },
    {
      title: 'Onsite Grown',
      value: metricsLoading ? '…' : onsiteGrown,
      info: error
        ? 'Unable to load live inventory data'
        : `${onsitePercentage}% of total ingredients`,
      icon: '♧',
      iconClass: 'green',
    },
    {
      title: 'Upcoming Meals',
      value: UPCOMING_MEALS,
      info: 'Scheduled meals',
      icon: '▣',
      iconClass: 'purple',
    },
    {
      title: 'Pending Orders',
      value: ordersLoading ? '…' : pendingOrdersCount,
      info: ordersError ? 'Unable to load orders' : `$${pendingOrdersValue.toLocaleString()} total`,
      icon: '🛒',
      iconClass: 'orange',
    },
  ];

  return (
    <div className={styles.container}>
      {/* Dashboard Header */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Dashboard</h1>
          <p className={styles.subtitle}>Overview of kitchen and inventory activity</p>
        </div>

        <button
          type="button"
          className={styles.priorityButton}
          onClick={() => {
            document.getElementById('low-stock-alert')?.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }}
        >
          <span className={styles.bellIcon} aria-hidden="true">
            !
          </span>

          <span>Priority Ingredients</span>

          <span className={styles.priorityBadge}>{metricsLoading ? '…' : priorityCount}</span>
        </button>
      </header>

      {/* Alerts */}
      <section className={styles.alerts}>
        {(error || priorityCount > 0) && (
          <div id="low-stock-alert" className={`${styles.alertBanner} ${styles.lowStockAlert}`}>
            <div className={styles.alertBannerIcon}>!</div>

            <div className={styles.alertBannerContent}>
              <h2>Low Stock Alert</h2>
              <p>
                {error
                  ? 'Unable to load current stock levels.'
                  : `${
                      lowStockItems.length > 0
                        ? lowStockItems.map(item => item.name).join(', ')
                        : `${priorityCount} items`
                    } need attention.`}
              </p>
            </div>
          </div>
        )}

        {nextHarvest && (
          <div className={`${styles.alertBanner} ${styles.harvestAlert}`}>
            <div className={styles.alertBannerIcon}>□</div>

            <div className={styles.alertBannerContent}>
              <h2>Next Harvest</h2>
              <p>
                {nextHarvest.name} - {getHarvestDetails(nextHarvest.date).status}. Expected yield:{' '}
                {nextHarvest.yield}.
              </p>
            </div>
          </div>
        )}

        <div className={`${styles.alertBanner} ${styles.seasonalAlert}`}>
          <div className={styles.alertBannerIcon}>⌁</div>

          <div className={styles.alertBannerContent}>
            <h2>Seasonal Recommendation</h2>
            <p>Review available onsite produce when planning upcoming meals.</p>
          </div>
        </div>
      </section>

      {/* Dashboard Metrics */}
      <section className={styles.metricsGrid}>
        {metrics.map(metric => (
          <div className={styles.metricCard} key={metric.title}>
            <div className={styles.metricHeader}>
              <h2>{metric.title}</h2>

              <span
                className={`${styles.metricIcon} ${styles[metric.iconClass]}`}
                aria-hidden="true"
              >
                {metric.icon}
              </span>
            </div>

            <div className={styles.metricValue}>{metric.value}</div>

            <p className={styles.metricInfo}>{metric.info}</p>
          </div>
        ))}
      </section>

      {/* Sustainability and Stock Health */}
      <section className={styles.overviewGrid}>
        {/* Sustainability */}
        <article className={styles.overviewCard}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>
                <span className={styles.greenIcon} aria-hidden="true">
                  ♧
                </span>
                Sustainability Score
              </h2>

              <p className={styles.cardSubtitle}>Share of ingredients grown onsite</p>
            </div>
          </div>

          <div className={styles.sustainabilityTopRow}>
            <span className={styles.sustainabilityScore}>{onsitePercentage}%</span>

            <span className={styles.excellentBadge}>Onsite share</span>
          </div>

          <div className={styles.chartSection}>
            <div
              className={styles.pieChart}
              role="img"
              aria-label={`${onsitePercentage}% onsite grown and ${purchasedPercentage}% purchased`}
              style={{
                background: `conic-gradient(
                  #2e9d68 0% ${onsitePercentage}%,
                  #e8a94b ${onsitePercentage}% 100%
                )`,
              }}
            />

            <div className={styles.chartLabels}>
              <span className={styles.onsiteLabel}>Onsite Grown: {onsitePercentage}%</span>

              <span className={styles.purchasedLabel}>Purchased: {purchasedPercentage}%</span>
            </div>

            <div className={styles.legend}>
              <div className={styles.legendItem}>
                <span
                  className={`${styles.legendSquare} ${styles.onsiteLegend}`}
                  aria-hidden="true"
                />
                <span>Onsite Grown</span>
              </div>

              <div className={styles.legendItem}>
                <span
                  className={`${styles.legendSquare} ${styles.purchasedLegend}`}
                  aria-hidden="true"
                />
                <span>Purchased</span>
              </div>
            </div>
          </div>

          <div className={styles.sustainabilityStats}>
            <div>
              <span className={styles.statLabel}>Onsite Grown</span>
              <strong className={styles.statValue}>
                {metricsLoading ? '…' : onsiteGrown} items
              </strong>
            </div>

            <div>
              <span className={styles.statLabel}>Purchased</span>
              <strong className={styles.statValue}>
                {metricsLoading ? '…' : purchasedIngredients} items
              </strong>
            </div>
          </div>

          {error && <p className={styles.cardSubtitle}>Unable to load live inventory data.</p>}
        </article>

        {/* Stock Health */}
        <article className={styles.overviewCard}>
          <div className={styles.cardHeader}>
            <div>
              <h2 className={styles.cardTitle}>
                <span className={styles.blueIcon} aria-hidden="true">
                  ↗
                </span>
                Stock Health Overview
              </h2>

              <p className={styles.cardSubtitle}>Current inventory levels by category</p>
            </div>
          </div>

          <div className={styles.stockList}>
            {stockHealth.map(item => (
              <div className={styles.stockItem} key={item.name}>
                <div className={styles.stockItemHeader}>
                  <span className={styles.stockName}>{item.name}</span>

                  <div className={styles.stockPercentage}>
                    <span>{item.percentage}%</span>

                    <span
                      className={`${styles.stockStatusIcon} ${styles[item.status]}`}
                      aria-label={`${item.status} stock`}
                    >
                      {item.status === 'healthy' && '✓'}
                      {item.status === 'warning' && '△'}
                      {item.status === 'critical' && '!'}
                    </span>
                  </div>
                </div>

                <div className={styles.stockBar}>
                  <div
                    className={`${styles.stockBarFill} ${styles[item.status]}`}
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>

      {/* Food Categories Pie Chart from PR #5719 */}
      <section className={styles.overviewCard}>
        <FoodCategoriesPieChart />
      </section>

      {/* Upcoming Harvests */}
      <section className={styles.harvestSection}>
        <div className={styles.harvestHeader}>
          <div>
            <h2 className={styles.cardTitle}>
              <span className={styles.harvestIcon} aria-hidden="true">
                ▣
              </span>
              Harvests
            </h2>

            <p className={styles.cardSubtitle}>Scheduled harvest timeline for onsite produce</p>
          </div>
        </div>

        <div className={styles.harvestList}>
          {harvests.length > 0 ? (
            harvests.map(harvest => {
              const harvestDetails = getHarvestDetails(harvest.date);

              return (
                <div
                  className={`${styles.harvestItem} ${styles[harvestDetails.type]}`}
                  key={harvest.id}
                >
                  <div className={styles.harvestLeft}>
                    <div className={styles.harvestProduceIcon} aria-hidden="true">
                      ♧
                    </div>

                    <div className={styles.harvestInfo}>
                      <strong>{harvest.name}</strong>
                      <span>Expected yield: {harvest.yield}</span>
                    </div>
                  </div>

                  <div className={styles.harvestRight}>
                    <div className={styles.harvestDateInfo}>
                      <span className={styles.harvestDate}>{formatDate(harvest.date)}</span>

                      <span className={`${styles.harvestStatus} ${styles[harvestDetails.type]}`}>
                        {harvestDetails.status}
                      </span>
                    </div>

                    {harvestDetails.canHarvest && (
                      <button
                        type="button"
                        className={styles.harvestButton}
                        onClick={() => handleHarvest(harvest.id)}
                        aria-label={`Mark ${harvest.name} as harvested`}
                      >
                        ✓ Harvest
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          ) : (
            <p className={styles.cardSubtitle}>
              All harvests have been completed. No upcoming harvests.
            </p>
          )}
        </div>
      </section>
    </div>
  );
};

export default KIDashboard;
