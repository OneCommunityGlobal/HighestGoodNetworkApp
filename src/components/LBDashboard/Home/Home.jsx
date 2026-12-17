/* eslint-disable jsx-a11y/label-has-associated-control */
/* eslint-disable jsx-a11y/no-static-element-interactions */
/* eslint-disable jsx-a11y/click-events-have-key-events */
/* eslint-disable no-console */
/* eslint-disable no-shadow */
/* eslint-disable no-unused-vars */
/* eslint-disable react/button-has-type */
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { FaMapMarkerAlt, FaRegCommentDots, FaRegBell, FaUser, FaTh, FaList } from 'react-icons/fa';
import { BsSliders } from 'react-icons/bs';
import 'leaflet/dist/leaflet.css';
import { useHistory, useLocation } from 'react-router-dom';
import L from 'leaflet';
import logo from '../../../assets/images/logo2.png';
import { fetchVillages, FIXED_VILLAGE_OPTIONS } from './data';
import styles from './Home.module.css';
import ThemeIconToggle from '../ThemeIconToggle';
import { filterItemsByVillage, getVillageId, getVillageName, resolveVillage } from './homeApiUtils';
import { HOME_LOAD_ERROR, useHomeTabData } from './useHomeTabData';
import { formatVillageLabel } from './homeFormatUtils';
import HomePropertiesPanel from './HomePropertiesPanel';
import HomeDatePickerModal from './HomeDatePickerModal';
import HomePropertyMapModal from './HomePropertyMapModal';
import HomeNotificationsModal from './HomeNotificationsModal';
import HomePropertyDetailsModal from './HomePropertyDetailsModal';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});

const unitIcon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const PAGE_SIZE_OPTIONS = [12, 24, 36, 48];
const villageFromSearch = search => new URLSearchParams(search).get('village')?.trim() || '';

function Home() {
  const navigate = useHistory();
  const location = useLocation();
  const darkMode = useSelector(state => state.theme.darkMode);
  const [viewMode, setViewMode] = useState('Grid');
  const [activeTab, setActiveTab] = useState('listings');
  const [selectedVillageValue, setSelectedVillageValue] = useState(() =>
    villageFromSearch(location.search),
  );
  const [dateRange, setDateRange] = useState({ startDate: '', endDate: '' });
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showPropertyMap, setShowPropertyMap] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [userName, setUserName] = useState('John');
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [showPropertyDetails, setShowPropertyDetails] = useState(false);

  const [villageSearchTerm, setVillageSearchTerm] = useState('');
  const [villagePagination, setVillagePagination] = useState({
    currentPage: 1,
    pageSize: 20,
  });

  const [villageCatalog, setVillageCatalog] = useState({
    villages: FIXED_VILLAGE_OPTIONS,
    status: 'loading',
  });
  const { villages, status: catalogStatus } = villageCatalog;

  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 12,
  });

  const resetPage = useCallback(() => {
    setPagination(prev => (prev.currentPage === 1 ? prev : { ...prev, currentPage: 1 }));
  }, []);

  const handleVillageChange = useCallback(
    value => {
      setSelectedVillageValue(value);
      resetPage();
    },
    [resetPage],
  );

  useEffect(() => {
    handleVillageChange(villageFromSearch(location.search));
  }, [handleVillageChange, location.search]);

  useEffect(() => {
    let active = true;
    const fetchVillagesData = async () => {
      try {
        const options = await fetchVillages();
        if (active) setVillageCatalog({ villages: options, status: 'loaded' });
      } catch {
        if (active) setVillageCatalog({ villages: FIXED_VILLAGE_OPTIONS, status: 'error' });
      }
    };

    fetchVillagesData();
    return () => {
      active = false;
    };
  }, []);

  const selectedVillage = useMemo(() => resolveVillage(villages, selectedVillageValue), [
    villages,
    selectedVillageValue,
  ]);
  const villageId = selectedVillage?.id || null;
  const selectedOption = villageId || selectedVillage?.name || selectedVillageValue;
  const filteredVillages = useMemo(
    () =>
      villages.filter(village =>
        village.name.toLowerCase().includes(villageSearchTerm.toLowerCase()),
      ),
    [villageSearchTerm, villages],
  );

  const paginatedVillages = useMemo(() => {
    const startIdx = (villagePagination.currentPage - 1) * villagePagination.pageSize;
    return filteredVillages.slice(startIdx, startIdx + villagePagination.pageSize);
  }, [filteredVillages, villagePagination]);

  const totalVillagePages = useMemo(
    () => Math.max(1, Math.ceil(filteredVillages.length / villagePagination.pageSize)),
    [filteredVillages.length, villagePagination.pageSize],
  );

  const { items, totalPages, isLoading, error } = useHomeTabData({
    activeTab,
    currentPage: pagination.currentPage,
    pageSize: pagination.pageSize,
    villageId,
    dateRange,
    enabled: !selectedVillageValue || Boolean(villageId),
  });

  const villageNamesById = useMemo(
    () =>
      new Map(villages.filter(village => village.id).map(village => [village.id, village.name])),
    [villages],
  );
  const currentItems = useMemo(
    () =>
      filterItemsByVillage(items, selectedVillage).map(item => {
        const name =
          villageNamesById.get(getVillageId(item.village)) ||
          getVillageName(item.village) ||
          'Unknown Village';
        return name === item.village ? item : { ...item, village: name };
      }),
    [items, selectedVillage, villageNamesById],
  );

  const handlePageChange = useCallback(
    newPage => {
      if (newPage < 1 || newPage > totalPages) return;
      setPagination(prev => ({ ...prev, currentPage: newPage }));
    },
    [totalPages],
  );

  const handleTabChange = tab => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    resetPage();
  };

  const handlePropertySelect = useCallback(property => {
    setSelectedProperty(property);
    setShowPropertyDetails(true);
  }, []);

  const closeAllModals = useCallback(() => {
    setShowDatePicker(false);
    setShowPropertyMap(false);
    setShowNotifications(false);
    setShowPropertyDetails(false);
  }, []);

  useEffect(() => {
    const handleEsc = event => {
      if (event.keyCode === 27) {
        closeAllModals();
      }
    };

    globalThis.addEventListener('keydown', handleEsc);
    return () => globalThis.removeEventListener('keydown', handleEsc);
  }, [closeAllModals]);

  const applyFilters = useCallback(() => {
    resetPage();
    setShowDatePicker(false);
  }, [resetPage]);

  const clearFilters = useCallback(() => {
    setDateRange({ startDate: '', endDate: '' });
    handleVillageChange('');
    setShowDatePicker(false);
  }, [handleVillageChange]);

  const adjustDatesByWeek = useCallback(
    direction => {
      if (!dateRange.startDate || !dateRange.endDate) return;

      const startDate = new Date(dateRange.startDate);
      const endDate = new Date(dateRange.endDate);
      const daysToAdjust = direction === 'forward' ? 7 : -7;
      startDate.setDate(startDate.getDate() + daysToAdjust);
      endDate.setDate(endDate.getDate() + daysToAdjust);

      const formatDate = date => {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };

      setDateRange({
        startDate: formatDate(startDate),
        endDate: formatDate(endDate),
      });
    },
    [dateRange],
  );

  const viewPropertyDetailsFromMap = useCallback(property => {
    setSelectedProperty(property);
    setShowPropertyDetails(true);
    setShowPropertyMap(false);
  }, []);

  const handleViewPropertyNavigate = useCallback(
    (property, tab) => {
      const path =
        tab === 'listings'
          ? `/lbdashboard/listOverview/${property.id}`
          : `/lbdashboard/bidOverview/${property.id}`;
      navigate.push(path);
    },
    [navigate],
  );

  const handlePageSizeChange = useCallback(e => {
    const newSize = Number(e.target.value);
    setPagination(prev => ({
      ...prev,
      pageSize: newSize,
      currentPage: 1,
    }));
  }, []);

  const handleVillageSearchChange = useCallback(value => {
    setVillageSearchTerm(value);
    setVillagePagination(prev => ({ ...prev, currentPage: 1 }));
  }, []);

  const handleVillageChipClick = village => {
    handleVillageChange(selectedOption === village ? '' : village);
  };

  const isListingsTab = activeTab === 'listings';
  const listingsTabClass = isListingsTab ? styles.lbActiveTab : styles.lbInactiveTab;
  const biddingTabClass = isListingsTab ? styles.lbInactiveTab : styles.lbActiveTab;

  return (
    <div
      className={`${styles.lbOutsideContainer} ${darkMode ? styles.lbOutsideContainerDark : ''}`}
    >
      <div className={styles.lbLogo}>
        <img src={logo} alt="Logo" />
      </div>

      <nav className={`${styles.lbNavbar} ${darkMode ? styles.lbNavbarDark : ''}`}>
        <div className={styles.lbNavLeft}>
          <select
            className={`${styles.lbVillageFilter} ${darkMode ? styles.lbVillageFilterDark : ''}`}
            aria-label="Filter by Village"
            value={selectedOption}
            onChange={e => handleVillageChange(e.target.value)}
          >
            <option value="">Filter by Village</option>
            {selectedOption && !selectedVillage && (
              <option value={selectedOption} hidden>
                {getVillageName(selectedOption) || 'Unknown Village'}
              </option>
            )}
            {villages.map(village => (
              <option key={village.id || village.name} value={village.id || village.name}>
                {formatVillageLabel(village.name)}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`${styles.lbGoButton} ${darkMode ? styles.lbGoButtonDark : ''}`}
            onClick={resetPage}
          >
            Go
          </button>
        </div>
        <div className={styles.lbNavRight}>
          <span className={`${styles.lbWelcomeText} ${darkMode ? styles.lbWelcomeTextDark : ''}`}>
            WELCOME {userName}
          </span>
          <ThemeIconToggle
            buttonClassName={`${styles.lbThemeIconBtn} ${darkMode ? styles.lbNavIconDark : ''}`}
            iconClassName={styles.lbNavIcon}
          />
          <FaRegCommentDots
            className={`${styles.lbNavIcon} ${darkMode ? styles.lbNavIconDark : ''}`}
            title="Messages"
            onClick={() => navigate.push('/chat')}
          />
          <div className={styles.lbNotificationBadge}>
            <FaRegBell
              className={`${styles.lbNavIcon} ${darkMode ? styles.lbNavIconDark : ''}`}
              title="Notifications"
              onClick={() => setShowNotifications(true)}
            />
            <span className={styles.lbBadge}>3</span>
          </div>
          <FaUser
            className={`${styles.lbNavIcon} ${styles.lbUserIcon} ${
              darkMode ? styles.lbNavIconDark : ''
            }`}
            title="Profile"
            onClick={() => navigate.push('/profile')}
          />
        </div>
      </nav>

      <div
        className={`${styles.lbInsideContainer} ${darkMode ? styles.lbInsideContainerDark : ''}`}
      >
        <div className={styles.lbContentHeader}>
          <div
            className={styles.lbPropertyMap}
            onClick={() => setShowPropertyMap(true)}
            title="View Property Map"
          >
            <FaMapMarkerAlt className={styles.lbMapIcon} />
            <span className={styles.lbMapText}>Property Map</span>
          </div>

          <div className={styles.lbHeaderContent}>
            <div
              className={styles.lbFilterSection}
              onClick={() => setShowDatePicker(true)}
              title="Filter by Date Range"
            >
              <BsSliders className={styles.lbFilterIcon} />
              <span className={styles.lbFilterText}>Filter by date</span>
            </div>

            <div className={styles.lbTabsSection}>
              <button
                type="button"
                className={`${styles.lbTab} ${listingsTabClass}`}
                onClick={() => handleTabChange('listings')}
              >
                Listings
              </button>
              <button
                type="button"
                className={`${styles.lbTab} ${biddingTabClass}`}
                onClick={() => handleTabChange('bidding')}
              >
                Bidding
              </button>
            </div>

            <div className={styles.lbViewToggle}>
              <button
                type="button"
                className={`${styles.lbViewBtn} ${viewMode === 'Grid' ? styles.active : ''}`}
                onClick={() => setViewMode('Grid')}
                title="Grid View"
              >
                <FaTh />
              </button>
              <button
                type="button"
                className={`${styles.lbViewBtn} ${viewMode === 'List' ? styles.active : ''}`}
                onClick={() => setViewMode('List')}
                title="List View"
              >
                <FaList />
              </button>
            </div>
          </div>
        </div>

        <HomePropertiesPanel
          isLoading={isLoading || (Boolean(selectedVillageValue) && catalogStatus === 'loading')}
          error={selectedVillageValue && catalogStatus === 'error' ? HOME_LOAD_ERROR : error}
          currentItems={currentItems}
          viewMode={viewMode}
          pagination={{ ...pagination, totalPages }}
          pageSizeOptions={PAGE_SIZE_OPTIONS}
          onPropertySelect={handlePropertySelect}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      </div>

      {showDatePicker && (
        <HomeDatePickerModal
          dateRange={dateRange}
          onClose={() => setShowDatePicker(false)}
          onStartDateChange={value => setDateRange(prev => ({ ...prev, startDate: value }))}
          onEndDateChange={value => setDateRange(prev => ({ ...prev, endDate: value }))}
          onAdjustWeek={adjustDatesByWeek}
          onApply={applyFilters}
          onClear={clearFilters}
        />
      )}

      {showPropertyMap && (
        <HomePropertyMapModal
          unitIcon={unitIcon}
          selectedVillage={selectedOption}
          selectedVillageName={selectedVillage?.name || getVillageName(selectedOption)}
          mapItems={currentItems}
          paginatedVillages={paginatedVillages}
          villageSearchTerm={villageSearchTerm}
          villagePagination={villagePagination}
          totalVillagePages={totalVillagePages}
          onClose={() => setShowPropertyMap(false)}
          onMarkerClick={setSelectedProperty}
          onViewDetails={viewPropertyDetailsFromMap}
          onVillageSearchChange={handleVillageSearchChange}
          onVillagePagePrev={() =>
            setVillagePagination(prev => ({ ...prev, currentPage: prev.currentPage - 1 }))
          }
          onVillagePageNext={() =>
            setVillagePagination(prev => ({ ...prev, currentPage: prev.currentPage + 1 }))
          }
          onVillageChipClick={handleVillageChipClick}
        />
      )}

      {showNotifications && <HomeNotificationsModal onClose={() => setShowNotifications(false)} />}

      {showPropertyDetails && selectedProperty && (
        <HomePropertyDetailsModal
          property={selectedProperty}
          activeTab={activeTab}
          onClose={() => setShowPropertyDetails(false)}
          onViewProperty={handleViewPropertyNavigate}
        />
      )}
    </div>
  );
}

export default Home;
