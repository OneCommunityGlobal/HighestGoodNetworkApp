import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { Button } from 'reactstrap';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '~/utils/URL';
import {
  AVAILABILITY_DAYS,
  CALL_TIME_SLOTS,
  CALL_TIME_ZONE,
  formatAvailabilityLines,
  formatCallTime,
  formatTimeLabel,
  normalizeSlot,
} from '~/utils/hgnAvailability';
import styles from './SkillsSummaryAdminDashboard.module.css';

// Core Team can view this page, but only Administrators and Owners can edit it.
const EDITOR_ROLES = new Set(['Administrator', 'Owner']);

const COLUMNS = [
  { key: 'name', label: 'Volunteer Name' },
  { key: 'email', label: 'Email' },
  { key: 'teamRole', label: 'Team Role' },
  { key: 'trainingInterest', label: 'Management Training' },
  { key: 'joiningDate', label: 'Joining Date' },
  { key: 'teamCode', label: 'Team Code' },
  { key: 'teamMemberCount', label: 'Team Members' },
  { key: 'teamNotes', label: 'Team Notes' },
  { key: 'callAvailability', label: 'Call Availability' },
  { key: 'callTime', label: `Call Time (${CALL_TIME_ZONE})` },
];

// Team code and its member count are always empty for people without a team code.
const NO_TEAM_CODE_COLUMNS = COLUMNS.filter(
  ({ key }) => key !== 'teamCode' && key !== 'teamMemberCount',
);

const FIELD_LABELS = {
  teamRole: 'team role',
  teamNotes: 'team notes',
  callTime: 'call time',
};

const ROLE_BADGES = {
  manager: styles.managerBadge,
  'assistant manager': styles.assistantManagerBadge,
  volunteer: styles.volunteerBadge,
};

const getValidCallTime = callTime => {
  if (!callTime || typeof callTime !== 'object') return null;
  const slot = normalizeSlot(callTime.slot);
  return AVAILABILITY_DAYS.includes(callTime.day) && CALL_TIME_SLOTS.includes(slot)
    ? { day: callTime.day, slot }
    : null;
};

const normalizeMember = member => {
  const availabilityLines = formatAvailabilityLines(member.availability);
  const callTimeData = getValidCallTime(member.callTime);
  const teamCode = String(member.teamCode || '').trim();

  return {
    ...member,
    teamCode,
    // Keep the user's HGN role in `role`; the dashboard team role lives in `teamRole`.
    teamRole: member.teamRole || '',
    trainingInterest: member.managementInterest || '',
    teamMemberCount: teamCode ? member.teamCodeMemberCount ?? '' : '',
    availabilityLines,
    // Plain text version keeps the column searchable and filterable.
    callAvailability: availabilityLines.join('; '),
    callTimeData,
    callTime: formatCallTime(callTimeData),
  };
};

const getValue = (member, key) => {
  const value = member[key];

  if (value === null || value === undefined || value === '') {
    return '—';
  }

  return String(value);
};

const getRolePriority = role => {
  const normalizedRole = String(role || '').toLowerCase();

  if (normalizedRole === 'manager') return 0;
  if (normalizedRole === 'assistant manager') return 1;

  return 2;
};

const getTrainingPriority = interest => {
  const normalizedInterest = String(interest || '').toLowerCase();

  if (normalizedInterest === 'yes') return 0;
  if (normalizedInterest === 'maybe') return 1;

  return 2;
};

const sortMembers = members =>
  [...members].sort((a, b) => {
    const teamCodeDifference = a.teamCode.localeCompare(b.teamCode, undefined, {
      numeric: true,
      sensitivity: 'variant',
    });

    if (teamCodeDifference !== 0) return teamCodeDifference;

    if (a.teamCode !== b.teamCode) {
      return a.teamCode < b.teamCode ? -1 : 1;
    }

    const roleDifference = getRolePriority(a.teamRole) - getRolePriority(b.teamRole);

    if (roleDifference !== 0) return roleDifference;

    const trainingDifference =
      getTrainingPriority(a.trainingInterest) - getTrainingPriority(b.trainingInterest);

    if (trainingDifference !== 0) return trainingDifference;

    const dateA = a.joiningDate ? new Date(a.joiningDate).getTime() : Infinity;
    const dateB = b.joiningDate ? new Date(b.joiningDate).getTime() : Infinity;

    return dateA - dateB;
  });

const SkillsSummaryAdminDashboard = () => {
  const authUser = useSelector(state => state.auth.user);
  const canEdit = EDITOR_ROLES.has(authUser?.role);

  const [rawMembers, setRawMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [columnFilters, setColumnFilters] = useState({});
  const [savingMemberId, setSavingMemberId] = useState(null);
  const [failedFields, setFailedFields] = useState({});
  const [editingCallTime, setEditingCallTime] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const fetchSkillsSummary = async () => {
      if (!authUser?.userid) {
        setLoading(false);
        setError('Unable to identify the logged-in user.');
        return;
      }

      try {
        setLoading(true);
        setError('');

        const response = await axios.get(ENDPOINTS.HGN_SKILLS_SUMMARY);

        if (!Array.isArray(response.data?.members)) {
          throw new TypeError('Invalid dashboard response format.');
        }

        if (isMounted) {
          setRawMembers(response.data.members);
        }
      } catch (requestError) {
        if (isMounted) {
          setError(
            requestError.response?.data?.error ||
              'Unable to load the HGN Skills Summary. Please try again.',
          );
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    void fetchSkillsSummary();

    return () => {
      isMounted = false;
    };
  }, [authUser?.userid]);

  const members = useMemo(() => rawMembers.map(normalizeMember), [rawMembers]);

  const filteredMembers = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();

    const filtered = members.filter(member => {
      const matchesSearch =
        !normalizedSearch ||
        COLUMNS.some(({ key }) =>
          getValue(member, key)
            .toLowerCase()
            .includes(normalizedSearch),
        );

      const matchesColumnFilters = COLUMNS.every(({ key }) => {
        const filterValue = (columnFilters[key] || '').trim().toLowerCase();

        return (
          !filterValue ||
          getValue(member, key)
            .toLowerCase()
            .includes(filterValue)
        );
      });

      return matchesSearch && matchesColumnFilters;
    });

    return sortMembers(filtered);
  }, [members, searchTerm, columnFilters]);

  const membersWithTeamCode = filteredMembers.filter(member => member.teamCode !== '');
  const membersWithoutTeamCode = filteredMembers.filter(member => member.teamCode === '');

  const teamCount = new Set(members.map(member => member.teamCode).filter(Boolean)).size;

  const interestedCount = members.filter(member => {
    const interest = String(member.trainingInterest || '').toLowerCase();

    return interest === 'yes' || interest === 'maybe';
  }).length;

  const fieldKey = (member, field) => `${member.userId}:${field}`;

  const handleMemberFieldUpdate = async (member, field, value) => {
    const label = FIELD_LABELS[field] || field;

    if (!canEdit) return false;

    if (!member.userId) {
      toast.error(`Unable to identify ${member.name || 'this volunteer'}.`);
      return false;
    }

    try {
      setSavingMemberId(member.userId);

      const response = await axios.patch(ENDPOINTS.HGN_SKILLS_SUMMARY_UPDATE(member.userId), {
        [field]: value,
      });

      const savedValue =
        response.data && Object.hasOwn(response.data, field) ? response.data[field] : value;

      setRawMembers(current =>
        current.map(raw => (raw.userId === member.userId ? { ...raw, [field]: savedValue } : raw)),
      );

      setFailedFields(current => {
        const { [fieldKey(member, field)]: _removed, ...rest } = current;
        return rest;
      });

      toast.success(`Saved ${label} for ${member.name}.`);
      return true;
    } catch (requestError) {
      setFailedFields(current => ({ ...current, [fieldKey(member, field)]: true }));

      toast.error(
        `Couldn't save ${label} for ${member.name}: ${requestError.response?.data?.error ||
          'please try again.'}`,
      );
      return false;
    } finally {
      setSavingMemberId(null);
    }
  };

  const updateColumnFilter = (key, value) => {
    setColumnFilters(currentFilters => ({
      ...currentFilters,
      [key]: value,
    }));
  };

  const clearFilters = () => {
    setSearchTerm('');
    setColumnFilters({});
  };

  const saveCallTime = async (member, callTime) => {
    const saved = await handleMemberFieldUpdate(member, 'callTime', callTime);

    if (saved) {
      setEditingCallTime(null);
    }
  };

  const renderCallTimeCell = (member, value) => {
    const isEditing = editingCallTime?.userId === member.userId;
    const isSaving = savingMemberId === member.userId;
    const hasFailed = failedFields[fieldKey(member, 'callTime')];

    if (!canEdit) {
      return value;
    }

    if (!isEditing) {
      return (
        <div className={styles.callTimeDisplay}>
          <span>{value}</span>
          <Button
            size="sm"
            color="link"
            className={styles.inlineButton}
            aria-label={`Edit call time for ${member.name}`}
            disabled={isSaving}
            onClick={() =>
              setEditingCallTime({
                userId: member.userId,
                day: member.callTimeData?.day || '',
                slot: member.callTimeData?.slot || '',
              })
            }
          >
            Edit
          </Button>
        </div>
      );
    }

    const { day, slot } = editingCallTime;

    return (
      <div
        className={`${styles.callTimeEditor} ${hasFailed ? styles.fieldError : ''}`}
        aria-busy={isSaving}
      >
        <select
          aria-label={`Call day for ${member.name}`}
          value={day}
          disabled={isSaving}
          onChange={event =>
            setEditingCallTime(current => ({ ...current, day: event.target.value }))
          }
        >
          <option value="">Select day</option>
          {AVAILABILITY_DAYS.map(option => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        <div className={styles.slotRow}>
          <select
            aria-label={`Call time slot for ${member.name}`}
            value={slot}
            disabled={isSaving}
            onChange={event =>
              setEditingCallTime(current => ({ ...current, slot: event.target.value }))
            }
          >
            <option value="">Select time</option>
            {CALL_TIME_SLOTS.map(option => (
              <option key={option} value={option}>
                {formatTimeLabel(option)}
              </option>
            ))}
          </select>
          <span className={styles.timezoneLabel}>{CALL_TIME_ZONE}</span>
        </div>

        <div className={styles.editorActions}>
          <Button
            size="sm"
            color="primary"
            disabled={!day || !slot || isSaving}
            onClick={() => void saveCallTime(member, { day, slot })}
          >
            {isSaving ? 'Saving…' : 'Save'}
          </Button>
          <Button
            size="sm"
            outline
            color="secondary"
            disabled={isSaving}
            onClick={() => setEditingCallTime(null)}
          >
            Cancel
          </Button>
          {member.callTimeData && (
            <Button
              size="sm"
              outline
              color="danger"
              aria-label={`Clear call time for ${member.name}`}
              disabled={isSaving}
              onClick={() => void saveCallTime(member, null)}
            >
              Clear
            </Button>
          )}
        </div>
      </div>
    );
  };

  const renderRoleCell = member => {
    if (!canEdit) {
      const badgeClass = ROLE_BADGES[member.teamRole.toLowerCase()];
      return badgeClass ? <span className={badgeClass}>{member.teamRole}</span> : '—';
    }

    return (
      <select
        aria-label={`Team role for ${member.name}`}
        className={failedFields[fieldKey(member, 'teamRole')] ? styles.fieldError : ''}
        value={member.teamRole}
        disabled={savingMemberId === member.userId}
        onChange={event => {
          // "Select role" clears the team role; the API unsets it when it receives null.
          void handleMemberFieldUpdate(member, 'teamRole', event.target.value || null);
        }}
      >
        <option value="">Select role</option>
        <option value="Manager">Manager</option>
        <option value="Assistant Manager">Assistant Manager</option>
        <option value="Volunteer">Volunteer</option>
      </select>
    );
  };

  const renderNotesCell = member => {
    if (!canEdit) {
      return member.teamNotes || '—';
    }

    const hasFailed = failedFields[fieldKey(member, 'teamNotes')];

    return (
      <textarea
        aria-label={`Team notes for ${member.name}`}
        aria-invalid={hasFailed || undefined}
        className={`${styles.notesField} ${hasFailed ? styles.fieldError : ''}`}
        defaultValue={member.teamNotes || ''}
        placeholder="Add team notes..."
        rows={1}
        disabled={savingMemberId === member.userId}
        onBlur={event => {
          const newValue = event.target.value.trim();

          // Retry a failed save even if the text matches the last saved value.
          if (hasFailed || newValue !== (member.teamNotes || '')) {
            void handleMemberFieldUpdate(member, 'teamNotes', newValue);
          }
        }}
      />
    );
  };

  const renderCell = (member, key) => {
    const value = getValue(member, key);

    if (key === 'teamRole') {
      return renderRoleCell(member);
    }

    if (key === 'trainingInterest') {
      const badgeClasses = {
        yes: styles.yesBadge,
        maybe: styles.maybeBadge,
        no: styles.noBadge,
      };

      const badgeClass = badgeClasses[value.toLowerCase()] || styles.neutralBadge;

      return <span className={badgeClass}>{value}</span>;
    }

    if (key === 'joiningDate' && value !== '—') {
      const date = new Date(value);

      if (!Number.isNaN(date.getTime())) {
        return (
          <span className={styles.dateCell}>
            {date.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              timeZone: 'UTC',
            })}
          </span>
        );
      }
    }

    if (key === 'teamNotes') {
      return renderNotesCell(member);
    }

    if (key === 'callAvailability') {
      if (!member.availabilityLines.length) return value;

      return (
        <ul className={styles.availabilityList}>
          {member.availabilityLines.map(line => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      );
    }

    if (key === 'callTime') {
      return renderCallTimeCell(member, value);
    }

    if (key === 'email') {
      return <span className={styles.emailCell}>{value}</span>;
    }

    return value;
  };

  const renderTable = (data, columns, emptyMessage) => (
    <div className={styles.tableWrapper}>
      <table className={styles.volunteerTable}>
        <thead>
          <tr>
            {columns.map(({ key, label }) => (
              <th key={key} scope="col">
                {label}
              </th>
            ))}
          </tr>

          <tr className={styles.filterRow}>
            {columns.map(({ key, label }) => (
              <th key={`${key}-filter`}>
                <input
                  type="text"
                  aria-label={`Filter by ${label}`}
                  placeholder="Filter..."
                  value={columnFilters[key] || ''}
                  onChange={event => updateColumnFilter(key, event.target.value)}
                />
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {data.length > 0 ? (
            data.map((member, index) => (
              <tr key={`${member.userId || member._id || member.email || 'volunteer'}-${index}`}>
                {columns.map(({ key }) => (
                  <td key={key} className={styles[key] || ''}>
                    {renderCell(member, key)}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className={styles.emptyState} colSpan={columns.length}>
                {emptyMessage}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );

  return (
    <main className={styles.dashboardPage}>
      <div className={styles.dashboardContainer}>
        <header className={styles.dashboardHeader}>
          <div>
            <h1>HGN Skills Summary</h1>
            <p>
              Admin dashboard for volunteer skills, team information, and management training
              interest.
            </p>
          </div>
        </header>

        {loading && <output>Loading HGN Skills Summary...</output>}

        {!loading && error && (
          <div role="alert" className={styles.emptyState}>
            {error}
          </div>
        )}

        {!loading && !error && (
          <>
            <section className={styles.summaryCards} aria-label="Dashboard summary">
              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Total Volunteers</span>
                <strong>{members.length}</strong>
              </article>

              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Teams</span>
                <strong>{teamCount}</strong>
              </article>

              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Without Team Codes</span>
                <strong>{members.filter(member => !member.teamCode).length}</strong>
              </article>

              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Management Training: Yes / Maybe</span>
                <strong>{interestedCount}</strong>
              </article>
            </section>

            <section className={styles.filtersSection}>
              <div className={styles.searchControl}>
                <label htmlFor="volunteer-search">Search all columns</label>

                <input
                  id="volunteer-search"
                  type="search"
                  placeholder="Search volunteers, teams, notes..."
                  value={searchTerm}
                  onChange={event => setSearchTerm(event.target.value)}
                />
              </div>

              <button className={styles.clearButton} type="button" onClick={clearFilters}>
                Clear filters
              </button>

              <span className={styles.resultCount}>
                Showing {filteredMembers.length} of {members.length} volunteers
              </span>
            </section>

            <section className={styles.tableSection}>
              <div className={styles.sectionHeader}>
                <h2>Volunteers with Team Codes</h2>
                <span>{membersWithTeamCode.length} volunteers</span>
              </div>

              {renderTable(membersWithTeamCode, COLUMNS, 'No volunteer records are available.')}
            </section>

            <section className={styles.tableSection}>
              <div className={styles.sectionHeader}>
                <h2>People Without Team Codes</h2>
                <span>{membersWithoutTeamCode.length} volunteers</span>
              </div>

              {renderTable(
                membersWithoutTeamCode,
                NO_TEAM_CODE_COLUMNS,
                'No volunteers without team codes were found.',
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
};

export default SkillsSummaryAdminDashboard;
