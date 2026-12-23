import PropTypes from 'prop-types';
import ReactTooltip from 'react-tooltip';
import styles from '../WeeklySummariesReport.module.css';
import { toggleField } from '~/utils/stateHelper';
import { permissions } from '~/utils/constants';
import { BIO_MIN_TANGIBLE_HOURS, BIO_MIN_VALID_SUMMARIES } from '~/utils/bioQualification';
import { SlideToggle } from '../components';

export default function WeeklySummariesToggleFilter({
  state,
  setState,
  hasPermissionToFilter,
  editable,
  formId,
  hasPermission,
  darkMode,
}) {
  // The preview form renders this read-only and passes no setState, so every
  // handler is a no-op there and the toggles stay pinned to the saved values.
  const toggle = field => {
    if (!editable || !setState) return;
    toggleField(setState, field);
  };

  // Bio Status is a plain on/off filter: off shows everyone, on narrows the list to
  // users still eligible to post a bio. The rule lives in isQualifiedForBio (tangible
  // hours plus valid weekly summaries, not tenure). The thresholds below are read from that module so this label cannot
  // drift away from the filter it describes.
  const handleBioStatusToggle = () => toggle('selectedBioStatus');
  const handleTrophyToggleChange = () => toggle('selectedTrophies');
  const handleOverHoursToggleChange = () => toggle('selectedOverTime');

  const textColorClass = darkMode ? `${styles.filterLabel} text-light` : styles.filterLabel;

  // The whole filter row is permission-gated, and the Bio Status item lives inside
  // it with its tooltip and controlled `checked`. An earlier shape declared a
  // second, uncontrolled Bio Status block above this gate; keeping both would have
  // rendered Bio Status twice, so only this one remains.
  return (
    <>
      {(hasPermissionToFilter ||
        hasPermission?.(permissions.highlightEligibleBios) ||
        hasPermission?.(permissions.requestBio)) && (
        <div className={styles.filterRow}>
          <div className={styles.specialColorsRow}>
            <span className={styles.filterGroupLabel}>Filter by:</span>

            <div className={styles.specialColorsItem}>
              <span className={textColorClass} data-tip data-for={`${formId}-bioFilterTooltip`}>
                Bio Status
              </span>
              <div style={{ marginTop: '10px' }}>
                <SlideToggle
                  color="default"
                  label="Bio Status"
                  checked={Boolean(state?.selectedBioStatus)}
                  onChange={handleBioStatusToggle}
                />
              </div>
              <ReactTooltip id={`${formId}-bioFilterTooltip`} place="top" effect="solid">
                <span style={{ whiteSpace: 'normal', wordWrap: 'break-word', maxWidth: '200px' }}>
                  Show users eligible for bio posting (tangible hours at least{' '}
                  {BIO_MIN_TANGIBLE_HOURS}, valid weekly summaries at least{' '}
                  {BIO_MIN_VALID_SUMMARIES}, bio not yet posted)
                </span>
              </ReactTooltip>
            </div>

            {hasPermissionToFilter && (
              <>
                <div className={styles.specialColorsItem}>
                  <span className={textColorClass}>Trophies</span>
                  <div style={{ marginTop: '10px' }}>
                    <SlideToggle
                      color="default"
                      label="Trophies"
                      checked={Boolean(state?.selectedTrophies)}
                      onChange={handleTrophyToggleChange}
                    />
                  </div>
                </div>

                <div className={styles.specialColorsItem}>
                  <span className={textColorClass} data-tip data-for={`${formId}-filterTooltip`}>
                    Over Hours
                  </span>
                  <div style={{ marginTop: '10px' }}>
                    <SlideToggle
                      color="default"
                      label="Over Hours"
                      checked={Boolean(state?.selectedOverTime)}
                      onChange={handleOverHoursToggleChange}
                    />
                  </div>
                  <ReactTooltip id={`${formId}-filterTooltip`} place="top" effect="solid">
                    <span
                      style={{ whiteSpace: 'normal', wordWrap: 'break-word', maxWidth: '200px' }}
                    >
                      Filter people who contributed more than 25% of their committed hours
                    </span>
                  </ReactTooltip>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}

WeeklySummariesToggleFilter.propTypes = {
  state: PropTypes.object.isRequired,
  setState: PropTypes.func,
  hasPermissionToFilter: PropTypes.bool,
  editable: PropTypes.bool,
  formId: PropTypes.string.isRequired,
  hasPermission: PropTypes.func,
  darkMode: PropTypes.bool,
};
