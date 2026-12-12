import DOMPurify from 'dompurify';
import PropTypes from 'prop-types';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FaCalendar,
  FaCheck,
  FaCheckCircle,
  FaClock,
  FaCog,
  FaEnvelope,
  FaExclamationTriangle,
  FaEye,
  FaPaperPlane,
  FaRedo,
  FaSync,
  FaTimes,
  FaUser,
} from 'react-icons/fa';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Col,
  Dropdown,
  DropdownItem,
  DropdownMenu,
  DropdownToggle,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Row,
  Spinner,
  Table,
} from 'reactstrap';
import { fetchEmails, resendEmail } from '../../../actions/emailOutboxActions';
import httpService from '../../../services/httpService';
import './ButtonStyles.module.css';
import styles from './EmailOutbox.module.css';
import ResendEmailModal from './ResendEmailModal';
import { ENDPOINTS } from '../../../utils/URL';

const EmailOutbox = ({ isActive = true }) => {
  const dispatch = useDispatch();

  // Redux state - updated to use emailOutbox
  const { emails, loading, error } = useSelector(state => state.emailOutbox);
  const currentUser = useSelector(state => state.auth?.user);

  // Local state
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [showEmailDetails, setShowEmailDetails] = useState(false);
  const [emailBatches, setEmailBatches] = useState([]); // Child EmailBatch items
  const [loadingItems, setLoadingItems] = useState(false);
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const [previewBatch, setPreviewBatch] = useState(null);
  const [showResendModal, setShowResendModal] = useState(false);
  const [emailToResend, setEmailToResend] = useState(null);
  const [settingsDropdownOpen, setSettingsDropdownOpen] = useState(false);
  const [processingPending, setProcessingPending] = useState(false);
  const [statusFilter, setStatusFilter] = useState(null); // null means show all
  const darkMode = useSelector(state => state.theme.darkMode);

  // Dynamic refresh state
  const [refreshState, setRefreshState] = useState({
    isRefreshing: false,
    lastRefresh: null,
    autoRefresh: true,
    refreshInterval: 30000, // CHANGED: 30 seconds for faster updates
    backgroundSync: false,
    syncError: null,
    countdown: 30, // CHANGED: 30 seconds
  });

  // Refs for cleanup
  const refreshIntervalRef = useRef(null);
  const backgroundSyncRef = useRef(null);
  const isRefreshingRef = useRef(false);
  const countdownIntervalRef = useRef(null);

  // ISSUE 5 FIX: Dynamic data fetching with cache-busting
  const fetchData = useCallback(
    async (isBackground = false, forceRefresh = false) => {
      if (isBackground && isRefreshingRef.current) {
        return; // Prevent multiple simultaneous requests
      }

      try {
        isRefreshingRef.current = !isBackground;
        setRefreshState(prev => ({
          ...prev,
          isRefreshing: !isBackground,
          backgroundSync: isBackground,
          syncError: null,
        }));

        // ISSUE 5 FIX: Add timestamp for cache-busting
        const cacheBuster = forceRefresh ? `?t=${Date.now()}` : '';

        // Fetch data with cache-busting
        const [emailsResult] = await Promise.allSettled([dispatch(fetchEmails(cacheBuster))]);

        // Handle partial failures gracefully
        if (emailsResult.status === 'rejected') {
          console.warn('Failed to fetch emails:', emailsResult.reason);
          if (!isBackground) {
            toast.error('Failed to fetch emails');
          }
        }

        isRefreshingRef.current = false;
        setRefreshState(prev => ({
          ...prev,
          isRefreshing: false,
          backgroundSync: false,
          lastRefresh: new Date(),
          syncError: null,
        }));
      } catch (err) {
        console.error('Error fetching data:', err);
        isRefreshingRef.current = false;
        setRefreshState(prev => ({
          ...prev,
          isRefreshing: false,
          backgroundSync: false,
          syncError: err.message,
        }));

        if (!isBackground) {
          toast.error('Failed to fetch data');
        }
      }
    },
    [dispatch],
  );

  // ISSUE 5 FIX: Manual refresh with cache-busting
  const handleManualRefresh = useCallback(async () => {
    if (isRefreshingRef.current) {
      toast.info('Refresh already in progress', { autoClose: 2000 });
      return;
    }

    toast.info('Refreshing data...', { autoClose: 1000 });
    await fetchData(false, true); // Force refresh with cache-busting
    toast.success('Data refreshed successfully!', { autoClose: 1000 });
  }, [fetchData]);

  // Process pending and stuck emails
  const handleProcessPendingEmails = useCallback(async () => {
    if (processingPending) {
      toast.info('Processing already in progress', { autoClose: 3000 });
      return;
    }

    try {
      setProcessingPending(true);
      toast.info('Processing pending and stuck emails...', { autoClose: 2000 });

      const response = await httpService.post(ENDPOINTS.PROCESS_PENDING_AND_STUCK_EMAILS, {
        requestor: {
          requestorId: currentUser?.userid,
          role: currentUser?.role,
        },
      });

      if (response.data.success && response.data.data) {
        toast.success('Successfully triggered processing of pending and stuck emails!');
        // ISSUE 5 FIX: Force refresh after processing
        await fetchData(false, true);
      } else {
        toast.error(response.data.message || 'Failed to process emails');
      }
    } catch (error) {
      console.error('Error processing pending emails:', error);
      toast.error(
        error.response?.data?.message || 'Failed to trigger email processing. Please try again.',
      );
    } finally {
      setProcessingPending(false);
    }
  }, [processingPending, currentUser, fetchData]);

  // Background sync for auto-refresh
  const startBackgroundSync = useCallback(() => {
    if (refreshIntervalRef.current) {
      clearInterval(refreshIntervalRef.current);
    }

    refreshIntervalRef.current = setInterval(() => {
      if (refreshState.autoRefresh && !isRefreshingRef.current) {
        fetchData(true, false); // Background sync without forcing
      }
    }, refreshState.refreshInterval);
  }, [fetchData, refreshState.autoRefresh, refreshState.refreshInterval]);

  // Fetch data when component becomes active (tab switched)
  useEffect(() => {
    if (isActive) {
      fetchData(false, true); // Force refresh when tab becomes active
    }
  }, [isActive, fetchData]);

  const [localLoading, setLocalLoading] = React.useState(true);

  useEffect(() => {
    if (emails && emails.length >= 0) {
      setLocalLoading(false);
    }
  }, [emails]);

  // Auto-refresh setup
  useEffect(() => {
    if (refreshState.autoRefresh) {
      startBackgroundSync();
    } else {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
    }

    return () => {
      if (refreshIntervalRef.current) {
        clearInterval(refreshIntervalRef.current);
      }
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
    };
  }, [refreshState.autoRefresh, startBackgroundSync]);

  // Countdown timer for next refresh
  useEffect(() => {
    if (refreshState.autoRefresh && refreshState.lastRefresh) {
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }

      countdownIntervalRef.current = setInterval(() => {
        setRefreshState(prev => {
          const timeElapsed = Math.floor((new Date() - prev.lastRefresh) / 1000);
          const countdown = Math.max(0, Math.floor(prev.refreshInterval / 1000) - timeElapsed);
          return { ...prev, countdown };
        });
      }, 1000);
    }

    return () => {
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
      }
    };
  }, [refreshState.autoRefresh, refreshState.lastRefresh, refreshState.refreshInterval]);

  const toggleAutoRefresh = useCallback(() => {
    setRefreshState(prev => {
      const newAutoRefresh = !prev.autoRefresh;
      return {
        ...prev,
        autoRefresh: newAutoRefresh,
        countdown: newAutoRefresh ? Math.floor(prev.refreshInterval / 1000) : prev.countdown,
        lastRefresh: newAutoRefresh ? new Date() : prev.lastRefresh,
      };
    });
  }, []);

  // Filter emails based on selected status
  const filteredEmails = statusFilter
    ? emails?.filter(email => email.status === statusFilter)
    : emails;

  // Handle stat card click to filter emails
  const handleFilterClick = status => {
    setStatusFilter(prevFilter => (prevFilter === status ? null : status));
  };

  const formatDate = date => {
    if (!date) return 'N/A';
    try {
      return new Date(date).toLocaleString();
    } catch {
      return 'Invalid date';
    }
  };

  const getUserDisplayName = email => {
    const createdBy = email?.createdBy || email?.created_by;

    if (!createdBy) {
      return 'Unknown';
    }

    if (typeof createdBy === 'object' && createdBy !== null && !createdBy._bsontype) {
      const firstName = createdBy.firstName || '';
      const lastName = createdBy.lastName || '';
      const fullName = `${firstName} ${lastName}`.trim();

      if (fullName) {
        return fullName;
      }

      if (createdBy.email) {
        return createdBy.email;
      }
    }

    if (typeof createdBy === 'string') {
      return 'Unknown';
    }

    return 'Unknown';
  };

  const getStatusBadge = status => {
    const statusMap = {
      PENDING: 'warning',
      SENDING: 'info',
      SENT: 'success',
      PROCESSED: 'warning',
      FAILED: 'danger',
    };
    return statusMap[status] || 'secondary';
  };

  const getStatusIcon = status => {
    const iconMap = {
      PENDING: <FaClock className="text-warning" />,
      SENDING: <FaSync className="fa-spin text-info" />,
      SENT: <FaCheckCircle className="text-success" />,
      PROCESSED: <FaExclamationTriangle className="text-warning" />,
      FAILED: <FaExclamationTriangle className="text-danger" />,
    };
    return iconMap[status] || <FaClock className="text-muted" />;
  };

  // ISSUE 5 FIX: Enhanced handleViewDetails with fresh data fetch
  const handleViewDetails = async email => {
    setSelectedEmail(email);
    setShowEmailDetails(true);
    setLoadingItems(true);

    try {
      // ISSUE 5 FIX: Add cache-buster to force fresh data
      const response = await httpService.get(
        `${ENDPOINTS.EMAIL_OUTBOX_BY_ID(email._id)}?t=${Date.now()}`,
      );
      if (response.data.success && response.data.data) {
        // ISSUE 5 FIX: Update selected email with latest data
        setSelectedEmail(response.data.data.email || email);
        setEmailBatches(response.data.data.batches || []);
      } else {
        console.log('Failed to fetch email batches');
        setEmailBatches([]);
      }
    } catch (error) {
      console.error('Error fetching email batches:', error);
      console.log('Failed to fetch email batches');
      setEmailBatches([]);
    } finally {
      setLoadingItems(false);
    }
  };

  // ISSUE 5 FIX: Close modal and force refresh
  const handleCloseEmailDetails = useCallback(async () => {
    setShowEmailDetails(false);
    setSelectedEmail(null);
    setEmailBatches([]);

    // Force refresh to get latest status
    await fetchData(false, true);
  }, [fetchData]);

  const handleViewRecipients = recipients => {
    if (!recipients || recipients.length === 0) {
      toast.info('No recipients found', { autoClose: 3000 });
      return;
    }

    const recipientList = recipients
      .map(recipient => {
        if (typeof recipient === 'string') {
          return recipient;
        }
        if (typeof recipient === 'object' && recipient !== null) {
          return recipient.email || recipient.address || JSON.stringify(recipient);
        }
        return String(recipient);
      })
      .join('\n');

    alert(`Recipients:\n\n${recipientList}`);
  };

  const handlePreviewEmail = batch => {
    setPreviewBatch(batch);
    setShowEmailPreview(true);
  };

  const handleResendClick = email => {
    setEmailToResend(email);
    setShowResendModal(true);
  };

  // ISSUE 5 FIX: Enhanced resend with force refresh
  const handleResendEmail = async resendData => {
    try {
      const recipientOption = resendData.recipientOption;
      const specificRecipients = resendData.recipients || [];

      await dispatch(resendEmail(emailToResend._id, recipientOption, specificRecipients));

      setShowResendModal(false);
      setEmailToResend(null);

      // ISSUE 5 FIX: Force refresh after resend
      await fetchData(false, true);
    } catch (error) {
      console.error('Error resending email:', error);
      toast.error(error.response?.data?.message || 'Failed to resend email. Please try again.');
    }
  };

  // ISSUE 5 FIX: Enhanced retry with force refresh
  const handleRetryEmail = async emailId => {
    if (!emailId) {
      toast.error('Invalid email ID');
      return;
    }

    const confirmed = window.confirm(
      'Are you sure you want to retry failed batches for this email? This will attempt to resend to failed recipients.',
    );

    if (!confirmed) {
      return;
    }

    try {
      toast.info('Retrying failed batches...', { autoClose: 3000 });

      const response = await httpService.post(ENDPOINTS.RETRY_EMAIL(emailId), {
        requestor: {
          requestorId: currentUser?.userid,
          email: currentUser?.email,
          role: currentUser?.role,
        },
      });

      if (response.data.success) {
        const count = response.data.data?.failedItemsRetried || 0;
        if (count > 0) {
          toast.success(`Successfully retried ${count} failed batch${count > 1 ? 'es' : ''}!`);
        } else {
          toast.info('No failed batches to retry', { autoClose: 3000 });
        }

        // ISSUE 5 FIX: Force refresh after retry
        await fetchData(false, true);
      } else {
        toast.error(response.data.message || 'Failed to retry email');
      }
    } catch (error) {
      console.error('Error retrying email:', error);
      toast.error(error.response?.data?.message || 'Failed to retry email. Please try again.');
    }
  };

  const handleCloseResendModal = () => {
    setShowResendModal(false);
    setEmailToResend(null);
  };

  const calculateRecipientCounts = batches => {
    let totalRecipients = 0;
    let sentRecipients = 0;
    let failedRecipients = 0;

    batches.forEach(batch => {
      const recipientCount = batch.recipients?.length || 0;
      totalRecipients += recipientCount;

      if (batch.status === 'SENT') {
        sentRecipients += recipientCount;
      } else if (batch.status === 'FAILED') {
        failedRecipients += recipientCount;
      }
    });

    return { totalRecipients, sentRecipients, failedRecipients };
  };

  return (
    <>
      <div className="email-outbox-header d-flex justify-content-between align-items-center mb-3">
        <h3 className="mb-0">Email Outbox</h3>
        <div className="d-flex align-items-center" style={{ gap: '12px' }}>
          {/* Auto-refresh indicator */}
          {refreshState.autoRefresh && (
            <div className="auto-refresh-indicator d-flex align-items-center px-2 py-1 bg-light rounded">
              <FaSync
                className={refreshState.backgroundSync ? 'fa-spin text-info' : 'text-muted'}
                size={14}
              />
              <small className="ms-2 text-muted" style={{ whiteSpace: 'nowrap' }}>
                Next refresh in {refreshState.countdown}s
              </small>
            </div>
          )}

          {/* Manual Refresh Button */}
          <Button
            color="primary"
            size="sm"
            onClick={handleManualRefresh}
            disabled={refreshState.isRefreshing}
            title="Refresh email list"
            className="d-flex align-items-center"
          >
            <FaRedo className={refreshState.isRefreshing ? 'fa-spin' : ''} size={14} />
            <span className="ms-2 d-none d-md-inline">
              {refreshState.isRefreshing ? 'Refreshing...' : 'Refresh'}
            </span>
          </Button>

          {/* Settings Dropdown */}
          <Dropdown
            isOpen={settingsDropdownOpen}
            toggle={() => setSettingsDropdownOpen(!settingsDropdownOpen)}
          >
            <DropdownToggle color="secondary" size="sm" caret className="d-flex align-items-center">
              <FaCog size={14} />
              <span className="ms-2 d-none d-md-inline">Settings</span>
            </DropdownToggle>
            <DropdownMenu end>
              <DropdownItem header>Refresh Settings</DropdownItem>
              <DropdownItem onClick={toggleAutoRefresh}>
                <div className="d-flex justify-content-between align-items-center">
                  <span>Auto-Refresh (30s)</span>
                  <Badge color={refreshState.autoRefresh ? 'success' : 'secondary'}>
                    {refreshState.autoRefresh ? 'ON' : 'OFF'}
                  </Badge>
                </div>
              </DropdownItem>
              <DropdownItem divider />
              <DropdownItem header>Actions</DropdownItem>
              <DropdownItem onClick={handleProcessPendingEmails} disabled={processingPending}>
                <FaPaperPlane className="me-2" />
                {processingPending ? 'Processing...' : 'Process Pending & Stuck'}
              </DropdownItem>
            </DropdownMenu>
          </Dropdown>
        </div>
      </div>

      {/* Sync Error Alert */}
      {refreshState.syncError && (
        <Alert color="warning" className="mb-3">
          <FaExclamationTriangle className="me-2" />
          Background sync failed: {refreshState.syncError}
        </Alert>
      )}

      {/* Error Alert */}
      {error && (
        <Alert color="danger" className="mb-3">
          <FaExclamationTriangle className="me-2" />
          {typeof error === 'string' ? error : error.message || 'An error occurred'}
        </Alert>
      )}

      {/* Loading State */}
      {localLoading && !refreshState.backgroundSync ? (
        <div className="text-center py-5">
          <Spinner color="primary" />
          <p className="mt-3">Loading emails...</p>
        </div>
      ) : (
        <>
          {/* Email Stats */}
          <Row className="mb-3">
            <Col md={3}>
              <Card
                className="stat-card"
                style={{
                  cursor: 'pointer',
                  border:
                    statusFilter === null
                      ? `2px solid ${darkMode ? '#63b3ed' : '#007bff'}`
                      : `1px solid ${darkMode ? '#4a5568' : '#e9ecef'}`,
                  backgroundColor:
                    statusFilter === null
                      ? darkMode
                        ? '#374151'
                        : '#f8f9fa'
                      : darkMode
                      ? '#2d3748'
                      : 'white',
                }}
                onClick={() => handleFilterClick(null)}
              >
                <CardBody style={{ padding: '1.25rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      minHeight: '48px',
                    }}
                  >
                    <div
                      style={{
                        flexShrink: 0,
                        width: '32px',
                        height: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span
                        style={{
                          color: darkMode ? '#4299e1' : '#007bff',
                          fontSize: '2rem',
                          lineHeight: 1,
                        }}
                      >
                        <FaEnvelope size={32} />
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        flex: 1,
                      }}
                    >
                      <div
                        style={{
                          fontSize: '1.75rem',
                          fontWeight: '700',
                          lineHeight: '1.2',
                          marginBottom: '2px',
                          marginTop: 0,
                          color: darkMode ? '#e2e8f0' : '#212529',
                        }}
                      >
                        {emails?.length || 0}
                      </div>
                      <div
                        style={{
                          fontSize: '0.875rem',
                          fontWeight: '500',
                          lineHeight: '1.2',
                          color: darkMode ? '#a0aec0' : '#6c757d',
                          marginTop: 0,
                          marginBottom: 0,
                        }}
                      >
                        Total Emails
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>
            </Col>
            <Col md={3}>
              <Card
                className="stat-card"
                style={{
                  cursor: 'pointer',
                  border:
                    statusFilter === 'SENT'
                      ? `2px solid ${darkMode ? '#68d391' : '#28a745'}`
                      : `1px solid ${darkMode ? '#4a5568' : '#e9ecef'}`,
                  backgroundColor:
                    statusFilter === 'SENT'
                      ? darkMode
                        ? '#374151'
                        : '#f8f9fa'
                      : darkMode
                      ? '#2d3748'
                      : 'white',
                }}
                onClick={() => handleFilterClick('SENT')}
              >
                <CardBody style={{ padding: '1.25rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      minHeight: '48px',
                    }}
                  >
                    <div
                      style={{
                        flexShrink: 0,
                        width: '32px',
                        height: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span
                        style={{
                          color: darkMode ? '#48bb78' : '#28a745',
                          fontSize: '2rem',
                          lineHeight: 1,
                        }}
                      >
                        <FaCheckCircle size={32} />
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        flex: 1,
                      }}
                    >
                      <div
                        style={{
                          fontSize: '1.75rem',
                          fontWeight: '700',
                          lineHeight: '1.2',
                          marginBottom: '2px',
                          marginTop: 0,
                          color: darkMode ? '#e2e8f0' : '#212529',
                        }}
                      >
                        {emails?.filter(e => e.status === 'SENT').length || 0}
                      </div>
                      <div
                        style={{
                          fontSize: '0.875rem',
                          fontWeight: '500',
                          lineHeight: '1.2',
                          color: darkMode ? '#a0aec0' : '#6c757d',
                          marginTop: 0,
                          marginBottom: 0,
                        }}
                      >
                        Sent
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>
            </Col>
            <Col md={3}>
              <Card
                className="stat-card"
                style={{
                  cursor: 'pointer',
                  border:
                    statusFilter === 'PENDING'
                      ? `2px solid ${darkMode ? '#f6e05e' : '#ffc107'}`
                      : `1px solid ${darkMode ? '#4a5568' : '#e9ecef'}`,
                  backgroundColor:
                    statusFilter === 'PENDING'
                      ? darkMode
                        ? '#374151'
                        : '#f8f9fa'
                      : darkMode
                      ? '#2d3748'
                      : 'white',
                }}
                onClick={() => handleFilterClick('PENDING')}
              >
                <CardBody style={{ padding: '1.25rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      minHeight: '48px',
                    }}
                  >
                    <div
                      style={{
                        flexShrink: 0,
                        width: '32px',
                        height: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span
                        style={{
                          color: darkMode ? '#ecc94b' : '#ffc107',
                          fontSize: '2rem',
                          lineHeight: 1,
                        }}
                      >
                        <FaClock size={32} />
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        flex: 1,
                      }}
                    >
                      <div
                        style={{
                          fontSize: '1.75rem',
                          fontWeight: '700',
                          lineHeight: '1.2',
                          marginBottom: '2px',
                          marginTop: 0,
                          color: darkMode ? '#e2e8f0' : '#212529',
                        }}
                      >
                        {emails?.filter(e => e.status === 'PENDING').length || 0}
                      </div>
                      <div
                        style={{
                          fontSize: '0.875rem',
                          fontWeight: '500',
                          lineHeight: '1.2',
                          color: darkMode ? '#a0aec0' : '#6c757d',
                          marginTop: 0,
                          marginBottom: 0,
                        }}
                      >
                        Pending
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>
            </Col>
            <Col md={3}>
              <Card
                className="stat-card"
                style={{
                  cursor: 'pointer',
                  border:
                    statusFilter === 'FAILED'
                      ? `2px solid ${darkMode ? '#fc8181' : '#dc3545'}`
                      : `1px solid ${darkMode ? '#4a5568' : '#e9ecef'}`,
                  backgroundColor:
                    statusFilter === 'FAILED'
                      ? darkMode
                        ? '#374151'
                        : '#f8f9fa'
                      : darkMode
                      ? '#2d3748'
                      : 'white',
                }}
                onClick={() => handleFilterClick('FAILED')}
              >
                <CardBody style={{ padding: '1.25rem' }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '12px',
                      minHeight: '48px',
                    }}
                  >
                    <div
                      style={{
                        flexShrink: 0,
                        width: '32px',
                        height: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span
                        style={{
                          color: darkMode ? '#fc8181' : '#dc3545',
                          fontSize: '2rem',
                          lineHeight: 1,
                        }}
                      >
                        <FaExclamationTriangle size={32} />
                      </span>
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        flex: 1,
                      }}
                    >
                      <div
                        style={{
                          fontSize: '1.75rem',
                          fontWeight: '700',
                          lineHeight: '1.2',
                          marginBottom: '2px',
                          marginTop: 0,
                          color: darkMode ? '#e2e8f0' : '#212529',
                        }}
                      >
                        {emails?.filter(e => e.status === 'FAILED').length || 0}
                      </div>
                      <div
                        style={{
                          fontSize: '0.875rem',
                          fontWeight: '500',
                          lineHeight: '1.2',
                          color: darkMode ? '#a0aec0' : '#6c757d',
                          marginTop: 0,
                          marginBottom: 0,
                        }}
                      >
                        Failed
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>
            </Col>
          </Row>

          {/* Emails Table */}
          <Card
            style={{
              backgroundColor: darkMode ? '#1f2937' : 'white',
              borderColor: darkMode ? '#4a5568' : '#dee2e6',
            }}
          >
            <CardHeader
              style={{
                backgroundColor: darkMode ? '#2d3748' : '#f8f9fa',
                borderColor: darkMode ? '#4a5568' : '#dee2e6',
              }}
            >
              <div className="d-flex justify-content-between align-items-center">
                <h5
                  className="mb-0 d-flex align-items-center"
                  style={{ gap: '8px', color: darkMode ? '#e2e8f0' : '#212529' }}
                >
                  <span>Email List</span>
                  {statusFilter && (
                    <Badge
                      color="info"
                      style={{ fontSize: '0.75rem', padding: '4px 8px', fontWeight: '500' }}
                    >
                      Filtered by: {statusFilter}
                    </Badge>
                  )}
                </h5>
                {statusFilter && (
                  <Button
                    size="sm"
                    color="link"
                    onClick={() => setStatusFilter(null)}
                    style={{ textDecoration: 'none', fontSize: '0.875rem' }}
                  >
                    Clear Filter
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardBody className="p-0">
              {filteredEmails && filteredEmails.length > 0 ? (
                <div className={`table-responsive ${styles['scroll-area']}`}>
                  <Table striped hover className="mb-0">
                    <thead
                      style={{
                        backgroundColor: darkMode ? '#2d3748' : '#f8f9fa',
                      }}
                    >
                      <tr>
                        <th
                          className="border-0 py-3 px-3"
                          style={{
                            backgroundColor: darkMode ? '#2d3748' : '#f8f9fa',
                            color: darkMode ? '#e2e8f0' : '#333',
                          }}
                        >
                          Email Info
                        </th>
                        <th
                          className="border-0 py-3 px-3"
                          style={{
                            backgroundColor: darkMode ? '#2d3748' : '#f8f9fa',
                            color: darkMode ? '#e2e8f0' : '#333',
                          }}
                        >
                          Status
                        </th>
                        <th
                          className="border-0 py-3 px-3 d-none d-md-table-cell"
                          style={{
                            backgroundColor: darkMode ? '#2d3748' : '#f8f9fa',
                            color: darkMode ? '#e2e8f0' : '#333',
                          }}
                        >
                          Recipients
                        </th>
                        <th
                          className="border-0 py-3 px-3 d-none d-lg-table-cell"
                          style={{
                            backgroundColor: darkMode ? '#2d3748' : '#f8f9fa',
                            color: darkMode ? '#e2e8f0' : '#333',
                          }}
                        >
                          Timing
                        </th>
                        <th
                          className="border-0 py-3 px-3"
                          style={{
                            backgroundColor: darkMode ? '#2d3748' : '#f8f9fa',
                            color: darkMode ? '#e2e8f0' : '#333',
                          }}
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredEmails.map((email, index) => (
                        <tr
                          key={email._id || index}
                          style={{ backgroundColor: darkMode ? '#1f2937' : 'white' }}
                        >
                          <td className="py-3 px-3">
                            <div>
                              <strong className="text-primary d-block">{email.subject}</strong>
                              <small className="text-muted d-block">
                                <FaUser size={12} className="me-1" />
                                {getUserDisplayName(email)}
                              </small>
                              <div className="d-md-none mt-1">
                                <small className="text-muted">
                                  Recipients: {email.totalEmails || 0} ({email.sentEmails || 0}{' '}
                                  sent, {email.failedEmails || 0} failed)
                                </small>
                              </div>
                              <div className="d-lg-none mt-1">
                                <small className="text-muted">
                                  <FaCalendar size={10} className="me-1" />
                                  {formatDate(email.createdAt)}
                                </small>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="d-flex align-items-center">
                              {getStatusIcon(email.status)}
                              <Badge color={getStatusBadge(email.status)} className="ms-2">
                                {email.status}
                              </Badge>
                            </div>
                          </td>
                          <td className="py-3 px-3 d-none d-md-table-cell">
                            <div className="d-flex flex-column gap-1">
                              <span className="badge bg-primary">
                                {email.totalEmails || 0} total
                              </span>
                              <small className="text-success">
                                <FaCheck size={10} className="me-1" />
                                {email.sentEmails || 0} sent
                              </small>
                              <small className="text-danger">
                                <FaTimes size={10} className="me-1" />
                                {email.failedEmails || 0} failed
                              </small>
                            </div>
                          </td>
                          <td className="py-3 px-3 d-none d-lg-table-cell">
                            <div className="d-flex flex-column gap-1">
                              <small className="text-muted">
                                <FaCalendar size={10} className="me-1" />
                                Created: {formatDate(email.createdAt)}
                              </small>
                              <small className="text-muted">
                                Updated: {formatDate(email.updatedAt)}
                              </small>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="d-flex flex-column gap-2">
                              <div className="d-flex gap-1 flex-wrap">
                                <Button
                                  size="sm"
                                  color="primary"
                                  onClick={() => handleViewDetails(email)}
                                  className="d-flex align-items-center"
                                  title="View email details and batches"
                                >
                                  <FaEye size={12} className="me-1 text-white" />
                                  <span className="d-none d-sm-inline">Details</span>
                                </Button>
                                {(email.status === 'FAILED' || email.status === 'PROCESSED') && (
                                  <Button
                                    size="sm"
                                    color="danger"
                                    onClick={() => handleRetryEmail(email._id)}
                                    className="d-flex align-items-center"
                                    title="Retry failed batches"
                                  >
                                    <FaRedo size={12} className="me-1 text-white" />
                                    <span className="d-none d-sm-inline">Retry</span>
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  color="warning"
                                  onClick={() => handleResendClick(email)}
                                  className="d-flex align-items-center"
                                  title="Resend email to different recipients"
                                >
                                  <FaPaperPlane size={12} className="me-1 text-dark" />
                                  <span className="d-none d-sm-inline">Resend</span>
                                </Button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </div>
              ) : (
                <div className="text-center py-5">
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '16px',
                    }}
                  >
                    <FaEnvelope
                      size={32}
                      style={{
                        display: 'block',
                        color: darkMode ? '#4299e1' : '#007bff',
                      }}
                      color={darkMode ? '#4299e1' : '#007bff'}
                    />
                    <p className="text-muted mb-0" style={{ fontSize: '1rem' }}>
                      {statusFilter
                        ? `No ${statusFilter.toLowerCase()} emails found.`
                        : 'No emails found in the outbox.'}
                    </p>
                    {statusFilter && (
                      <Button
                        size="sm"
                        color="primary"
                        onClick={() => setStatusFilter(null)}
                        style={{ marginTop: '8px' }}
                      >
                        Clear Filter
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </CardBody>
          </Card>
        </>
      )}

      {/* Email Details Modal - ISSUE 5 FIX: Use handleCloseEmailDetails */}
      {showEmailDetails && selectedEmail && (
        <Modal
          isOpen={showEmailDetails}
          toggle={handleCloseEmailDetails}
          size="xl"
          style={{ maxWidth: '95%', margin: '1.75rem auto' }}
        >
          <ModalHeader toggle={handleCloseEmailDetails}>
            Email Details: {selectedEmail.subject}
          </ModalHeader>
          <ModalBody className="p-4">
            <Card
              className="mb-3"
              style={{
                backgroundColor: darkMode ? '#1f2937' : 'white',
                borderColor: darkMode ? '#4a5568' : '#dee2e6',
              }}
            >
              <CardHeader
                style={{
                  backgroundColor: darkMode ? '#2d3748' : '#f8f9fa',
                  borderColor: darkMode ? '#4a5568' : '#dee2e6',
                }}
              >
                <h6 className="mb-0" style={{ color: darkMode ? '#e2e8f0' : '#212529' }}>
                  Email Information
                </h6>
              </CardHeader>
              <CardBody>
                {(() => {
                  const counts = calculateRecipientCounts(emailBatches);
                  return (
                    <div className="row g-3">
                      <div className="col-md-6">
                        <div>
                          <strong>Email ID:</strong>
                          <div
                            className="text-primary mt-1"
                            style={{ fontSize: '0.875rem', wordBreak: 'break-all' }}
                          >
                            {selectedEmail._id}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong>Subject:</strong>
                          <div className="text-muted mt-1">{selectedEmail.subject}</div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong>Status:</strong>
                          <div className="mt-1">
                            <Badge color={getStatusBadge(selectedEmail.status)}>
                              {selectedEmail.status}
                            </Badge>
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong>Created By:</strong>
                          <div className="text-muted mt-1">{getUserDisplayName(selectedEmail)}</div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong>Created:</strong>
                          <div className="text-muted mt-1">
                            {formatDate(selectedEmail.createdAt)}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong>Started:</strong>
                          <div className="text-success mt-1">
                            {selectedEmail.startedAt ? formatDate(selectedEmail.startedAt) : 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong>Completed:</strong>
                          <div className="text-success mt-1">
                            {selectedEmail.completedAt
                              ? formatDate(selectedEmail.completedAt)
                              : 'N/A'}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong>Last Updated:</strong>
                          <div className="text-muted mt-1">
                            {formatDate(selectedEmail.updatedAt)}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong style={{ color: '#007bff', fontWeight: 'bold' }}>
                            Total Batches:
                          </strong>
                          <div className="text-primary fw-bold mt-1">{emailBatches.length}</div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong style={{ color: '#007bff', fontWeight: 'bold' }}>
                            Total Recipients:
                          </strong>
                          <div className="text-primary fw-bold mt-1">{counts.totalRecipients}</div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong style={{ color: '#28a745', fontWeight: 'bold' }}>
                            Sent Batches:
                          </strong>
                          <div className="text-success fw-bold mt-1">
                            {emailBatches.filter(b => b.status === 'SENT').length}
                          </div>
                        </div>
                      </div>
                      <div className="col-md-6">
                        <div>
                          <strong style={{ color: '#dc3545', fontWeight: 'bold' }}>
                            Failed Batches:
                          </strong>
                          <div className="text-danger fw-bold mt-1">
                            {emailBatches.filter(b => b.status === 'FAILED').length}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </CardBody>
            </Card>

            <hr />

            <Card className="mt-3">
              <CardHeader
                style={{
                  backgroundColor: darkMode ? '#2d3748' : '#f8f9fa',
                  borderColor: darkMode ? '#4a5568' : '#dee2e6',
                  color: darkMode ? '#e2e8f0' : '#212529',
                }}
              >
                <h6 className="mb-0" style={{ color: darkMode ? '#e2e8f0' : '#212529' }}>
                  Email Batches ({emailBatches.length})
                </h6>
              </CardHeader>
              <CardBody className="p-0">
                {loadingItems ? (
                  <div className="text-center py-4">
                    <Spinner color="primary" />
                    <p className="mt-2">Loading email batches...</p>
                  </div>
                ) : emailBatches.length > 0 ? (
                  <div className="table-responsive">
                    <Table striped hover className="mb-0">
                      <thead className="table-dark">
                        <tr>
                          <th className="border-0 py-2 px-3">Email Batch</th>
                          <th className="border-0 py-2 px-3">Status</th>
                          <th className="border-0 py-2 px-3 d-none d-sm-table-cell">Attempts</th>
                          <th className="border-0 py-2 px-3 d-none d-md-table-cell">Timing</th>
                          <th className="border-0 py-2 px-3">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {emailBatches.map((item, index) => (
                          <tr key={index}>
                            <td className="py-2 px-3">
                              <div>
                                <strong className="text-primary d-block">Batch #{index + 1}</strong>
                                <small className="text-muted">
                                  {item.recipients?.length || 0} recipients
                                </small>
                                <div className="d-sm-none mt-1">
                                  <small className="text-muted">
                                    Attempts: {item.attempts || 0}
                                    {item.lastAttemptedAt && (
                                      <span className="ms-2">
                                        Last: {formatDate(item.lastAttemptedAt)}
                                      </span>
                                    )}
                                  </small>
                                </div>
                                <div className="d-md-none mt-1">
                                  <small className="text-muted">
                                    {item.sentAt ? formatDate(item.sentAt) : 'N/A'}
                                  </small>
                                </div>
                              </div>
                            </td>
                            <td className="py-2 px-3">
                              <div className="d-flex align-items-center">
                                {getStatusIcon(item.status)}
                                <Badge color={getStatusBadge(item.status)} className="ms-2">
                                  {item.status}
                                </Badge>
                              </div>
                            </td>
                            <td className="py-2 px-3 d-none d-sm-table-cell">
                              <div className="d-flex flex-column gap-1">
                                <span className="badge bg-info">{item.attempts || 0} attempts</span>
                                {item.lastAttemptedAt && (
                                  <small className="text-muted">
                                    Last: {formatDate(item.lastAttemptedAt)}
                                  </small>
                                )}
                              </div>
                            </td>
                            <td className="py-2 px-3 d-none d-md-table-cell">
                              <div className="d-flex flex-column gap-1">
                                {item.sentAt && (
                                  <small className="text-success">
                                    <FaCheck className="me-1" size={10} />
                                    Sent: {formatDate(item.sentAt)}
                                  </small>
                                )}
                                {item.failedAt && (
                                  <small className="text-danger">
                                    <FaTimes className="me-1" size={10} />
                                    Failed: {formatDate(item.failedAt)}
                                  </small>
                                )}
                                <small className="text-muted">
                                  Created: {formatDate(item.createdAt)}
                                </small>
                              </div>
                            </td>
                            <td className="py-2 px-3">
                              <div className="d-flex flex-column gap-2">
                                <div className="d-flex gap-1">
                                  <Button
                                    size="sm"
                                    color="outline-info"
                                    onClick={() => handleViewRecipients(item.recipients)}
                                    className="d-flex align-items-center"
                                  >
                                    <FaEye size={12} className="me-1" />
                                    <span className="d-none d-sm-inline">View</span>
                                  </Button>
                                </div>
                                {item.lastError && item.status === 'FAILED' && (
                                  <small className="text-danger" title={item.lastError}>
                                    {item.lastError.length > 50
                                      ? `${item.lastError.substring(0, 50)}...`
                                      : item.lastError}
                                  </small>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </Table>
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <FaEnvelope size={32} className="text-muted mb-2" />
                    <p className="text-muted">No email batches found for this email.</p>
                  </div>
                )}
              </CardBody>
            </Card>
          </ModalBody>
          <ModalFooter>
            <Button color="secondary" onClick={handleCloseEmailDetails}>
              Close
            </Button>
          </ModalFooter>
        </Modal>
      )}

      {/* Email Preview Modal */}
      {showEmailPreview && previewBatch && (
        <Modal
          isOpen={showEmailPreview}
          toggle={() => setShowEmailPreview(false)}
          size="lg"
          centered
          className="modal-responsive"
        >
          <ModalHeader toggle={() => setShowEmailPreview(false)}>
            Email Preview: {previewBatch.subject || 'Email'}
          </ModalHeader>
          <ModalBody className="p-4">
            <div className="mb-3">
              <strong>Subject:</strong>
              <div className="text-muted">{previewBatch.subject || 'No subject'}</div>
            </div>
            <div>
              <strong>Email Content:</strong>
              <div
                className={`border rounded p-3 bg-light mt-2 ${styles['scroll-area']}`}
                style={{ maxHeight: '400px', overflow: 'auto' }}
                dangerouslySetInnerHTML={{
                  __html: DOMPurify.sanitize(previewBatch.htmlContent || 'No content'),
                }}
              />
            </div>
          </ModalBody>
          <ModalFooter>
            <Button color="secondary" onClick={() => setShowEmailPreview(false)}>
              Close
            </Button>
          </ModalFooter>
        </Modal>
      )}

      {/* Resend Email Modal */}
      <ResendEmailModal
        isOpen={showResendModal}
        toggle={handleCloseResendModal}
        email={emailToResend}
        onResend={handleResendEmail}
      />
    </>
  );
};
EmailOutbox.propTypes = {
  isActive: PropTypes.bool,
};

export default EmailOutbox;
