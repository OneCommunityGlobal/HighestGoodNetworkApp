import { useState, useEffect } from 'react';
import { Button, Input, Table, Badge, Spinner } from 'reactstrap';
import { toast } from 'react-toastify';
import styles from './PMResourceDashboard.module.css';
import useTableOverflow from './useTableOverflow';
import {
  getPMResourceRequests,
  updatePMResourceRequestStatus,
} from '../../services/resourceRequestService';

const normalizeRequest = request => ({
  id: request._id,
  teacherName: request.educator_id
    ? `${request.educator_id.firstName} ${request.educator_id.lastName}`
    : 'Unknown',
  teacherEmail: request.educator_id?.email || '',
  title: request.request_title,
  details: request.request_details,
  requestDate: request.createdAt,
  status: request.status,
});

/**
 * ResourceRequestsTab - Displays teacher resource requests with approve/deny controls
 */
function ResourceRequestsTab({ darkMode }) {
  const [requests, setRequests] = useState([]);
  const [filteredRequests, setFilteredRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'all',
    teacherName: '',
    searchTerm: '',
  });
  const {
    tableContainerRef,
    topScrollbarRef,
    tableOverflow,
    handleScrollbarTrackPointerDown,
    handleScrollbarThumbPointerDown,
    handleScrollbarThumbPointerMove,
    handleScrollbarThumbPointerUp,
    handleScrollbarKeyDown,
  } = useTableOverflow(filteredRequests);

  const formatDateOnly = dateString => new Date(dateString).toLocaleDateString();

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const data = await getPMResourceRequests();
      const normalized = (data || []).map(normalizeRequest);
      setRequests(normalized);
      setFilteredRequests(normalized);
    } catch (err) {
      toast.error(err.message || 'Failed to load resource requests');
    }
    setLoading(false);
  };

  useEffect(() => {
    // fetchRequests already catches and toasts its own errors internally, so this never
    // rejects - intentionally not awaited, a React effect callback can't be async itself.
    void fetchRequests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Apply filters
  useEffect(() => {
    let filtered = [...requests];

    // Filter by status
    if (filters.status !== 'all') {
      filtered = filtered.filter(req => req.status === filters.status);
    }

    // Filter by teacher name
    if (filters.teacherName.trim()) {
      const teacherNameFilter = filters.teacherName.trim().toLowerCase();
      filtered = filtered.filter(req => req.teacherName.toLowerCase().includes(teacherNameFilter));
    }

    // Filter by search term
    if (filters.searchTerm.trim()) {
      const searchLower = filters.searchTerm.trim().toLowerCase();
      filtered = filtered.filter(
        req =>
          req.teacherName.toLowerCase().includes(searchLower) ||
          req.title.toLowerCase().includes(searchLower) ||
          req.details.toLowerCase().includes(searchLower),
      );
    }

    setFilteredRequests(filtered);
  }, [filters, requests]);

  const updateStatus = async (requestId, status) => {
    const previousRequests = requests;
    setRequests(prev => prev.map(req => (req.id === requestId ? { ...req, status } : req)));
    try {
      await updatePMResourceRequestStatus(requestId, status);
    } catch (err) {
      setRequests(previousRequests);
      toast.error(err.message || 'Failed to update resource request');
    }
  };

  const handleApprove = requestId => updateStatus(requestId, 'approved');

  const handleDeny = requestId => updateStatus(requestId, 'denied');

  const getStatusBadge = status => {
    const statusColors = {
      pending: 'warning',
      approved: 'success',
      denied: 'danger',
    };
    return (
      <Badge color={statusColors[status] || 'secondary'} className={styles.statusBadge}>
        {status.toUpperCase()}
      </Badge>
    );
  };

  if (loading) {
    return (
      <div className={styles.loadingContainer}>
        <Spinner color="primary" />
        <p>Loading resource requests...</p>
      </div>
    );
  }

  return (
    <div className={styles.tabPanel}>
      {/* Filters */}
      <div className={styles.filtersContainer}>
        <div className={styles.filterRow}>
          <div className={styles.filterItem}>
            <label className={styles.filterLabel} htmlFor="request-status-filter">
              Status:
            </label>
            <Input
              id="request-status-filter"
              type="select"
              value={filters.status}
              onChange={e => setFilters({ ...filters, status: e.target.value })}
              className={styles.filterInput}
            >
              <option value="all">All Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="denied">Denied</option>
            </Input>
          </div>

          <div className={styles.filterItem}>
            <label className={styles.filterLabel} htmlFor="request-teacher-filter">
              Teacher Name:
            </label>
            <Input
              id="request-teacher-filter"
              type="text"
              placeholder="Search by Teacher Name"
              value={filters.teacherName}
              onChange={e => setFilters({ ...filters, teacherName: e.target.value })}
              className={styles.filterInput}
            />
          </div>

          <div className={styles.filterItem}>
            <label className={styles.filterLabel} htmlFor="request-search-filter">
              Search:
            </label>
            <Input
              id="request-search-filter"
              type="text"
              placeholder="Search requests..."
              value={filters.searchTerm}
              onChange={e => setFilters({ ...filters, searchTerm: e.target.value })}
              className={styles.filterInput}
            />
          </div>

          <Button
            color="secondary"
            onClick={() => setFilters({ status: 'all', teacherName: '', searchTerm: '' })}
            className={styles.clearFiltersBtn}
          >
            Clear Filters
          </Button>
        </div>
      </div>

      {/* Results Count */}
      <div className={styles.resultsInfo}>
        <p>
          Showing <strong>{filteredRequests.length}</strong> of <strong>{requests.length}</strong>{' '}
          requests
        </p>
      </div>

      {/* Requests Table */}
      <div
        className={`${styles.tableOverflowWrapper} ${
          tableOverflow.showFade ? styles.tableOverflowWrapperWithFade : ''
        }`}
      >
        {tableOverflow.hasOverflow && (
          <div
            className={styles.tableTopScrollbar}
            ref={topScrollbarRef}
            role="scrollbar"
            aria-label="Resource requests table horizontal scroll"
            aria-controls="resource-requests-table-scroll"
            aria-orientation="horizontal"
            aria-valuemin="0"
            aria-valuemax={tableOverflow.maxScrollLeft}
            aria-valuenow={tableOverflow.scrollLeft}
            tabIndex="0"
            onPointerDown={handleScrollbarTrackPointerDown}
            onKeyDown={handleScrollbarKeyDown}
          >
            <div
              className={styles.tableTopScrollbarThumb}
              style={{
                width: `${tableOverflow.thumbWidth}px`,
                transform: `translateX(${tableOverflow.thumbLeft}px)`,
              }}
              onPointerDown={handleScrollbarThumbPointerDown}
              onPointerMove={handleScrollbarThumbPointerMove}
              onPointerUp={handleScrollbarThumbPointerUp}
              onPointerCancel={handleScrollbarThumbPointerUp}
            />
          </div>
        )}

        <div
          id="resource-requests-table-scroll"
          className={styles.tableContainer}
          ref={tableContainerRef}
        >
          <Table
            responsive
            striped
            className={`${styles.resourceTable} ${darkMode ? styles.resourceTableDark : ''}`}
          >
            <thead>
              <tr>
                <th>Request ID</th>
                <th>Teacher Name</th>
                <th>Teacher Email</th>
                <th>Title</th>
                <th>Details</th>
                <th>Request Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredRequests.length === 0 ? (
                <tr>
                  <td colSpan="8" className={styles.noResults}>
                    No resource requests found matching the filters.
                  </td>
                </tr>
              ) : (
                filteredRequests.map(request => (
                  <tr key={request.id}>
                    <td className={styles.requestId}>{request.id}</td>
                    <td>{request.teacherName}</td>
                    <td>{request.teacherEmail}</td>
                    <td>{request.title}</td>
                    <td className={styles.description}>{request.details}</td>
                    <td>{formatDateOnly(request.requestDate)}</td>
                    <td>{getStatusBadge(request.status)}</td>
                    <td className={styles.actionsCell}>
                      {request.status === 'pending' ? (
                        <div className={styles.actionButtons}>
                          <Button
                            color="success"
                            size="sm"
                            onClick={() => handleApprove(request.id)}
                            className={styles.approveBtn}
                          >
                            ✓ Approve
                          </Button>
                          <Button
                            color="danger"
                            size="sm"
                            onClick={() => handleDeny(request.id)}
                            className={styles.denyBtn}
                          >
                            ✗ Deny
                          </Button>
                        </div>
                      ) : (
                        <span className={styles.statusText}>—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      </div>
    </div>
  );
}

export default ResourceRequestsTab;
