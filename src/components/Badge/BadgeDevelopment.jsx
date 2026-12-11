import { useState } from 'react';
import { connect } from 'react-redux';
import { Button, Modal, ModalHeader, ModalBody } from 'reactstrap';
import BadgeDevelopmentTable from './BadgeDevelopmentTable';
import BadgeTypes from './BadgeTypes';
import CreateNewBadgePopup from './CreateNewBadgePopup';
import hasPermission from '../../utils/permissions';
import { permissions } from '../../utils/constants';
import '../Header/index.module.css';
import styles from './BadgeDevelopment.module.css';

function normalize(str) {
  return str.replace(/\s+/g, '').toLowerCase();
}

function badgeMatchesFilters(badge, searchName, searchType, rankFilter, chooseRankFilterNumber) {
  if (searchName !== '' && !normalize(badge.badgeName).includes(normalize(searchName)))
    return false;
  if (searchType !== '' && !normalize(badge.type).includes(normalize(searchType))) return false;
  if (badge.ranking > rankFilter) return false;
  if (chooseRankFilterNumber !== null && badge.ranking !== chooseRankFilterNumber) return false;
  return true;
}

function getDark(darkMode, darkClass, lightClass = '') {
  return darkMode ? darkClass : lightClass;
}

function BadgeDevelopment(props) {
  const { darkMode, allBadgeData = [] } = props;
  const canCreateBadges = props.hasPermission(permissions.createBadges);
  const [isCreateNewBadgePopupOpen, setCreateNewBadgePopupOpen] = useState(false);
  const [isAddFiltersOpen, setAddFiltersOpen] = useState(false);
  const [searchType, setSearchType] = useState('');
  const [rankFilter, setRankFilter] = useState(300);
  const [chooseRankFilter, setChooseRankFilter] = useState('');
  const [searchName, setSearchName] = useState('');

  const toggle = () => {
    if (!canCreateBadges) return;
    setCreateNewBadgePopupOpen(prevIsOpen => !prevIsOpen);
  };
  const toggleFilters = () => setAddFiltersOpen(prevState => !prevState);

  const chooseRankFilterNumber = chooseRankFilter ? Number(chooseRankFilter) : null;

  const filteredBadgeData = allBadgeData.filter(badge =>
    badgeMatchesFilters(badge, searchName, searchType, rankFilter, chooseRankFilterNumber),
  );

  const labelClass = `${styles.filterLabel} ${getDark(darkMode, 'text-light', 'text-dark')}`;
  const inputClass = `${styles.filterInput} ${getDark(darkMode, styles.filterInputDark)}`;

  return (
    <div className={getDark(darkMode, 'bg-yinmn-blue text-light')}>
      <Button
        className={`btn--dark-sea-green ${getDark(darkMode, styles.btnDark, styles.btn)}`}
        onClick={toggle}
        disabled={!canCreateBadges}
      >
        Create New Badge
      </Button>
      {/* Toggle button for showing/hiding filters - button text changes between "Add Filters" and "Remove Filters" */}
      <Button
        className={`btn--dark-sea-green ${getDark(darkMode, styles.btnDark, styles.btn)}`}
        onClick={toggleFilters}
      >
        {isAddFiltersOpen ? 'Remove Filters' : 'Add Filters'}
      </Button>
      {isAddFiltersOpen && (
        <div className={styles.filtersContainer}>
          {/* Filter container with dark mode support - labels appear in white and inputs are styled for dark mode */}
          <div className={styles.filterRow}>
            <p className={labelClass}>Search for a badge:</p>
            <input
              type="text"
              placeholder="Enter name here"
              value={searchName}
              onChange={e => setSearchName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className={styles.filterRow}>
            <p className={labelClass}>Filter by type:</p>
            <select
              value={searchType}
              onChange={e => setSearchType(e.target.value)}
              className={inputClass}
            >
              <option value="">Select a type</option>
              {BadgeTypes.map((type, index) => (
                <option key={index} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>
          <div className={styles.filterRowLast}>
            <p className={labelClass}>Filter by Rank (0 - {rankFilter}):</p>
            <input
              type="range"
              id="rank-filter"
              min="0"
              max="300"
              value={rankFilter}
              onChange={e => setRankFilter(e.target.value)}
              className={getDark(darkMode, styles.rangeInputDark)}
            />
            <p
              className={`${styles.filterLabelMid} ${getDark(darkMode, 'text-light', 'text-dark')}`}
            >
              Or choose a rank:
            </p>
            <input
              type="text"
              placeholder="Rank Number"
              value={chooseRankFilter}
              onChange={e => setChooseRankFilter(e.target.value)}
              className={`${styles.rankInput} ${getDark(darkMode, styles.filterInputDark)}`}
            />
          </div>
        </div>
      )}
      <Modal
        isOpen={isCreateNewBadgePopupOpen}
        toggle={toggle}
        className={getDark(darkMode, 'text-light dark-mode')}
      >
        <ModalHeader className={getDark(darkMode, 'bg-space-cadet')} toggle={toggle}>
          New Badge
        </ModalHeader>
        <ModalBody className={getDark(darkMode, 'bg-yinmn-blue')}>
          <CreateNewBadgePopup toggle={toggle} />
        </ModalBody>
      </Modal>
      <br />
      {filteredBadgeData.length === 0 ? (
        <p className={getDark(darkMode, 'text-light', 'text-dark')}>
          {' '}
          No badges match the current filters.
        </p>
      ) : (
        <BadgeDevelopmentTable allBadgeData={filteredBadgeData} />
      )}
    </div>
  );
}

const mapDispatchToProps = dispatch => ({
  hasPermission: permission => dispatch(hasPermission(permission)),
});

export default connect(null, mapDispatchToProps)(BadgeDevelopment);
