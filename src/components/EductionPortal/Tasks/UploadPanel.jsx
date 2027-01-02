import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import classnames from 'classnames';
import styles from './UploadPanel.module.css';

/* Small inline icons */
const CloudUp = ({ className, stroke = '#111' }) => (
  <svg className={className} viewBox="0 0 24 24" width="28" height="28" aria-hidden>
    <path
      d="M6 19h12a4 4 0 0 0 0-8h-.5a6 6 0 0 0-11.6-2A4.5 4.5 0 0 0 6 19Z"
      fill="none"
      stroke={stroke}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M12 14V8M9.5 10.5 12 8l2.5 2.5"
      fill="none"
      stroke={stroke}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const UploadIcon = ({ stroke = '#111' }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
    <path
      d="M12 16V6M8.5 9.5 12 6l3.5 3.5M4 18h16"
      fill="none"
      stroke={stroke}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/**
 * Props:
 * - id (string) : optional DOM id for scrollIntoView
 * - maxBytes (number) : default 10MB limit per file
 * - uploadFile(file, onProgress) : async, sends one file to the server and resolves with the saved record
 * - onFilesUploaded(records[]) : called with the records of files that uploaded successfully
 * - disabled (bool) / disabledReason (string) : block uploads, e.g. until a task is selected
 */
export default function UploadPanel({ 
  id,
  maxBytes = 10 * 1024 * 1024,
  uploadFile,
  onFilesUploaded,
  disabled = false,
  disabledReason = '', }) {
  const darkMode = useSelector(state => state.theme?.darkMode);
  const iconStroke = darkMode ? '#e0e0e0' : '#111';
  const inputRef = useRef(null);

  const [pendingFiles, setPendingFiles] = useState([]); // File[]
  const [isDragOver, setIsDragOver] = useState(false);

  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [currentName, setCurrentName] = useState('');
  const [progress, setProgress] = useState(0);

  // Notes – kept (optional)
  const [notes, setNotes] = useState('');

  // file-size error (shown near dropzone)
  const [sizeError, setSizeError] = useState('');
  // server-side upload failures
  const [uploadError, setUploadError] = useState('');

  const addFiles = useCallback(
    fileList => {
      const picked = Array.from(fileList || []).filter(Boolean);
      if (!picked.length) return;

      const tooBig = picked.find(f => f.size > maxBytes);
      if (tooBig) {
        setSizeError('Each file must be ≤ 10MB.');
        return;
      }
      setSizeError('');

      setPendingFiles(cur => {
        const map = new Map(cur.map(f => [`${f.name}|${f.size}`, f]));
        picked.forEach(f => map.set(`${f.name}|${f.size}`, f));
        return Array.from(map.values());
      });
    },
    [maxBytes],
  );

  const onBrowse = e => addFiles(e.target.files);

  // DnD
  const onDrop = e => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer?.files?.length) addFiles(e.dataTransfer.files);
  };
  const onDragEnter = e => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };
  const onDragOver = e => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    if (!isDragOver) setIsDragOver(true);
  };
  const onDragLeave = e => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragOver(false);
  };

  // Prevent browser navigating on outside drop
  useEffect(() => {
    const cancel = ev => {
      ev.preventDefault();
      ev.stopPropagation();
    };
    window.addEventListener('dragover', cancel, false);
    window.addEventListener('drop', cancel, false);
    return () => {
      window.removeEventListener('dragover', cancel, false);
      window.removeEventListener('drop', cancel, false);
    };
  }, []);

  const dzLabel = useMemo(() => {
    if (isUploading && currentName) return `${currentName} is uploading…`;
    if (pendingFiles.length > 0) return `${pendingFiles.length} file(s) selected`;
    return 'Drag & Drop';
  }, [isUploading, currentName, pendingFiles.length]);

  const doUpload = async () => {
    if (!pendingFiles.length || isUploading || disabled || !uploadFile) return;
    setIsUploading(true);
    setUploadError('');

    const uploaded = [];
    const failed = [];
    const errors = [];
    // Upload sequentially so progress reflects one file at a time.
    for (let i = 0; i < pendingFiles.length; i += 1) {
      const file = pendingFiles[i];
      setCurrentName(file.name);
      setProgress(0);
      try {
        // eslint-disable-next-line no-await-in-loop
        const record = await uploadFile(file, setProgress);
        if (record) uploaded.push(record);
      } catch (err) {
        failed.push(file);
        errors.push(err?.message || `Failed to upload ${file.name}.`);
      }
    }

    setIsUploading(false);
    setCurrentName('');
    setProgress(0);
    // Keep failed files selected so the student can retry.
    setPendingFiles(failed);
    if (errors.length) setUploadError(errors.join(' '));
    // eslint-disable-next-line testing-library/no-node-access
    if (inputRef.current) inputRef.current.value = '';

    if (uploaded.length) onFilesUploaded?.(uploaded);
  };

  // ---------- A11y: label ↔ control association ----------
  const notesInputId = 'notes-to-teacher';

  return (
    <div className={`${styles.outer}`} id={id}>
      {/* DROP ZONE */}
      <div
        className={classnames(styles.dropzone, {
          [styles.dropzoneDark]: darkMode,
          [styles.over]: isDragOver,
        })}
        onDrop={onDrop}
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        role="button"
        tabIndex={0}
        onKeyDown={e => {
          // eslint-disable-next-line testing-library/no-node-access
          if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click();
        }}
        aria-label="File upload drop zone"
      >
        <CloudUp className={`${styles.cloud}`} stroke={iconStroke} />
        <div className={classnames(styles.dzTitle, { [styles.dzTitleDark]: darkMode })}>
          {dzLabel}
        </div>

        {isUploading ? (
          <div className={`${styles.progressWrap}`} aria-live="polite">
            <div
              className={classnames(styles.progressTrack, { [styles.progressTrackDark]: darkMode })}
            >
              <div className={`${styles.progressFill}`} style={{ width: `${progress}%` }} />
            </div>
            <div className={classnames(styles.progressPct, { [styles.progressPctDark]: darkMode })}>
              {progress}%
            </div>
          </div>
        ) : (
          <>
            <div className={classnames(styles.or, { [styles.orDark]: darkMode })}>OR</div>
            <div className={`${styles.actions}`}>
              <input
                ref={inputRef}
                type="file"
                multiple
                onChange={onBrowse}
                className={`${styles.hiddenInput}`}
                aria-label="Choose files"
              />
              <button
                type="button"
                className={classnames(styles.browseBtn, { [styles.browseBtnDark]: darkMode })}
                // eslint-disable-next-line testing-library/no-node-access
                onClick={() => inputRef.current?.click()}
              >
                Browse File
              </button>

              <button
                type="button"
                className={classnames(styles.uploadBtn, { [styles.uploadBtnDark]: darkMode })}
                onClick={doUpload}
                disabled={pendingFiles.length === 0 || disabled}
                title={
                  (disabled && disabledReason) ||
                  (pendingFiles.length
                    ? `Upload ${pendingFiles.length} file(s)`
                    : 'Select a file first')
                }
              >
                <UploadIcon stroke={iconStroke} />
                <span>Upload</span>
              </button>
            </div>
          </>
        )}

        {sizeError ? <div className={`${styles.sizeError}`}>{sizeError}</div> : null}
        {uploadError ? (
          <div className={`${styles.sizeError}`} role="alert">
            {uploadError}
          </div>
        ) : null}
        {disabled && disabledReason ? (
          <div className={`${styles.sizeError}`}>{disabledReason}</div>
        ) : null}
      </div>

      {/* Notes to Teacher (optional) */}
      <div className={`${styles.notesBlock}`}>
        <label
          className={classnames(styles.notesLabel, { [styles.notesLabelDark]: darkMode })}
          htmlFor={notesInputId}
        >
          Notes to Teacher <span className={`${styles.muted}`}>(Optional)</span>
        </label>
        <textarea
          id={notesInputId}
          className={classnames(styles.notes, { [styles.notesDark]: darkMode })}
          placeholder="Add any notes for the teacher here"
          value={notes}
          onChange={e => setNotes(e.target.value)}
        />
      </div>
    </div>
  );
}
