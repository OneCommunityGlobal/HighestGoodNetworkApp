import { useRef } from 'react';
import { UncontrolledTooltip } from 'reactstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faLink } from '@fortawesome/free-solid-svg-icons';
import { permissionLabelKeyMappingObj } from './PermissionsConst';
import { describeNeeds } from './permissionPairs';
import styles from './UserRoleTab.module.css';

const labelOf = key => permissionLabelKeyMappingObj[key] || key;

// Link icon by a permission name; hover or focus shows what it needs and what needs it
function PermissionNeedsIcon({ permission, darkMode }) {
  const iconRef = useRef(null);
  const lines = describeNeeds(permission, labelOf);
  if (lines.length === 0) return null;

  return (
    <>
      <button
        type="button"
        ref={iconRef}
        className={`${styles.needsIcon} ${darkMode ? styles.needsIconDark : ''}`}
        aria-label={lines.join('. ')}
        data-testid={`needs-icon-${permission}`}
      >
        <FontAwesomeIcon icon={faLink} />
      </button>
      <UncontrolledTooltip target={iconRef} placement="top">
        {lines.map(line => (
          <div key={line}>{line}</div>
        ))}
      </UncontrolledTooltip>
    </>
  );
}

export default PermissionNeedsIcon;
