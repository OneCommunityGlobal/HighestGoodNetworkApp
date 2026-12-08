import React, { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useSelector } from 'react-redux';
import { ENDPOINTS } from '~/utils/URL';
import styles from './SkillsSummaryAdminDashboard.module.css';

const COLUMNS = [
  { key: 'name', label: 'Volunteer Name' },
  { key: 'email', label: 'Email' },
  { key: 'role', label: 'Team Role' },
  { key: 'trainingInterest', label: 'Management Training' },
  { key: 'joiningDate', label: 'Joining Date' },
  { key: 'teamCode', label: 'Team Code' },
  { key: 'teamMemberCount', label: 'Team Members' },
  { key: 'teamNotes', label: 'Team Notes' },
  { key: 'callAvailability', label: 'Call Availability' },
  { key: 'callAvailabilityNotes', label: 'Call Availability Notes' },
  { key: 'callTime', label: 'Call Time' },
];

const formatAvailability = availability => {
  if (!availability) return '';

  if (typeof availability === 'string') return availability;

  if (typeof availability === 'object') {
    return Object.entries(availability)
      .map(([key, value]) => {
        if (Array.isArray(value)) {
          return `${key}: ${value.join(', ')}`;
        }

        if (value && typeof value === 'object') {
          return `${key}: ${JSON.stringify(value)}`;
        }

        return `${key}: ${value}`;
      })
      .join('; ');
  }

  return String(availability);
};

const formatCallTime = callTime => {
  if (!callTime) return '';

  if (typeof callTime === 'string') return callTime;

  const { day, startTime, endTime, timezone } = callTime;

  if (!day && !startTime && !endTime) return '';

  return [day, startTime && endTime ? `${startTime}–${endTime}` : startTime || endTime, timezone]
    .filter(Boolean)
    .join(' ');
};

const normalizeMember = member => {
  const teamCounts = Array.isArray(member.teamMemberCounts) ? member.teamMemberCounts : [];

  const teams = Array.isArray(member.teams) ? member.teams : [];

  const teamMemberCount = teams.length
    ? teams
        .map(team => {
          const matchingCount = teamCounts.find(
            item => String(item.teamId) === String(team.teamId),
          );

          const count = matchingCount?.count ?? team.memberCount;

          return count !== undefined
            ? `${team.teamName || team.teamId}: ${count}`
            : team.teamName || team.teamId;
        })
        .join('; ')
    : '';

  return {
    ...member,
    role: member.teamRole || '',
    trainingInterest: member.managementInterest || '',
    teamMemberCount,
    callAvailability: formatAvailability(member.availability),
    callAvailabilityNotes: member.callAvailabilityNotes || '',
    callTimeData:
      typeof member.callTime === 'object' && member.callTime
        ? member.callTime
        : member.callTimeData || {},
    callTime: formatCallTime(member.callTime),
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
    const roleDifference = getRolePriority(a.role) - getRolePriority(b.role);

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

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [columnFilters, setColumnFilters] = useState({});
  const [savingMemberId, setSavingMemberId] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState('');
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

        const response = await axios.get(ENDPOINTS.HGN_SKILLS_SUMMARY, {
          data: {
            requestor: {
              requestorId: authUser.userid,
            },
          },
        });

        if (!Array.isArray(response.data?.members)) {
          throw new Error('Invalid dashboard response format.');
        }

        if (isMounted) {
          setMembers(response.data.members.map(normalizeMember));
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

    fetchSkillsSummary();

    return () => {
      isMounted = false;
    };
  }, [authUser?.userid]);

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

  const membersWithTeamCode = filteredMembers.filter(
    member => String(member.teamCode || '').trim() !== '',
  );

  const membersWithoutTeamCode = filteredMembers.filter(
    member => String(member.teamCode || '').trim() === '',
  );

  const teamCount = new Set(
    members.map(member => String(member.teamCode || '').trim()).filter(Boolean),
  ).size;

  const interestedCount = members.filter(member => {
    const interest = String(member.trainingInterest || '').toLowerCase();

    return interest === 'yes' || interest === 'maybe';
  }).length;

  const handleMemberFieldUpdate = async (member, field, value) => {
    if (!member.userId) {
      setSaveError('Unable to identify this volunteer.');
      return false;
    }

    try {
      setSavingMemberId(member.userId);
      setSaveError('');
      setSaveSuccess('');

      await axios.patch(ENDPOINTS.HGN_SKILLS_SUMMARY_UPDATE(member.userId), {
        requestor: {
          requestorId: authUser.userid,
        },
        [field]: value,
      });

      setMembers(currentMembers =>
        currentMembers.map(currentMember =>
          currentMember.userId === member.userId
            ? normalizeMember({
                ...currentMember,
                [field]: value,
                ...(field === 'callTime' ? { callTimeData: value } : {}),
              })
            : currentMember,
        ),
      );

      setSaveSuccess('Changes saved successfully.');
      return true;
    } catch (requestError) {
      setSaveError(
        requestError.response?.data?.error || 'Unable to save changes. Please try again.',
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

  const renderCell = (member, key) => {
    const value = getValue(member, key);

    // Team role badges
    // Editable team role
    if (key === 'role') {
      return (
        <select
          aria-label={`Team role for ${member.name}`}
          value={member.role || ''}
          disabled={savingMemberId === member.userId}
          onChange={event => handleMemberFieldUpdate(member, 'teamRole', event.target.value)}
        >
          <option value="">Select role</option>
          <option value="Manager">Manager</option>
          <option value="Assistant Manager">Assistant Manager</option>
          <option value="Volunteer">Volunteer</option>
        </select>
      );
    }

    // Management training badges
    if (key === 'trainingInterest') {
      const normalizedValue = value.toLowerCase();

      let badgeClass = styles.neutralBadge;

      if (normalizedValue === 'yes') {
        badgeClass = styles.yesBadge;
      } else if (normalizedValue === 'maybe') {
        badgeClass = styles.maybeBadge;
      } else if (normalizedValue === 'no') {
        badgeClass = styles.noBadge;
      }

      return <span className={badgeClass}>{value}</span>;
    }

    // Formatted joining date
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

    // Compact long-text columns
    // Editable team notes
    // Editable team notes
    if (key === 'teamNotes') {
      return (
        <textarea
          aria-label={`Team notes for ${member.name}`}
          defaultValue={member.teamNotes || ''}
          placeholder="Add team notes..."
          rows={2}
          disabled={savingMemberId === member.userId}
          onBlur={event => {
            const newValue = event.target.value.trim();

            if (newValue !== (member.teamNotes || '')) {
              handleMemberFieldUpdate(member, 'teamNotes', newValue);
            }
          }}
        />
      );
    }

    // Editable call availability notes
    if (key === 'callAvailabilityNotes') {
      return (
        <textarea
          aria-label={`Call availability notes for ${member.name}`}
          defaultValue={member.callAvailabilityNotes || ''}
          placeholder="Add availability notes..."
          rows={2}
          disabled={savingMemberId === member.userId}
          onBlur={event => {
            const newValue = event.target.value.trim();

            if (newValue !== (member.callAvailabilityNotes || '')) {
              handleMemberFieldUpdate(member, 'callAvailabilityNotes', newValue);
            }
          }}
        />
      );
    }

    // Compact long-text columns
    if (['teamMemberCount', 'callAvailability'].includes(key) && value !== '—') {
      return (
        <span className={styles.truncatedCell} title={value}>
          {value}
        </span>
      );
    }

    // Editable call time
    if (key === 'callTime') {
      const isEditing = editingCallTime?.userId === member.userId;
      const callTime = member.callTimeData || {};

      if (!isEditing) {
        return (
          <div className={styles.callTimeEditor}>
            <span>{value}</span>
            <button
              type="button"
              disabled={savingMemberId === member.userId}
              onClick={() =>
                setEditingCallTime({
                  userId: member.userId,
                  day: callTime.day || '',
                  startTime: callTime.startTime || '',
                  endTime: callTime.endTime || '',
                  timezone: callTime.timezone || 'PT',
                })
              }
            >
              Edit
            </button>
          </div>
        );
      }

      return (
        <div className={styles.callTimeEditor}>
          <select
            aria-label={`Call day for ${member.name}`}
            value={editingCallTime.day}
            onChange={event =>
              setEditingCallTime(current => ({ ...current, day: event.target.value }))
            }
          >
            <option value="">Select day</option>
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
              day => (
                <option key={day} value={day}>
                  {day}
                </option>
              ),
            )}
          </select>

          <label>
            Start
            <input
              type="time"
              value={editingCallTime.startTime}
              onChange={event =>
                setEditingCallTime(current => ({ ...current, startTime: event.target.value }))
              }
            />
          </label>

          <label>
            End
            <input
              type="time"
              value={editingCallTime.endTime}
              onChange={event =>
                setEditingCallTime(current => ({ ...current, endTime: event.target.value }))
              }
            />
          </label>

          <label>
            Timezone
            <input
              type="text"
              value={editingCallTime.timezone}
              onChange={event =>
                setEditingCallTime(current => ({ ...current, timezone: event.target.value }))
              }
              placeholder="PT"
            />
          </label>

          <button
            type="button"
            disabled={savingMemberId === member.userId}
            onClick={async () => {
              const saved = await handleMemberFieldUpdate(member, 'callTime', {
                day: editingCallTime.day,
                startTime: editingCallTime.startTime,
                endTime: editingCallTime.endTime,
                timezone: editingCallTime.timezone,
              });
              if (saved) setEditingCallTime(null);
            }}
          >
            Save
          </button>

          <button type="button" onClick={() => setEditingCallTime(null)}>
            Cancel
          </button>
        </div>
      );
    }

    // Email formatting
    if (key === 'email') {
      return <span className={styles.emailCell}>{value}</span>;
    }

    return value;
  };

  const renderTable = (data, emptyMessage) => (
    <div className={styles.tableWrapper}>
      <table className={styles.volunteerTable}>
        <thead>
          <tr>
            {COLUMNS.map(({ key, label }) => (
              <th key={key} scope="col">
                {label}
              </th>
            ))}
          </tr>

          <tr className={styles.filterRow}>
            {COLUMNS.map(({ key, label }) => (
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
                {COLUMNS.map(({ key }) => (
                  <td key={key} className={styles[key] || ''}>
                    {renderCell(member, key)}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td className={styles.emptyState} colSpan={COLUMNS.length}>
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

        {loading ? (
          <p role="status">Loading HGN Skills Summary...</p>
        ) : error ? (
          <div role="alert" className={styles.emptyState}>
            {error}
          </div>
        ) : (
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
                <strong>
                  {members.filter(member => !String(member.teamCode || '').trim()).length}
                </strong>
              </article>

              <article className={styles.summaryCard}>
                <span className={styles.summaryLabel}>Management Training: Yes / Maybe</span>
                <strong>{interestedCount}</strong>
              </article>
            </section>

            {saveError && <p role="alert">{saveError}</p>}
            {saveSuccess && <p role="status">{saveSuccess}</p>}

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

              {renderTable(membersWithTeamCode, 'No volunteer records are available.')}
            </section>

            <section className={styles.tableSection}>
              <div className={styles.sectionHeader}>
                <h2>People Without Team Codes</h2>
                <span>{membersWithoutTeamCode.length} volunteers</span>
              </div>

              {renderTable(membersWithoutTeamCode, 'No volunteers without team codes were found.')}
            </section>
          </>
        )}
      </div>
    </main>
  );
};

export default SkillsSummaryAdminDashboard;
