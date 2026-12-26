import React, { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { loadGuidance, saveGuidance } from './PinterestHelpers';
import styles from './Pinterest.module.css';

const defaultText =
  'Use a clear vertical image, a descriptive title and relevant keywords. Summarize the linked content, add alt text and check the destination and board before scheduling.';
export default function PinterestGuidance({ owner }) {
  const [saved, setSaved] = useState(defaultText);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    loadGuidance()
      .then(({ data }) => {
        if (live) setSaved(data.text || defaultText);
      })
      .catch(() => {
        if (live) setError('Could not load saved guidance. Showing default tips.');
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, []);
  async function save() {
    setBusy(true);
    try {
      const { data } = await saveGuidance(draft.trim());
      setSaved(data.text);
      setDraft(null);
      setError('');
    } catch {
      setError('Could not save guidance. Please try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={styles['pin-card']}>
      <h3>Pinterest posting best practices</h3>
      {error && <p role="alert">{error}</p>}
      {draft === null ? (
        <>
          <p style={{ whiteSpace: 'pre-wrap' }}>{saved}</p>
          {owner && !busy && !error && (
            <button type="button" onClick={() => setDraft(saved)}>
              Edit guidance
            </button>
          )}
        </>
      ) : (
        <>
          <textarea
            aria-label="Posting guidance"
            className={styles['pin-field__input']}
            rows={4}
            maxLength={2000}
            disabled={busy}
            value={draft}
            onChange={event => setDraft(event.target.value)}
          />
          <button type="button" disabled={busy || !draft.trim()} onClick={save}>
            Save guidance
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setDraft(null);
              setError('');
            }}
          >
            Cancel
          </button>
        </>
      )}
    </section>
  );
}
PinterestGuidance.propTypes = { owner: PropTypes.bool.isRequired };
