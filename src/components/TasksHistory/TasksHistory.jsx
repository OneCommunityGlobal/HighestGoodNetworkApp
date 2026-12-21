import React, { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation } from 'react-router-dom';
import { Button, Container, Table } from 'reactstrap';
import axios from 'axios';
import moment from 'moment';
import { ENDPOINTS } from '~/utils/URL';
import styles from './TasksHistory.module.css';

const PAGE_SIZE = 50;

const formatDate = value => (value ? moment(value).format('MMM D, YYYY') : 'N/A');
const formatDateTime = value => (value ? moment(value).format('MMM D, YYYY h:mm A') : 'N/A');
const formatHours = value => (Number.isFinite(Number(value)) ? Number(value).toFixed(2) : '0.00');
const toTime = value => (value ? new Date(value).getTime() : 0);

/**
 * Every column has `text` (shown and filtered on) and an optional `sortValue`.
 * "Resolved/Deleted On" and "Resolved/Deleted By" sit right after the task name.
 */
export const COLUMNS = [
  {
    key: 'num',
    label: '#',
    text: row => row.task?.num ?? '',
    sortValue: row => row.task?.num ?? '',
  },
  {
    key: 'taskName',
    label: 'Task Name',
    text: row => row.task?.taskName ?? 'Task no longer exists',
    render: (row, { darkMode }) =>
      row.task?.taskName ? (
        <Link
          to={`/wbs/tasks/${row.task._id}`}
          className={darkMode ? styles.taskLinkDark : undefined}
        >
          {row.task.taskName}
        </Link>
      ) : (
        <span className="text-muted">Task no longer exists</span>
      ),
  },
  {
    key: 'actionAt',
    label: 'Resolved / Deleted On',
    text: row => formatDateTime(row.actionAt),
    sortValue: row => toTime(row.actionAt),
  },
  {
    key: 'actionBy',
    label: 'Resolved / Deleted By',
    text: row => row.actionBy?.name ?? 'Not recorded',
    render: row =>
      row.actionBy?.name ?? (
        <span className="text-muted" title="Resolved before resolutions were tracked">
          Not recorded
        </span>
      ),
  },
  {
    key: 'action',
    label: 'Action',
    text: row => row.action,
    render: row => (
      <span className={row.action === 'Resolved' ? styles.resolvedBadge : styles.deletedBadge}>
        {row.action}
      </span>
    ),
  },
  { key: 'member', label: 'Member', text: row => row.member?.name ?? '' },
  { key: 'priority', label: 'Priority', text: row => row.task?.priority ?? '' },
  {
    key: 'resources',
    label: 'Resources',
    text: row => (row.task?.resources ?? []).map(r => r.name).join(', '),
  },
  {
    key: 'isAssigned',
    label: 'Assigned',
    text: row => {
      if (row.task?.isAssigned === undefined) return '';
      return row.task.isAssigned ? 'Yes' : 'No';
    },
  },
  { key: 'status', label: 'Status', text: row => row.task?.status ?? '' },
  ...[
    ['hoursBest', 'Hours-Best'],
    ['hoursWorst', 'Hours-Worst'],
    ['hoursMost', 'Hours-Most'],
    ['estimatedHours', 'Estimated Hours'],
    ['hoursLogged', 'Hours-Logged'],
  ].map(([key, label]) => ({
    key,
    label,
    text: row => (row.task?.[key] === undefined ? '' : formatHours(row.task[key])),
    sortValue: row => Number(row.task?.[key]) || 0,
  })),
  {
    key: 'startedDatetime',
    label: 'Start Date',
    text: row => (row.task?.startedDatetime ? formatDate(row.task.startedDatetime) : ''),
    sortValue: row => toTime(row.task?.startedDatetime),
  },
  {
    key: 'dueDatetime',
    label: 'Due Date',
    text: row => (row.task?.dueDatetime ? formatDate(row.task.dueDatetime) : ''),
    sortValue: row => toTime(row.task?.dueDatetime),
  },
  {
    key: 'links',
    label: 'Links',
    text: row => (row.task?.links ?? []).join(' '),
    render: row => (
      <div className={styles.links}>
        {(row.task?.links ?? []).map(link => (
          <a key={link} href={link} target="_blank" rel="noopener noreferrer">
            {link}
          </a>
        ))}
      </div>
    ),
  },
  {
    key: 'details',
    label: 'Details',
    text: row =>
      [row.task?.whyInfo, row.task?.intentInfo, row.task?.endstateInfo].filter(Boolean).join(' '),
    render: (row, { isExpanded, toggleDetails }) =>
      row.task?.whyInfo || row.task?.intentInfo || row.task?.endstateInfo ? (
        <Button
          size="sm"
          color="link"
          aria-expanded={isExpanded}
          aria-label={`${isExpanded ? 'Hide' : 'Show'} details for ${row.task.taskName}`}
          onClick={toggleDetails}
        >
          {isExpanded ? 'Hide' : 'View'}
        </Button>
      ) : (
        ''
      ),
  },
];

const rowKey = (row, index) =>
  `${row.action}-${row.task?._id}-${row.member?.userId}-${toTime(row.actionAt)}-${index}`;

function TasksHistory() {
  const darkMode = useSelector(state => state.theme?.darkMode);
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const startDate = params.get('startDate') || '';
  const endDate = params.get('endDate') || '';

  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({});
  const [sort, setSort] = useState({ key: 'actionAt', direction: 'desc' });
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState(new Set());

  useEffect(() => {
    let isMounted = true;

    const load = async () => {
      try {
        setLoading(true);
        setError('');
        const response = await axios.get(ENDPOINTS.TASKS_HISTORY(startDate, endDate));
        if (isMounted) setRows(Array.isArray(response.data?.history) ? response.data.history : []);
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.error || 'Unable to load the tasks history.');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void load();
    return () => {
      isMounted = false;
    };
  }, [startDate, endDate]);

  const visibleRows = useMemo(() => {
    const activeFilters = COLUMNS.map(column => [
      column,
      (filters[column.key] || '').trim().toLowerCase(),
    ]).filter(([, value]) => value);

    const filtered = rows.filter(row =>
      activeFilters.every(([column, value]) =>
        String(column.text(row))
          .toLowerCase()
          .includes(value),
      ),
    );

    const column = COLUMNS.find(c => c.key === sort.key) || COLUMNS[2];
    const valueOf = column.sortValue || (row => String(column.text(row)).toLowerCase());
    const direction = sort.direction === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      const left = valueOf(a);
      const right = valueOf(b);
      if (left < right) return -1 * direction;
      if (left > right) return 1 * direction;
      return 0;
    });
  }, [rows, filters, sort]);

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = visibleRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const updateFilter = (key, value) => {
    setFilters(current => ({ ...current, [key]: value }));
    setPage(1);
  };

  const toggleSort = key => {
    setSort(current =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'actionAt' ? 'desc' : 'asc' },
    );
  };

  const toggleDetails = key => {
    setExpanded(current => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const resolvedCount = visibleRows.filter(row => row.action === 'Resolved').length;

  return (
    <Container fluid className={`${styles.page} ${darkMode ? styles.pageDark : ''}`}>
      <h2 className={styles.title}>Tasks History</h2>
      <p className={styles.subtitle}>
        Tasks resolved with the green check (✓) or deleted with the red X on Dashboard &gt; Tasks.
      </p>

      {(startDate || endDate) && (
        <p className={styles.range}>
          Showing {formatDate(startDate)} – {formatDate(endDate)}.{' '}
          <Link to="/taskshistory" className={darkMode ? styles.taskLinkDark : undefined}>
            Show all dates
          </Link>
        </p>
      )}

      {loading && <output>Loading tasks history...</output>}
      {!loading && error && (
        <div role="alert" className="text-danger">
          {error}
        </div>
      )}

      {!loading && !error && (
        <>
          <div className={styles.toolbar}>
            <span>
              {visibleRows.length} of {rows.length} entries · {resolvedCount} resolved ·{' '}
              {visibleRows.length - resolvedCount} deleted
            </span>
            <Button size="sm" outline color="secondary" onClick={() => setFilters({})}>
              Clear filters
            </Button>
          </div>

          <div className={styles.tableWrapper}>
            <Table
              hover
              size="sm"
              className={`${styles.table} ${darkMode ? styles.tableDark : ''}`}
            >
              <thead>
                <tr>
                  {COLUMNS.map(column => {
                    const isSorted = sort.key === column.key;
                    let ariaSort = 'none';
                    if (isSorted) ariaSort = sort.direction === 'asc' ? 'ascending' : 'descending';
                    return (
                      <th key={column.key} scope="col" aria-sort={ariaSort}>
                        <button
                          type="button"
                          className={styles.sortButton}
                          onClick={() => toggleSort(column.key)}
                        >
                          {column.label}
                          {isSorted && (sort.direction === 'asc' ? ' ▲' : ' ▼')}
                        </button>
                      </th>
                    );
                  })}
                </tr>
                <tr>
                  {COLUMNS.map(column => (
                    <th key={`${column.key}-filter`}>
                      <input
                        type="text"
                        className={styles.filterInput}
                        aria-label={`Filter by ${column.label}`}
                        placeholder="Filter..."
                        value={filters[column.key] || ''}
                        onChange={event => updateFilter(column.key, event.target.value)}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageRows.length === 0 && (
                  <tr>
                    <td colSpan={COLUMNS.length} className={styles.empty}>
                      No resolved or deleted tasks found.
                    </td>
                  </tr>
                )}
                {pageRows.map((row, index) => {
                  const key = rowKey(row, index);
                  const isExpanded = expanded.has(key);
                  return (
                    <React.Fragment key={key}>
                      <tr>
                        {COLUMNS.map(column => (
                          <td key={column.key} className={styles[column.key]}>
                            {column.render
                              ? column.render(row, {
                                  darkMode,
                                  isExpanded,
                                  toggleDetails: () => toggleDetails(key),
                                })
                              : column.text(row)}
                          </td>
                        ))}
                      </tr>
                      {isExpanded && (
                        <tr className={styles.detailsRow}>
                          <td colSpan={COLUMNS.length}>
                            <dl className={styles.details}>
                              <dt>Why this task is important</dt>
                              <dd>{row.task?.whyInfo || '—'}</dd>
                              <dt>Design intent</dt>
                              <dd>{row.task?.intentInfo || '—'}</dd>
                              <dt>End state</dt>
                              <dd>{row.task?.endstateInfo || '—'}</dd>
                            </dl>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </Table>
          </div>

          {pageCount > 1 && (
            <nav className={styles.pagination} aria-label="Tasks history pages">
              <Button
                size="sm"
                outline
                disabled={currentPage === 1}
                onClick={() => setPage(currentPage - 1)}
              >
                Previous
              </Button>
              <span>
                Page {currentPage} of {pageCount}
              </span>
              <Button
                size="sm"
                outline
                disabled={currentPage === pageCount}
                onClick={() => setPage(currentPage + 1)}
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}
    </Container>
  );
}

export default TasksHistory;
