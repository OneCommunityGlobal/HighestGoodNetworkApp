import { toast } from 'react-toastify';
import { permissionLabelKeyMappingObj } from './PermissionsConst';
import { describeMissingNeeds } from './permissionPairs';

const labelOf = key => permissionLabelKeyMappingObj[key] || key;

/** Tells the person why the save stopped: one line per permission that needs more, then "try again". */
export default function toastMissingNeeds(missing) {
  // Count the permissions to add: a "one of" line needs one, other lines need each one listed
  const toAdd = new Set(
    missing.flatMap(({ key, missing: needed, any }) => (any ? [`one of, for ${key}`] : needed)),
  );
  const ending =
    toAdd.size === 1
      ? 'Please add the missing permission and try again.'
      : 'Please add the missing permissions and try again.';
  toast.error(
    <div data-testid="missing-needs-message">
      {describeMissingNeeds(missing, labelOf).map(line => (
        <p key={line} className="mb-1">
          {line}
        </p>
      ))}
      <p className="mb-0">{ending}</p>
    </div>,
    { autoClose: 10000 },
  );
}
