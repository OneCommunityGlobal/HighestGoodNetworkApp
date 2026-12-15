import { useCallback, useEffect, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import moment from 'moment-timezone';
import { checkInAttendee, getCheckInCodes } from '~/actions/attendanceActions';
import styles from './OnSiteCheckIn.module.css';

const SCAN_INTERVAL_MS = 300;
const REPEAT_SCAN_COOLDOWN_MS = 3000;

const RESULT_MESSAGES = {
  invalid: 'This is not a valid check-in code.',
  wrong_event: 'This code belongs to a different event.',
  not_registered: 'This person is not registered for this event.',
  not_open: 'Check-in has not opened yet for this event.',
  expired: 'Check-in for this event has closed.',
  cancelled: 'This registration was cancelled.',
  event_inactive: 'This event is no longer active.',
  not_in_person: 'On-site check-in is only available for in-person events.',
  forbidden: 'You do not have permission to scan check-ins.',
};

const formatTime = value => (value ? moment(value).format('h:mm A') : '');

const toFeedback = response => {
  const { status, data = {} } = response;
  const name = data.record?.participantName || 'Attendee';

  if (data.result === 'checked_in') {
    return {
      tone: 'success',
      text: `${name} checked in at ${formatTime(data.record?.checkInTime)}.`,
    };
  }
  if (data.result === 'already_checked_in') {
    return {
      tone: 'warning',
      text: `${name} was already checked in at ${formatTime(data.record?.checkInTime)}.`,
    };
  }
  if (status === 403) return { tone: 'error', text: RESULT_MESSAGES.forbidden };
  if (RESULT_MESSAGES[data.result]) return { tone: 'error', text: RESULT_MESSAGES[data.result] };
  return { tone: 'error', text: 'Check-in could not be saved. Scan the code again to retry.' };
};

const supportsCameraScan = () =>
  typeof globalThis.BarcodeDetector === 'function' &&
  Boolean(globalThis.navigator?.mediaDevices?.getUserMedia);

function OnSiteCheckIn({ eventId, isInPerson, darkMode, onCheckedIn }) {
  const [method, setMethod] = useState('qr');
  const [code, setCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const [codes, setCodes] = useState(null);
  const [codesError, setCodesError] = useState(null);

  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);
  const inFlightRef = useRef(false);
  const lastScanRef = useRef({ code: null, at: 0 });
  const codesLoadedRef = useRef(false);

  const loadCodes = useCallback(async () => {
    setCodesError(null);
    const response = await getCheckInCodes(eventId);
    if (response?.status >= 400) {
      setCodesError(response.message || 'Could not load check-in codes.');
      return;
    }
    codesLoadedRef.current = true;
    setCodes(response.data || []);
  }, [eventId]);

  const submitCode = useCallback(
    async (rawCode, scanMethod) => {
      const trimmed = rawCode.trim();
      if (!trimmed || inFlightRef.current) return;

      inFlightRef.current = true;
      setSubmitting(true);
      setFeedback(null);

      try {
        const response = await checkInAttendee(eventId, trimmed, scanMethod);
        const next = toFeedback(response);
        setFeedback(next);

        if (next.tone === 'error') {
          // Keep the code so staff can retry after a failed save.
          setCode(trimmed);
        } else {
          setCode('');
          if (onCheckedIn) await onCheckedIn();
          // Keep the open codes list in step with the saved statuses.
          if (codesLoadedRef.current) await loadCodes();
        }
      } finally {
        inFlightRef.current = false;
        setSubmitting(false);
        inputRef.current?.focus();
      }
    },
    [eventId, onCheckedIn, loadCodes],
  );

  const stopCamera = useCallback(() => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  // The video element mounts after cameraOn flips, so attach the stream here.
  useEffect(() => {
    if (!cameraOn || !videoRef.current || !streamRef.current) return;
    videoRef.current.srcObject = streamRef.current;
    videoRef.current.play().catch(() => {});
  }, [cameraOn]);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await globalThis.navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOn(true);

      const detector = new globalThis.BarcodeDetector({ formats: ['qr_code'] });
      timerRef.current = setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2 || inFlightRef.current) return;
        try {
          const [found] = await detector.detect(videoRef.current);
          const value = found?.rawValue;
          if (!value) return;

          const now = Date.now();
          const last = lastScanRef.current;
          if (value === last.code && now - last.at < REPEAT_SCAN_COOLDOWN_MS) return;
          lastScanRef.current = { code: value, at: now };

          await submitCode(value, 'qr');
        } catch {
          // Ignore frames the detector cannot read.
        }
      }, SCAN_INTERVAL_MS);
    } catch {
      setCameraError('Camera access was blocked or is unavailable. Use the code field instead.');
      stopCamera();
    }
  };

  const handleSubmit = event => {
    event.preventDefault();
    submitCode(code, method);
  };

  const copyCode = value => globalThis.navigator?.clipboard?.writeText(value);

  if (!isInPerson) {
    return (
      <section className={`${styles.panel} ${darkMode ? styles.darkMode : ''}`}>
        <h2>On-site Check-in</h2>
        <p className={styles.hint}>On-site check-in is only available for in-person events.</p>
      </section>
    );
  }

  return (
    <section
      className={`${styles.panel} ${darkMode ? styles.darkMode : ''}`}
      aria-labelledby="onsite-checkin-title"
    >
      <header className={styles.header}>
        <div>
          <h2 id="onsite-checkin-title">On-site Check-in</h2>
          <p className={styles.hint}>
            Scan an attendee&apos;s QR code or bracelet. Each person is recorded once.
          </p>
        </div>
        <fieldset className={styles.methodToggle}>
          <legend className={styles.srOnly}>Check-in method</legend>
          {[
            { value: 'qr', label: 'QR code' },
            { value: 'bracelet', label: 'Bracelet' },
          ].map(option => (
            <label key={option.value}>
              <input
                type="radio"
                name="checkin-method"
                value={option.value}
                checked={method === option.value}
                onChange={() => setMethod(option.value)}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      </header>

      <form className={styles.form} onSubmit={handleSubmit}>
        <label htmlFor="checkin-code">
          {method === 'bracelet' ? 'Attendee bracelet code' : 'Attendee QR code'}
        </label>
        <div className={styles.inputRow}>
          <input
            id="checkin-code"
            ref={inputRef}
            type="text"
            autoComplete="off"
            spellCheck={false}
            value={code}
            onChange={event => setCode(event.target.value)}
            placeholder="Scan with a handheld scanner or paste the code"
            disabled={submitting}
          />
          <button type="submit" disabled={submitting || !code.trim()}>
            {submitting ? 'Saving…' : 'Check in'}
          </button>
          {method === 'qr' && supportsCameraScan() && (
            <button
              type="button"
              className={styles.secondary}
              onClick={cameraOn ? stopCamera : startCamera}
            >
              {cameraOn ? 'Stop camera' : 'Scan with camera'}
            </button>
          )}
        </div>
      </form>

      {cameraOn && (
        <video ref={videoRef} className={styles.video} muted playsInline aria-label="Camera" />
      )}
      {cameraError && <p className={styles.error}>{cameraError}</p>}

      <div aria-live="polite" role="status">
        {feedback && (
          <p className={`${styles.feedback} ${styles[feedback.tone]}`}>{feedback.text}</p>
        )}
      </div>

      <details
        className={styles.codes}
        onToggle={e => e.currentTarget.open && !codes && loadCodes()}
      >
        <summary>Check-in codes for printing bracelets or QR badges</summary>
        {codesError && <p className={styles.error}>{codesError}</p>}
        {codes?.length === 0 && <p className={styles.hint}>No registered attendees yet.</p>}
        {codes?.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Participant</th>
                <th>Status</th>
                <th>Code</th>
                <th aria-label="Copy" />
              </tr>
            </thead>
            <tbody>
              {codes.map(entry => (
                <tr key={entry.code}>
                  <td>{entry.participantName}</td>
                  <td>{entry.status}</td>
                  <td className={styles.code}>{entry.code}</td>
                  <td>
                    <button
                      type="button"
                      className={styles.secondary}
                      onClick={() => copyCode(entry.code)}
                      aria-label={`Copy check-in code for ${entry.participantName}`}
                    >
                      Copy
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </details>
    </section>
  );
}

OnSiteCheckIn.propTypes = {
  eventId: PropTypes.string.isRequired,
  isInPerson: PropTypes.bool,
  darkMode: PropTypes.bool,
  onCheckedIn: PropTypes.func,
};

export default OnSiteCheckIn;
