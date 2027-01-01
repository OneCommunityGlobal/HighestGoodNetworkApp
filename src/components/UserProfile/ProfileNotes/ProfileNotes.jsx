import axios, { isCancel } from 'axios';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button, Modal, ModalBody, ModalHeader, Tooltip } from 'reactstrap';
import { ENDPOINTS } from '~/utils/URL';
import ProfileNotesTrigger from './ProfileNotesTrigger';
import styles from './ProfileNotesTrigger.module.css';

const classifications = ['positive', 'neutral', 'negative'];
const emptyDraft = { body: '', classification: 'neutral' };
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function attribution(note) {
  const edited = note.revision > 1;
  const actor = edited ? note.editedBy : note.createdBy;
  const name = [actor?.firstName, actor?.lastName].filter(Boolean).join(' ') || 'Unknown user';
  const date = dateFormat.format(new Date(edited ? note.updatedAt : note.createdAt));
  return `${edited ? 'Edited' : 'Added'} by ${name} · ${date}`;
}

function historyAttribution(action, actor, at) {
  const name = [actor?.firstName, actor?.lastName].filter(Boolean).join(' ') || 'Unknown user';
  return `${action} by ${name} · ${dateFormat.format(new Date(at))}`;
}

function AuditEntries({ notes, nextCursor, loadAudit }) {
  return (
    <>
      <ul className={styles.noteList}>
        {notes.map(note => (
          <li key={note._id} className={styles.stack}>
            <strong>{note.classification}</strong>
            <p className={styles.noteBody}>{note.body}</p>
            <small>{historyAttribution('Added', note.createdBy, note.createdAt)}</small>
            {(note.edits?.length
              ? note.edits
              : note.editedBy
              ? [{ actor: note.editedBy, at: note.updatedAt }]
              : []
            ).map(({ actor, at }, index) => (
              <small key={`${at}-${index}`}>{historyAttribution('Edited', actor, at)}</small>
            ))}
            {note.deletedAt && (
              <small>{historyAttribution('Deleted', note.deletedBy, note.deletedAt)}</small>
            )}
          </li>
        ))}
      </ul>
      {nextCursor && (
        <Button onClick={() => loadAudit(nextCursor, notes)}>Older notes</Button>
      )}
    </>
  );
}

function NoteEntries({ notes, canEdit, canDelete, onEdit, onDelete }) {
  return (
    <ul className={styles.noteList}>
      {notes.map(note => (
        <li key={note._id} className={styles.stack}>
          <strong>
            <span
              aria-hidden="true"
              className={styles.dot}
              data-classification={note.classification}
            />
            {note.classification}
          </strong>
          <p className={styles.noteBody}>{note.body}</p>
          <small>{attribution(note)}</small>
          {((canEdit && note.canEdit) || canDelete) && (
            <div className={styles.controls}>
              {canEdit && note.canEdit && (
                <Button size="sm" onClick={() => onEdit(note)}>
                  Edit note
                </Button>
              )}
              {canDelete && (
                <Button
                  size="sm"
                  color="danger"
                  onClick={() => {
                    onDelete(note);
                  }}
                >
                  Delete note
                </Button>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export default function ProfileNotes({ subjectId, isSubject, darkMode }) {
  const dialogId = useId();
  const confirmationMessage = useRef(null);
  const noteField = useRef(null);
  const addNoteButton = useRef(null);
  const auditHeading = useRef(null);
  const auditButton = useRef(null);
  const auditRequest = useRef(null);
  const helpId = useId().replaceAll(':', '');
  const endpoint = ENDPOINTS.USER_PROFILE_NOTES(subjectId);
  const [summary, setSummary] = useState(null);
  const [open, setOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [classification, setClassification] = useState('');
  const [cursor, setCursor] = useState(null);
  const [page, setPage] = useState(null);
  const [audit, setAudit] = useState(null);
  const [draft, setDraft] = useState(null);
  const [confirmation, setConfirmation] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  const refreshSummary = useCallback(
    async signal => {
      try {
        const { data } = await axios.get(`${endpoint}/summary`, { signal });
        setSummary(data);
      } catch (requestError) {
        if (!isCancel(requestError)) setSummary(null);
      }
    },
    [endpoint],
  );

  useEffect(() => {
    const controller = new AbortController();
    refreshSummary(controller.signal);
    const refreshOnFocus = () => refreshSummary(controller.signal);
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      window.removeEventListener('focus', refreshOnFocus);
      controller.abort();
    };
  }, [refreshSummary, version]);

  useEffect(() => {
    if (!open) return undefined;
    const controller = new AbortController();
    setPage(null);
    axios
      .get(endpoint, {
        params: { classification: classification || undefined, before: cursor },
        signal: controller.signal,
      })
      .then(({ data }) => setPage(data))
      .catch(requestError => {
        if (!isCancel(requestError)) setError('Unable to load work-history notes.');
      });
    return () => controller.abort();
  }, [classification, cursor, endpoint, open, version]);

  useEffect(() => {
    if (!open || !page) return undefined;
    const unread = page.notes
      .filter(note => note.acknowledgedRevision < note.revision)
      .map(note => ({ id: note._id, revision: note.revision }));
    if (!unread.length) return undefined;
    const controller = new AbortController();
    axios
      .post(`${endpoint}/read`, { notes: unread }, { signal: controller.signal })
      .then(() => refreshSummary(controller.signal))
      .catch(requestError => {
        if (!isCancel(requestError)) setError('Unable to update the unread indicator.');
      });
    return () => controller.abort();
  }, [endpoint, open, page, refreshSummary]);

  const showingAudit = Boolean(audit);
  useEffect(() => {
    if (open && showingAudit) auditHeading.current?.focus();
  }, [open, showingAudit]);
  useEffect(() => () => auditRequest.current?.abort(), []);

  const canEdit = Boolean(summary?.canEdit);
  const canDelete = Boolean(summary?.canDelete);
  const hasDraft = Boolean(draft);
  useEffect(() => {
    if (!open || (!canEdit && !canDelete)) return;
    if (confirmation) confirmationMessage.current?.focus();
    else if (hasDraft) noteField.current?.focus();
  }, [canDelete, canEdit, confirmation, hasDraft, open]);
  const close = () => {
    if (busy) return;
    auditRequest.current?.abort();
    setOpen(false);
    setAudit(null);
    setDraft(null);
    setConfirmation(null);
    setError('');
    setPage(null);
    setCursor(null);
    setClassification('');
  };

  async function commit() {
    if (busy || (confirmation === 'delete' ? !canDelete : !canEdit)) return;
    setBusy(true);
    setError('');
    try {
      if (confirmation === 'delete') {
        await axios.delete(`${endpoint}/${draft._id}`, { data: { revision: draft.revision } });
      } else {
        const payload = { body: draft.body, classification: draft.classification, confirmed: true };
        if (draft._id) {
          await axios.patch(`${endpoint}/${draft._id}`, { ...payload, revision: draft.revision });
        } else {
          await axios.post(endpoint, payload);
        }
      }
      setDraft(null);
      setConfirmation(null);
      setCursor(null);
      setVersion(value => value + 1);
    } catch (requestError) {
      setError(
        requestError.response?.status === 409
          ? 'This note has changed. Close the draft and refresh the list before retrying.'
          : 'Unable to save the note change. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function loadAudit(before, existing = []) {
    auditRequest.current?.abort();
    const controller = new AbortController();
    auditRequest.current = controller;
    setError('');
    try {
      const { data } = await axios.get(`${endpoint}/audit`, {
        params: { before },
        signal: controller.signal,
      });
      if (!controller.signal.aborted) setAudit({ ...data, notes: [...existing, ...data.notes] });
    } catch (requestError) {
      if (!isCancel(requestError)) {
        if (requestError.response?.status === 403) {
          setAudit(null);
          await refreshSummary(controller.signal);
        }
        setError('Unable to load note history.');
      }
    }
  }

  const showAudit = showingAudit && canEdit;
  const showConfirmation = !showAudit && Boolean(confirmation);
  const showDraft = !showAudit && !showConfirmation && hasDraft && canEdit;
  const showNotes = !showAudit && !showConfirmation && !showDraft;

  if (!summary && !isSubject) return null;

  return (
    <>
      <ProfileNotesTrigger
        darkMode={darkMode}
        hasNotes={summary?.hasNotes}
        unreadClassification={summary?.unreadClassification}
        onOpen={() => setOpen(true)}
      />
      <button
        type="button"
        id={helpId}
        className={styles.trigger}
        data-theme={darkMode ? 'dark' : 'light'}
        aria-label="About work-history notes"
        onClick={() => setHelpOpen(true)}
      >
        ⓘ
      </button>
      <Tooltip
        target={helpId}
        isOpen={helpOpen}
        toggle={() => setHelpOpen(value => !value)}
        trigger="hover focus"
      >
        Color-coded work-history notes for performance tracking. Editing is enabled by default for
        Owner, Admin, and Manager roles. Notes here are visible to the individual and all others
        with editing access for this function.
      </Tooltip>
      <Modal
        isOpen={open}
        toggle={close}
        labelledBy={dialogId}
        scrollable
        trapFocus
        fade={false}
        className={styles.notesModal}
        contentClassName={darkMode ? styles.darkDialog : undefined}
      >
        <ModalHeader toggle={close}>
          <span id={dialogId}>Work History Notes</span>
        </ModalHeader>
        <ModalBody>
          {error && (
            <div role="alert">
              {error}{' '}
              <Button
                size="sm"
                onClick={() => {
                  setError('');
                  setVersion(value => value + 1);
                }}
              >
                Refresh
              </Button>
            </div>
          )}
          {showAudit && (
            <section aria-label="Note history" className={styles.stack}>
              <h3 ref={auditHeading} tabIndex={-1}>
                Note history
              </h3>
              <Button
                size="sm"
                onClick={() => {
                  auditRequest.current?.abort();
                  setAudit(null);
                  requestAnimationFrame(() => auditButton.current?.focus());
                }}
              >
                Back to notes
              </Button>
              <AuditEntries
                notes={audit.notes}
                nextCursor={audit.nextCursor}
                loadAudit={loadAudit}
              />
            </section>
          )}
          {showConfirmation && (
            <section aria-label="Confirm note change" className={styles.stack}>
              <p ref={confirmationMessage} tabIndex={-1}>
                {confirmation === 'delete'
                  ? 'Delete this work-history note? It will no longer be visible in the profile.'
                  : 'One Community is committed to transparency. This note will be visible to the individual and anyone authorized to view their work-history notes.'}
              </p>
              <div className={styles.controls}>
                <Button
                  color={confirmation === 'delete' ? 'danger' : 'primary'}
                  disabled={busy}
                  onClick={commit}
                >
                  {confirmation === 'delete' ? 'Delete note' : 'I Understand, Proceed'}
                </Button>
                <Button
                  disabled={busy}
                  onClick={() => {
                    if (confirmation === 'delete') setDraft(null);
                    setConfirmation(null);
                  }}
                >
                  {confirmation === 'delete' ? 'Cancel' : 'Edit'}
                </Button>
                {confirmation !== 'delete' && (
                  <Button
                    color="danger"
                    disabled={busy}
                    onClick={() => {
                      setDraft(null);
                      setConfirmation(null);
                      requestAnimationFrame(() => addNoteButton.current?.focus());
                    }}
                  >
                    Nevermind, Delete
                  </Button>
                )}
              </div>
            </section>
          )}
          {showDraft && (
            <form
              className={styles.stack}
              onSubmit={event => {
                event.preventDefault();
                setConfirmation('save');
              }}
            >
              <label>
                <span>Classification</span>
                <select
                  value={draft.classification}
                  onChange={event => setDraft({ ...draft, classification: event.target.value })}
                >
                  {classifications.map(value => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span>Note</span>
                <textarea
                  ref={noteField}
                  required
                  maxLength={4000}
                  rows={5}
                  value={draft.body}
                  onChange={event => setDraft({ ...draft, body: event.target.value })}
                />
              </label>
              <div className={styles.controls}>
                <Button type="submit" color="primary" disabled={!draft.body.trim()}>
                  Submit
                </Button>
                <Button type="button" onClick={() => setDraft(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          )}
          {showNotes && (
            <div className={styles.stack}>
              <div className={styles.controls}>
                <label>
                  <span>Filter notes</span>
                  <select
                    value={classification}
                    onChange={event => {
                      setPage(null);
                      setCursor(null);
                      setClassification(event.target.value);
                    }}
                  >
                    <option value="">All classifications</option>
                    {classifications.map(value => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </select>
                </label>
                {canEdit && (
                  <Button innerRef={auditButton} onClick={() => loadAudit()}>
                    <i className="fa fa-history" aria-hidden="true" /> View note history
                  </Button>
                )}
                {canEdit && (
                  <Button innerRef={addNoteButton} color="primary" onClick={() => setDraft(emptyDraft)}>
                    Add note
                  </Button>
                )}
              </div>
              {!page && !error && (
                <p>
                  <output>Loading notes…</output>
                </p>
              )}
              {page?.notes.length === 0 && <p>No notes to display.</p>}
              {!!page?.notes.length && (
                <NoteEntries
                  notes={page.notes}
                  canEdit={canEdit}
                  canDelete={canDelete}
                  onEdit={setDraft}
                  onDelete={note => {
                    setDraft(note);
                    setConfirmation('delete');
                  }}
                />
              )}
              <div className={styles.controls}>
                {cursor && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setPage(null);
                      setCursor(null);
                    }}
                  >
                    Newest notes
                  </Button>
                )}
                {page?.nextCursor && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setCursor(page.nextCursor);
                      setPage(null);
                    }}
                  >
                    Older notes
                  </Button>
                )}
              </div>
            </div>
          )}
        </ModalBody>
      </Modal>
    </>
  );
}
