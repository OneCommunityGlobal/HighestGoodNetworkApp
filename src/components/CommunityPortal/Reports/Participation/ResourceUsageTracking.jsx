import { useId, useState } from 'react';
import styles from './ResourceUsageTracking.module.css';

const categories = ['Venue', 'Materials', 'Equipment'];
const sampleEvents = [
  'Yoga Class',
  'Community Dinner',
  'Dance Class',
  'Fitness Bootcamp',
  'Cooking Workshop',
  'Volunteer Meetup',
  'Art Workshop',
  'Film Night',
  'Open Mic',
  'Board Game Night',
  'Community Forum',
  'Music Workshop',
];
const resources = {
  Venue: ['Community Hall', 'Activity Studio', 'Meeting Room'],
  Materials: ['Yoga Mats', 'Art Supplies', 'Printed Materials'],
  Equipment: ['Projector', 'Sound System', 'Folding Chairs'],
};
const eventStatuses = ['Ongoing', 'Finished'];
const resourceStatuses = {
  Venue: ['Booked', 'Released', 'Archived'],
  Materials: ['In use', 'Returned', 'Archived'],
  Equipment: ['Lending', 'Returned', 'Archived'],
};
const pageSize = 10;
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

function makeSampleRows() {
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));

  return categories.flatMap(category =>
    sampleEvents
      .map((event, index) => {
        const date = new Date(weekStart);
        date.setDate(date.getDate() + (index % 7));
        return {
          id: `${category}-${index}`,
          category,
          event,
          date,
          period: 'This Week',
          duration: index % 2 === 0 ? '01:30:00' : '02:00:00',
          eventStatus: eventStatuses[index % eventStatuses.length],
          resource: resources[category][index % resources[category].length],
          status: resourceStatuses[category][index % resourceStatuses[category].length],
        };
      })
      .flatMap(row => {
        const previousDate = new Date(row.date);
        previousDate.setDate(previousDate.getDate() - 7);
        return [row, { ...row, id: `${row.id}-previous`, date: previousDate, period: 'Last Week' }];
      }),
  );
}

export default function ResourceUsageTracking({ darkMode }) {
  const id = useId();
  const [sampleRows] = useState(makeSampleRows);
  const [category, setCategory] = useState('Equipment');
  const [period, setPeriod] = useState('This Week');
  const [search, setSearch] = useState('');
  const [eventStatus, setEventStatus] = useState('');
  const [status, setStatus] = useState('');
  const [ascending, setAscending] = useState(true);
  const [page, setPage] = useState(1);
  const query = search.trim().toLowerCase();
  const matchingRows = sampleRows
    .filter(
      row =>
        row.category === category &&
        (period === 'All Time' || row.period === period) &&
        (!eventStatus || row.eventStatus === eventStatus) &&
        (!status || row.status === status) &&
        [row.event, row.resource].some(value => value.toLowerCase().includes(query)),
    )
    .sort((left, right) => (ascending ? left.date - right.date : right.date - left.date));
  const totalPages = Math.ceil(matchingRows.length / pageSize);
  const firstRow = (page - 1) * pageSize;

  function updateFilter(setFilter, value) {
    setFilter(value);
    setPage(1);
  }

  return (
    <section className={`${styles.section} ${darkMode ? styles.dark : ''}`} aria-labelledby={id}>
      <div className={styles.header}>
        <div>
          <h3 id={id}>Resources usage tracking</h3>
          <p>Showing sample data</p>
        </div>
        <select
          aria-label="Resource usage date range"
          value={period}
          onChange={event => updateFilter(setPeriod, event.target.value)}
        >
          <option>This Week</option>
          <option>Last Week</option>
          <option>All Time</option>
        </select>
      </div>
      <div className={styles.categories} role="group" aria-label="Resource category">
        {categories.map(option => (
          <button
            key={option}
            type="button"
            aria-pressed={category === option}
            onClick={() => {
              updateFilter(setCategory, option);
              setStatus('');
            }}
          >
            {option}
          </button>
        ))}
      </div>
      <div className={styles.search}>
        <input
          type="search"
          aria-label="Search by event or resource name"
          placeholder="Search by event or resource name"
          value={search}
          onChange={event => updateFilter(setSearch, event.target.value)}
        />
      </div>
      {/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- Allow keyboard scrolling of the table. */}
      <div
        className={styles.tableWrapper}
        role="region"
        aria-label="Resource usage results"
        tabIndex={0}
      >
        <table className={styles.table} aria-labelledby={id}>
          <thead>
            <tr>
              <th scope="col">Event</th>
              <th scope="col" aria-sort={ascending ? 'ascending' : 'descending'}>
                <button type="button" onClick={() => updateFilter(setAscending, !ascending)}>
                  Date <span aria-hidden="true">{ascending ? '↑' : '↓'}</span>
                </button>
              </th>
              <th scope="col">Duration</th>
              <th scope="col">
                <select
                  aria-label="Filter by event status"
                  value={eventStatus}
                  onChange={event => updateFilter(setEventStatus, event.target.value)}
                >
                  <option value="">Event status</option>
                  {eventStatuses.map(option => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </th>
              <th scope="col">{category}</th>
              <th scope="col">
                <select
                  aria-label="Filter by resource status"
                  value={status}
                  onChange={event => updateFilter(setStatus, event.target.value)}
                >
                  <option value="">Status</option>
                  {resourceStatuses[category].map(option => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </th>
            </tr>
          </thead>
          <tbody>
            {matchingRows.slice(firstRow, firstRow + pageSize).map(row => (
              <tr key={row.id}>
                <th scope="row">{row.event}</th>
                <td>{dateFormat.format(row.date)}</td>
                <td>{row.duration}</td>
                <td>
                  <span className={styles.badge} data-status={row.eventStatus}>
                    {row.eventStatus}
                  </span>
                </td>
                <td>{row.resource}</td>
                <td>
                  <span className={styles.badge} data-status={row.status}>
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
            {matchingRows.length === 0 && (
              <tr>
                <td colSpan={6}>No resource usage records match your filters.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {/* eslint-enable jsx-a11y/no-noninteractive-tabindex */}
      {totalPages > 1 && (
        <nav className={styles.pagination} aria-label="Resource usage pages">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            ‹
          </button>
          {Array.from({ length: totalPages }, (_, index) => index + 1).map(number => (
            <button
              key={number}
              type="button"
              aria-label={`Page ${number}`}
              aria-current={page === number ? 'page' : undefined}
              onClick={() => setPage(number)}
            >
              {number}
            </button>
          ))}
          <button
            type="button"
            aria-label="Next page"
            disabled={page === totalPages}
            onClick={() => setPage(page + 1)}
          >
            ›
          </button>
        </nav>
      )}
    </section>
  );
}
