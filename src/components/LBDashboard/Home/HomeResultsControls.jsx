import PropTypes from 'prop-types';
import { FaTh, FaList } from 'react-icons/fa';
import styles from './Home.module.css';

function HomeResultsControls({ activeTab, viewMode, onTabChange, onViewModeChange }) {
  const isListingsTab = activeTab === 'listings';
  const listingsTabClass = isListingsTab ? styles.lbActiveTab : styles.lbInactiveTab;
  const biddingTabClass = isListingsTab ? styles.lbInactiveTab : styles.lbActiveTab;

  return (
    <>
      <div className={styles.lbTabsSection}>
        <button
          type="button"
          className={`${styles.lbTab} ${listingsTabClass}`}
          onClick={() => onTabChange('listings')}
        >
          Listings
        </button>
        <button
          type="button"
          className={`${styles.lbTab} ${biddingTabClass}`}
          onClick={() => onTabChange('bidding')}
        >
          Bidding
        </button>
      </div>

      <div className={styles.lbViewToggle}>
        <button
          type="button"
          className={`${styles.lbViewBtn} ${viewMode === 'Grid' ? styles.active : ''}`}
          onClick={() => onViewModeChange('Grid')}
          title="Grid View"
        >
          <FaTh />
        </button>
        <button
          type="button"
          className={`${styles.lbViewBtn} ${viewMode === 'List' ? styles.active : ''}`}
          onClick={() => onViewModeChange('List')}
          title="List View"
        >
          <FaList />
        </button>
      </div>
    </>
  );
}

HomeResultsControls.propTypes = {
  activeTab: PropTypes.oneOf(['listings', 'bidding']).isRequired,
  viewMode: PropTypes.oneOf(['Grid', 'List']).isRequired,
  onTabChange: PropTypes.func.isRequired,
  onViewModeChange: PropTypes.func.isRequired,
};

export default HomeResultsControls;
