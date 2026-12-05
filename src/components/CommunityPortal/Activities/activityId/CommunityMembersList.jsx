import { forwardRef, useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Pagination, PaginationItem, PaginationLink, Spinner } from 'reactstrap';
import StatusBadge from './StatusBadge';
import styles from './CommunityMembersList.module.css';
import { DEFAULT_MEMBER_AVATAR } from '../../../../actions/communityPortal/activities/activityId/MembersListActions';

export const MEMBERS_PER_PAGE = 10;
const MAX_VISIBLE_PAGES = 5;

const handleAvatarError = e => {
  if (!e.currentTarget.src.endsWith(DEFAULT_MEMBER_AVATAR)) {
    e.currentTarget.src = DEFAULT_MEMBER_AVATAR;
  }
};

const getVisiblePages = (currentPage, totalPages) => {
  const half = Math.floor(MAX_VISIBLE_PAGES / 2);
  let start = Math.max(1, currentPage - half);
  const end = Math.min(totalPages, start + MAX_VISIBLE_PAGES - 1);
  start = Math.max(1, end - MAX_VISIBLE_PAGES + 1);
  return Array.from({ length: end - start + 1 }, (_, i) => start + i);
};

function MemberIdentity({ member }) {
  const content = (
    <>
      <img
        src={member.avatar || DEFAULT_MEMBER_AVATAR}
        alt={`${member.name}'s avatar`}
        className={styles.memberAvatar}
        onError={handleAvatarError}
      />
      <span className={styles.memberName}>{member.name}</span>
    </>
  );

  if (!member.userId) {
    return <span className={styles.memberIdentity}>{content}</span>;
  }

  return (
    <Link
      to={`/userprofile/${member.userId}`}
      className={`${styles.memberIdentity} ${styles.memberLink}`}
      aria-label={`View ${member.name}'s profile`}
    >
      {content}
    </Link>
  );
}

const CommunityMembersList = forwardRef(function CommunityMembersList(_props, ref) {
  const darkMode = useSelector(state => state.theme.darkMode);
  const { loading, members, error, event } = useSelector(state => state.membersList);

  const [sortBy, setSortBy] = useState('name-asc');
  const [currentPage, setCurrentPage] = useState(1);

  const sortedMembers = useMemo(() => {
    const list = [...(members || [])];
    list.sort((a, b) => {
      // Organizers are always listed first.
      if (a.role !== b.role) {
        if (a.role === 'Organizer') return -1;
        if (b.role === 'Organizer') return 1;
      }
      const cmp = a.name.toLowerCase().localeCompare(b.name.toLowerCase());
      return sortBy === 'name-desc' ? -cmp : cmp;
    });
    return list;
  }, [members, sortBy]);

  const totalPages = Math.max(1, Math.ceil(sortedMembers.length / MEMBERS_PER_PAGE));

  // Reset to the first page when the list or sort order changes.
  useEffect(() => {
    setCurrentPage(1);
  }, [members, sortBy]);

  const safePage = Math.min(Math.max(1, currentPage), totalPages);
  const pageStart = (safePage - 1) * MEMBERS_PER_PAGE;
  const pageMembers = sortedMembers.slice(pageStart, pageStart + MEMBERS_PER_PAGE);

  const goToPage = page => {
    if (page < 1 || page > totalPages || page === safePage) return;
    setCurrentPage(page);
  };

  const renderBody = () => {
    if (loading) {
      return (
        <div className={styles.stateMessage} role="status">
          <Spinner size="sm" role="presentation" aria-hidden="true" />{' '}
          <span>Loading community members...</span>
        </div>
      );
    }

    if (error) {
      return (
        <div className={`${styles.stateMessage} ${styles.errorMessage}`} role="alert">
          Unable to load community members: {error}
        </div>
      );
    }

    if (sortedMembers.length === 0) {
      return (
        <div className={styles.stateMessage}>No community members have joined this event yet.</div>
      );
    }

    return (
      <>
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Member</th>
                <th scope="col">Role</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {pageMembers.map(member => (
                <tr key={member.key}>
                  <td>
                    <MemberIdentity member={member} />
                  </td>
                  <td>{member.role}</td>
                  <td>
                    <StatusBadge status={member.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <nav className={styles.paginationRow} aria-label="Community members pages">
            <span className={styles.pageSummary}>
              Showing {pageStart + 1}–{pageStart + pageMembers.length} of {sortedMembers.length}
            </span>
            <Pagination className={darkMode ? 'pagination-dark' : ''} listClassName="mb-0">
              <PaginationItem disabled={safePage === 1}>
                <PaginationLink
                  previous
                  tag="button"
                  disabled={safePage === 1}
                  onClick={() => goToPage(safePage - 1)}
                >
                  Previous
                </PaginationLink>
              </PaginationItem>
              {getVisiblePages(safePage, totalPages).map(page => (
                <PaginationItem key={`members-page-${page}`} active={page === safePage}>
                  <PaginationLink
                    tag="button"
                    onClick={() => goToPage(page)}
                    aria-current={page === safePage ? 'page' : undefined}
                  >
                    {page}
                  </PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem disabled={safePage === totalPages}>
                <PaginationLink
                  next
                  tag="button"
                  disabled={safePage === totalPages}
                  onClick={() => goToPage(safePage + 1)}
                >
                  Next
                </PaginationLink>
              </PaginationItem>
            </Pagination>
          </nav>
        )}
      </>
    );
  };

  return (
    <section
      ref={ref}
      aria-labelledby="community-members-title"
      className={`${styles.membersListContainer} ${darkMode ? styles.membersListDarkMode : ''}`}
    >
      <div className={styles.headerRow}>
        <div>
          <h2 id="community-members-title" className={styles.title}>
            Community Members
          </h2>
          {!loading && !error && event && (
            <p className={styles.subtitle}>
              {sortedMembers.length} registered
              {event.maxAttendees ? ` · capacity ${event.maxAttendees}` : ''}
              {event.waitlistCount > 0 ? ` · ${event.waitlistCount} on waitlist` : ''}
            </p>
          )}
        </div>

        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
          className={styles.select}
          aria-label="Sort community members"
        >
          <option value="name-asc">Name A–Z</option>
          <option value="name-desc">Name Z–A</option>
        </select>
      </div>

      {renderBody()}
    </section>
  );
});

export default CommunityMembersList;
