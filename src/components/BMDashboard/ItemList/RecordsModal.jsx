import { Fragment, useState } from 'react';
import { Modal, ModalHeader, ModalBody, ModalFooter, Button, Table, Spinner } from 'reactstrap';
import moment from 'moment';
import { sortByDateDesc, unitFor } from './recordsFormat';
import { useDispatch, useSelector } from 'react-redux';
import styles from './RecordsModal.module.css';
import { approvePurchase, rejectPurchase } from '../../../actions/bmdashboard/materialsActions';
import consumableActions from '../../../actions/bmdashboard/consumableActions';

const ALLOWED_ROLES = ['Owner', 'Administrator'];

const currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

// Purchase requests made with the extended form carry extra context for approvers.
const hasPurchaseContext = purchase =>
  Boolean(
    purchase.neededBy ||
      purchase.justification ||
      purchase.estimatedTotalCost != null ||
      purchase.attachment?.url,
  );

// Only link to http(s) URLs we stored ourselves.
const isSafeUrl = url => typeof url === 'string' && /^https?:\/\//i.test(url);

export default function RecordsModal({ modal, setModal, record, setRecord, recordType, itemType }) {
  const darkMode = useSelector(state => state.theme.darkMode);

  if (!record) {
    return null;
  }

  const toggle = () => {
    setModal(false);
    setRecord(null);
  };

  return (
    <>
      {darkMode && (
        <style>
          {`
            .dark-oxford-modal {
              background-color: #1B2A41 !important;
              color: #ffffff !important;
            }
            .dark-oxford-modal .modal-header,
            .dark-oxford-modal .modal-body,
            .dark-oxford-modal .modal-footer {
              background-color: #1B2A41 !important;
              color: #ffffff !important;
              border-color: rgba(255,255,255,0.08) !important;
            }
          `}
        </style>
      )}
      <Modal
        isOpen={modal}
        size="xl"
        className={darkMode ? 'dark-modal full-dark bg-yinmn-blue text-light' : ''}
        contentClassName={darkMode ? 'dark-oxford-modal' : ''}
      >
        <ModalHeader className={darkMode ? 'dark-modal-header bg-space-cadet text-white' : ''}>
          {recordType} Record
        </ModalHeader>

        <ModalBody className={darkMode ? 'dark-modal-body bg-yinmn-blue text-light' : ''}>
          <div
            className={`${styles.records_modal_table_container} ${
              recordType === 'Purchase' ? styles.purchaseRecordTableContainer : ''
            }`}
          >
            <Table className={darkMode ? 'dark-table bg-yinmn-blue text-white' : ''}>
              <Record
                record={record}
                recordType={recordType}
                setRecord={setRecord}
                itemType={itemType}
              />
            </Table>
          </div>
        </ModalBody>

        <ModalFooter className={darkMode ? 'dark-modal-footer bg-space-cadet text-white' : ''}>
          <Button onClick={toggle}>Close</Button>
        </ModalFooter>
      </Modal>
    </>
  );
}

export function Record({ record, recordType, setRecord, itemType }) {
  const dispatch = useDispatch();
  const darkMode = useSelector(state => state.theme.darkMode);
  const userRole = useSelector(state => state.auth?.user?.role);
  const [loadingId, setLoadingId] = useState(null);
  const canApproveReject = ALLOWED_ROLES.includes(userRole);
  const isConsumable = itemType === 'Consumables';

  const formatQuantity = (value, unit) => {
    if (value == null) return '-';
    return unit ? `${value} ${unitFor(value, unit)}` : `${value}`;
  };

  const renderUser = user => {
    if (!user) {
      return <span>-</span>;
    }

    const fullName = [user.firstName, user.lastName].filter(Boolean).join(' ') || 'Unknown User';

    if (!user._id) {
      return <span>{fullName}</span>;
    }

    return (
      <a href={`/userprofile/${user._id}`} className={darkMode ? styles.blue_link : ''}>
        {fullName}
      </a>
    );
  };

  const handleApprove = async (purchaseId, quantity) => {
    setLoadingId(purchaseId);
    try {
      const action = isConsumable
        ? consumableActions.approveConsumablePurchase(purchaseId, quantity)
        : approvePurchase(purchaseId, quantity);
      const response = await dispatch(action);

      if (response && response.status === 200) {
        const updatedPurchases = record.purchaseRecord.map(purchase =>
          purchase._id === purchaseId ? { ...purchase, status: 'Approved' } : purchase,
        );
        setRecord({ ...record, purchaseRecord: updatedPurchases });
      }
    } catch {
      // Toast error is handled inside the action.
    } finally {
      setLoadingId(null);
    }
  };

  const handleReject = async purchaseId => {
    setLoadingId(purchaseId);
    try {
      const action = isConsumable
        ? consumableActions.rejectConsumablePurchase(purchaseId)
        : rejectPurchase(purchaseId);
      const response = await dispatch(action);

      if (response && response.status === 200) {
        const updatedPurchases = record.purchaseRecord.map(purchase =>
          purchase._id === purchaseId ? { ...purchase, status: 'Rejected' } : purchase,
        );
        setRecord({ ...record, purchaseRecord: updatedPurchases });
      }
    } catch {
      // Toast error is handled inside the action.
    } finally {
      setLoadingId(null);
    }
  };

  if (recordType === 'Update') {
    return (
      <>
        <thead className={darkMode ? 'dark-thead bg-space-cadet text-white' : ''}>
          <tr className={darkMode ? 'dark-row text-white bg-yinmn-blue' : ''}>
            <th>Date</th>
            <th>Quantity Used</th>
            <th>Quantity Wasted</th>
            <th>Creator</th>
            <th>Email</th>
          </tr>
        </thead>

        <tbody className={darkMode ? 'dark-tbody bg-yinmn-blue text-light' : ''}>
          {record?.updateRecord?.length ? (
            sortByDateDesc(record.updateRecord).map(data => (
              <tr key={data._id} className={darkMode ? 'dark-row text-white bg-yinmn-blue' : ''}>
                <td>{data.date ? moment.utc(data.date).format('LL') : '-'}</td>
                <td>{formatQuantity(data.quantityUsed, record.itemType?.unit)}</td>
                <td>{formatQuantity(data.quantityWasted, record.itemType?.unit)}</td>
                <td>{renderUser(data.createdBy)}</td>
                <td>{data?.createdBy?.email || '-'}</td>
              </tr>
            ))
          ) : (
            <tr className={darkMode ? 'text-light bg-space-cadet' : ''}>
              <td colSpan={5} style={{ fontWeight: 'bold' }}>
                There are no updates for this item.
              </td>
            </tr>
          )}
        </tbody>
      </>
    );
  }
  if (recordType === 'UsageRecord') {
    return (
      <>
        <thead className={darkMode ? 'dark-thead bg-space-cadet text-white' : ''}>
          <tr className={darkMode ? 'dark-row text-white bg-yinmn-blue' : ''}>
            <th>Date</th>
            <th>Quantity Used</th>
            <th>Logged By</th>
            <th>Email</th>
          </tr>
        </thead>

        <tbody className={darkMode ? 'dark-tbody bg-yinmn-blue text-light' : ''}>
          {record?.usageRecord?.length ? (
            sortByDateDesc(record.usageRecord).map(data => (
              <tr key={data._id} className={darkMode ? 'dark-row text-white bg-yinmn-blue' : ''}>
                <td>{data.date ? moment.utc(data.date).format('LL') : '-'}</td>
                <td>{formatQuantity(data.quantityUsed, record.itemType?.unit)}</td>
                <td>{renderUser(data.createdBy)}</td>
                <td>{data?.createdBy?.email || '-'}</td>
              </tr>
            ))
          ) : (
            <tr className={darkMode ? 'text-light bg-space-cadet' : ''}>
              <td colSpan={4} style={{ fontWeight: 'bold' }}>
                There are no usage records for this item.
              </td>
            </tr>
          )}
        </tbody>
      </>
    );
  }
  if (recordType === 'Purchase') {
    const showContext = Boolean(record?.purchaseRecord?.some(hasPurchaseContext));
    const columnCount = 7 + (canApproveReject ? 1 : 0) + (showContext ? 2 : 0);

    return (
      <>
        <thead className={darkMode ? 'dark-thead bg-space-cadet text-white' : ''}>
          <tr className={darkMode ? 'dark-row text-white bg-yinmn-blue' : ''}>
            <th>Priority</th>
            <th>Brand</th>
            <th>Quantity</th>
            {showContext && <th>Needed By</th>}
            {showContext && <th title="Estimate based on past purchase prices">Est. Total Cost</th>}
            <th>Requested By</th>
            <th>Email</th>
            <th>Date</th>
            <th>Status</th>
            {canApproveReject && <th className={styles.purchaseRecordActionColumn}>Action</th>}
          </tr>
        </thead>

        <tbody className={darkMode ? 'dark-tbody bg-yinmn-blue text-light' : ''}>
          {record?.purchaseRecord?.length ? (
            record.purchaseRecord.map(purchase => {
              const {
                _id,
                date,
                status,
                brandPref,
                brand,
                priority,
                quantity,
                requestedBy,
                neededBy,
                estimatedTotalCost,
                justification,
                attachment,
              } = purchase;
              const isActionComplete = status === 'Approved' || status === 'Rejected';
              const isLoading = loadingId === _id;
              const hasAttachment = isSafeUrl(attachment?.url);
              const showDetails = showContext && (justification || hasAttachment);
              const rowClass = darkMode ? 'dark-row text-white bg-yinmn-blue' : '';

              return (
                <Fragment key={_id}>
                  <tr className={`${rowClass} ${showDetails ? styles.purchaseRowWithDetails : ''}`}>
                    <td>{priority || '-'}</td>
                    <td>{brandPref || brand || '-'}</td>
                    <td>{formatQuantity(quantity, record.itemType?.unit)}</td>
                    {showContext && (
                      <td>{neededBy ? moment.utc(neededBy).format('MM/DD/YY') : '-'}</td>
                    )}
                    {showContext && (
                      <td>
                        {estimatedTotalCost != null
                          ? currencyFormatter.format(estimatedTotalCost)
                          : '-'}
                      </td>
                    )}
                    <td>{renderUser(requestedBy)}</td>
                    <td>{requestedBy?.email || '-'}</td>
                    <td>{date ? moment(date).format('MM/DD/YY') : '-'}</td>
                    <td>
                      <span
                        className={
                          status === 'Approved'
                            ? styles.statusApproved
                            : status === 'Rejected'
                            ? styles.statusRejected
                            : styles.statusPending
                        }
                      >
                        {status || '-'}
                      </span>
                    </td>
                    {canApproveReject && (
                      <td className={styles.purchaseRecordActionColumn}>
                        {isLoading ? (
                          <Spinner size="sm" />
                        ) : (
                          <>
                            <Button
                              type="button"
                              onClick={() => handleApprove(_id, quantity)}
                              className={styles.approveButton}
                              disabled={isActionComplete || loadingId !== null}
                            >
                              Approve
                            </Button>
                            <Button
                              type="button"
                              onClick={() => handleReject(_id)}
                              className={styles.rejectButton}
                              disabled={isActionComplete || loadingId !== null}
                            >
                              Reject
                            </Button>
                          </>
                        )}
                      </td>
                    )}
                  </tr>
                  {showDetails && (
                    <tr className={`${rowClass} ${styles.purchaseDetailsRow}`}>
                      <td colSpan={columnCount}>
                        {justification && (
                          <div>
                            <strong>Purpose:</strong> {justification}
                          </div>
                        )}
                        {hasAttachment && (
                          <div>
                            <strong>Attachment:</strong>{' '}
                            <a
                              href={attachment.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={darkMode ? styles.blue_link : ''}
                            >
                              {attachment.fileName || 'View attachment'}
                            </a>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
          ) : (
            <tr className={darkMode ? 'text-light bg-space-cadet' : ''}>
              <td colSpan={columnCount} style={{ fontWeight: 'bold' }}>
                There are no purchase records.
              </td>
            </tr>
          )}
        </tbody>
      </>
    );
  }

  return null;
}
