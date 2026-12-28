import { useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { createEmailSummary, openMailto } from './emailProjectSummaries';
import { createProjectSummariesPdf, exportProjectSummaries } from './exportProjectSummaries';

function EmailSummaryButton({
  listRef,
  selectedProjectIds,
  projects,
  disabled,
  onBusyChange,
  darkMode,
  reportingPeriod,
}) {
  const [prepared, setPrepared] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const generation = useRef(0);
  const busyRef = useRef(false);
  const selectionKey = JSON.stringify(selectedProjectIds);
  const periodKey = JSON.stringify(reportingPeriod || null);
  const active =
    prepared?.selectionKey === selectionKey && prepared?.projects === projects ? prepared : null;

  const startBusy = () => {
    if (busyRef.current || disabled) return false;
    busyRef.current = true;
    onBusyChange(true);
    return true;
  };
  const stopBusy = () => {
    busyRef.current = false;
    onBusyChange(false);
  };

  useEffect(() => {
    generation.current += 1;
    setPrepared(null);
    setMessage('');
    setError('');
    return () => {
      generation.current += 1;
    };
  }, [selectionKey, projects, periodKey]);

  const currentSummary = generatedAt =>
    createEmailSummary({
      summaries: Array.from(listRef.current?.querySelectorAll('section[data-project-id]') || []),
      selectedProjectIds,
      generatedAt,
      reportingPeriod,
    });

  const validatePrepared = () => {
    if (!active) throw new Error('Select Email Summary again to prepare the current selection.');
    const current = currentSummary(active.generatedAt);
    if (current.body !== active.body) {
      throw new Error('The project summary changed. Select Email Summary again.');
    }
    return current;
  };

  const requestComposer = summary => {
    if (!summary.mailto) {
      setMessage(
        'The summary is too large for an email link. Copy it or download the PDF to attach manually.',
      );
      return;
    }
    try {
      openMailto(summary.mailto);
      setMessage(
        'Email app requested. No PDF is attached. If no app opens, use the email link or copy the summary below.',
      );
    } catch (openError) {
      const problem = `Unable to open the email app: ${openError?.message ||
        'Please use the link below.'}`;
      setError(previous => (previous ? `${previous} ${problem}` : problem));
    }
  };

  const prepareSummary = async () => {
    if (disabled || busyRef.current || !selectedProjectIds.length) return;
    setPrepared(null);
    setError('');
    setMessage('');
    const revision = generation.current;
    let summary;
    const generatedAt = new Date();
    try {
      summary = currentSummary(generatedAt);
    } catch (summaryError) {
      setError(summaryError?.message || 'Unable to prepare the summary.');
      return;
    }
    const next = {
      ...summary,
      summaries: undefined,
      generatedAt,
      selectionKey,
      projects,
      file: null,
    };
    const stillCurrent = () => {
      if (generation.current !== revision) return false;
      try {
        if (currentSummary(generatedAt).body !== summary.body) {
          throw new Error('The project summary changed. Select Email Summary again.');
        }
        return true;
      } catch (validationError) {
        setPrepared(null);
        setMessage('');
        setError(validationError?.message || 'Unable to prepare the current summary.');
        return false;
      }
    };
    setPrepared(next);

    if (
      typeof navigator.share !== 'function' ||
      typeof navigator.canShare !== 'function' ||
      typeof File !== 'function'
    ) {
      requestComposer(next);
      return;
    }

    if (!startBusy()) return;
    setMessage('Preparing a PDF for sharing...');
    try {
      const { blob, filename } = await createProjectSummariesPdf({
        summaries: summary.summaries,
        selectionContext: summary.selectionContext,
        generatedAt,
        reportContext: summary.reportContext,
      });
      if (!stillCurrent()) return;
      const file = new File([blob], filename, { type: 'application/pdf' });
      const shareData = { title: summary.subject, text: summary.body, files: [file] };
      if (!navigator.canShare(shareData)) {
        requestComposer(next);
        return;
      }
      setPrepared({ ...next, file });
      setMessage('PDF ready. Choose Share PDF, or use the email composer without an attachment.');
    } catch (prepareError) {
      if (!stillCurrent()) return;
      setError(
        `Unable to prepare native PDF sharing: ${prepareError?.message || 'Please try again.'}`,
      );
      requestComposer(next);
    } finally {
      stopBusy();
    }
  };

  const sharePdf = async () => {
    let started = false;
    try {
      validatePrepared();
      if (!active.file) throw new Error('The PDF is not ready to share.');
      started = startBusy();
      if (!started) return;
      setError('');
      await navigator.share({ title: active.subject, text: active.body, files: [active.file] });
      setMessage('The share sheet closed. Check your selected app to finish sending.');
    } catch (shareError) {
      if (shareError?.name === 'AbortError') setMessage('Sharing canceled.');
      else
        setError(`Unable to share the PDF: ${shareError?.message || 'Please try the email link.'}`);
    } finally {
      if (started) stopBusy();
    }
  };

  const copySummary = async () => {
    try {
      validatePrepared();
      if (typeof navigator.clipboard?.writeText !== 'function') {
        throw new Error('Clipboard access is unavailable. Select and copy the text below.');
      }
      await navigator.clipboard.writeText(active.body);
      setError('');
      setMessage('Summary copied. Paste it into your email.');
    } catch (copyError) {
      setError(copyError?.message || 'Unable to copy the summary.');
    }
  };

  const downloadPdf = async () => {
    let started = false;
    try {
      const current = validatePrepared();
      started = startBusy();
      if (!started) return;
      setError('');
      await exportProjectSummaries({
        summaries: current.summaries,
        selectionContext: current.selectionContext,
        format: 'pdf',
        generatedAt: active.generatedAt,
        reportContext: current.reportContext,
        includeAvailability: true,
      });
      setMessage('PDF download started. Attach it manually in your email.');
    } catch (downloadError) {
      setError(`Unable to download the PDF: ${downloadError?.message || 'Please try again.'}`);
    } finally {
      if (started) stopBusy();
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn btn-secondary ml-2"
        disabled={disabled || !selectedProjectIds.length}
        onClick={prepareSummary}
      >
        Email Summary
      </button>
      {!selectedProjectIds.length && <p>Select at least one project to email.</p>}
      {message && (
        <p role="status" aria-live="polite">
          {message}
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {active && (
        <div>
          {active.file && (
            <button
              type="button"
              className="btn btn-secondary mr-2"
              disabled={disabled}
              onClick={sharePdf}
            >
              Share PDF
            </button>
          )}
          {active.mailto && (
            <a
              className="btn btn-secondary mr-2"
              href={active.mailto}
              aria-disabled={disabled || undefined}
              onClick={event => {
                if (disabled || busyRef.current) {
                  event.preventDefault();
                  return;
                }
                try {
                  validatePrepared();
                } catch (validationError) {
                  event.preventDefault();
                  setError(validationError?.message || 'Unable to prepare the summary.');
                }
              }}
            >
              Open email composer
            </a>
          )}
          <button
            type="button"
            className="btn btn-secondary mr-2"
            disabled={disabled}
            onClick={copySummary}
          >
            Copy summary
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={disabled}
            onClick={downloadPdf}
          >
            Download PDF for manual attachment
          </button>
          <details>
            <summary>View summary for manual copying</summary>
            <textarea
              aria-label="Summary text to copy"
              className={`form-control ${darkMode ? 'bg-dark text-light' : ''}`}
              readOnly
              rows={8}
              value={active.body}
            />
          </details>
        </div>
      )}
    </>
  );
}

EmailSummaryButton.propTypes = {
  listRef: PropTypes.shape({ current: PropTypes.any }).isRequired,
  selectedProjectIds: PropTypes.arrayOf(PropTypes.string).isRequired,
  projects: PropTypes.array.isRequired,
  disabled: PropTypes.bool,
  onBusyChange: PropTypes.func.isRequired,
  darkMode: PropTypes.bool,
  reportingPeriod: PropTypes.shape({
    startDate: PropTypes.string.isRequired,
    endDate: PropTypes.string.isRequired,
    timezone: PropTypes.string.isRequired,
  }),
};

export default EmailSummaryButton;
