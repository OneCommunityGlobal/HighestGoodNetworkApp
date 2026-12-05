import { useState } from 'react';
import { Button, Input, Label, Table } from 'reactstrap';
import styles from './EquipmentDetailPage.module.css';

const fieldLabels = {
  project: 'Project ID',
  equipmentClass: 'Class',
  purchaseStatus: 'Ownership',
  currentUsage: 'Current usage',
  condition: 'Condition',
};

function auditEventType(field = '') {
  if (field.startsWith('Attachment ')) return 'attachment';
  if (field.startsWith('Update ')) return 'update';
  if (field.startsWith('Purchase ')) return 'purchase';
  return 'equipment';
}

function actorName(actor) {
  if (typeof actor === 'string') return actor;
  return (
    [actor?.firstName, actor?.lastName].filter(Boolean).join(' ') || actor?._id || 'Unknown user'
  );
}

function csvCell(value) {
  const text = String(value ?? '');
  // Prevent spreadsheets from interpreting exported user data as a formula.
  const safeText = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

function downloadAuditHistory(equipmentId, entries) {
  const rows = [
    ['Timestamp (UTC)', 'User', 'Field', 'Old value', 'New value', 'Upload category'],
    ...entries.map(({ timestamp, actor, field, oldValue, newValue, uploadCategory }) => [
      new Date(timestamp).toISOString(),
      actorName(actor),
      fieldLabels[field] || field,
      oldValue,
      newValue,
      uploadCategory,
    ]),
  ];
  const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `equipment-${equipmentId}-audit-history.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function EquipmentAuditHistory({
  equipmentId,
  entries = [],
  projectOptions = [],
  exportReady = true,
}) {
  const [eventType, setEventType] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const invalidRange = Boolean(from && to && from > to);
  const filtersActive = Boolean(eventType || from || to);
  const start = from ? new Date(`${from}T00:00:00`).getTime() : -Infinity;
  const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Infinity;
  const visibleEntries = entries
    .filter(({ timestamp, field }) => {
      const time = new Date(timestamp).getTime();
      return (
        !invalidRange &&
        time >= start &&
        time <= end &&
        (!eventType || auditEventType(field) === eventType)
      );
    })
    .reverse()
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const projectNames = new Map(projectOptions.map(({ value, label }) => [value, label]));
  const displayValue = (field, value) => {
    if (!value) return '—';
    return field === 'project' ? projectNames.get(value) || value : value;
  };
  return (
    <section className={styles.recordSections} aria-labelledby="equipment-audit-history">
      <div className={styles.recordSection}>
        <div className={styles.recordHeader}>
          <h2 id="equipment-audit-history">Audit History</h2>
          <Button
            type="button"
            color="secondary"
            outline
            disabled={!exportReady || visibleEntries.length === 0}
            onClick={() => downloadAuditHistory(equipmentId, visibleEntries)}
          >
            {filtersActive ? 'Export filtered CSV' : 'Export CSV'}
          </Button>
        </div>
        {!exportReady && (
          <p className={styles.emptyRecords}>
            CSV export is available after attachment history loads.
          </p>
        )}
        {entries.length > 0 && (
          <div className={styles.auditFilters} role="group" aria-label="Audit history filters">
            <div>
              <Label for="equipment-audit-event">Event type</Label>
              <Input
                id="equipment-audit-event"
                type="select"
                value={eventType}
                onChange={e => setEventType(e.target.value)}
              >
                <option value="">All events</option>
                <option value="equipment">Equipment edits</option>
                <option value="update">Updates</option>
                <option value="purchase">Purchases</option>
                <option value="attachment">Attachments</option>
              </Input>
            </div>
            <div>
              <Label for="equipment-audit-from">From date</Label>
              <Input
                id="equipment-audit-from"
                type="date"
                value={from}
                onChange={e => setFrom(e.target.value)}
              />
            </div>
            <div>
              <Label for="equipment-audit-to">To date</Label>
              <Input
                id="equipment-audit-to"
                type="date"
                value={to}
                onChange={e => setTo(e.target.value)}
              />
            </div>
            {filtersActive && (
              <Button
                type="button"
                color="secondary"
                outline
                onClick={() => {
                  setEventType('');
                  setFrom('');
                  setTo('');
                }}
              >
                Clear filters
              </Button>
            )}
          </div>
        )}
        {entries.length === 0 && (
          <p className={styles.emptyRecords}>No detail edits recorded yet.</p>
        )}
        {invalidRange && (
          <p role="alert" className={styles.emptyRecords}>
            From date must be on or before To date.
          </p>
        )}
        {!invalidRange && filtersActive && visibleEntries.length === 0 && (
          <p role="status" className={styles.emptyRecords}>
            No audit entries match these filters.
          </p>
        )}
        {visibleEntries.length > 0 && (
          <Table responsive className={styles.recordTable}>
            <thead>
              <tr>
                <th scope="col">Timestamp</th>
                <th scope="col">User</th>
                <th scope="col">Field</th>
                <th scope="col">Old value</th>
                <th scope="col">New value</th>
                <th scope="col">Upload category</th>
              </tr>
            </thead>
            <tbody>
              {visibleEntries.map(
                ({ _id, timestamp, actor, field, oldValue, newValue, uploadCategory }) => (
                  <tr key={_id}>
                    <td>
                      <time dateTime={timestamp}>{new Date(timestamp).toLocaleString()}</time>
                    </td>
                    <td>{actorName(actor)}</td>
                    <td className={styles.recordValue}>
                      {field === 'project' ? 'Project' : fieldLabels[field] || field}
                    </td>
                    <td className={styles.recordValue}>{displayValue(field, oldValue)}</td>
                    <td className={styles.recordValue}>{displayValue(field, newValue)}</td>
                    <td>{uploadCategory || '—'}</td>
                  </tr>
                ),
              )}
            </tbody>
          </Table>
        )}
      </div>
    </section>
  );
}

export default EquipmentAuditHistory;
