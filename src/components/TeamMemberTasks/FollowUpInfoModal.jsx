import { useState, useRef, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCircleInfo } from '@fortawesome/free-solid-svg-icons';
import { useSelector } from 'react-redux';
import styles from './FollowUpInfoModal.module.css';

function FollowUpInfoModal() {
  const darkMode = useSelector(state => state.theme.darkMode);

  const [open, setOpen] = useState(false);
  const btnRef = useRef(null);

  // Keep tooltip width consistent with CSS
  const TOOLTIP_WIDTH = 440;
  const GAP = 8;
  const [pos, setPos] = useState({ top: 0, left: 0, maxWidth: TOOLTIP_WIDTH });

  const computePosition = useCallback(() => {
    const el = btnRef.current;
    if (!el) return;

    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;

    // Never allow tooltip to exceed viewport width
    const clampedWidth = Math.min(TOOLTIP_WIDTH, vw - 24);

    // Place below the icon, clamp horizontally to stay within viewport
    const left = Math.min(Math.max(12, r.left), vw - clampedWidth - 12);
    const top = r.bottom + GAP;

    setPos({ top, left, maxWidth: clampedWidth });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;

    computePosition();

    const onScroll = () => computePosition();
    const onResize = () => computePosition();

    // capture phase so it updates even for nested scroll containers
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open, computePosition]);

  return (
    <div className={styles['fu-trigger']}>
      <button
        ref={btnRef}
        type="button"
        className={styles['followup-info-modal-button']}
        aria-label="Follow up info"
        onMouseEnter={() => setOpen(true)}
        onFocus={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onBlur={() => setOpen(false)}
      >
        <FontAwesomeIcon
          className={styles['fu-btn-icon']}
          icon={faCircleInfo}
          style={{ color: darkMode ? 'silver' : 'black' }}
        />
      </button>

      {open &&
        createPortal(
          <div
            className={`${styles['fu-tooltip']} ${
              darkMode ? styles['fu--dark'] : styles['fu--light']
            }`}
            style={{ top: pos.top, left: pos.left, maxWidth: pos.maxWidth }}
            onMouseEnter={() => setOpen(true)}
            onMouseLeave={() => setOpen(false)}
          >
            <div className="mb-3">
              Use this box to track follow-ups on a task. Everyone except volunteers can see it, and
              a change shows for all of them.
            </div>
            <div className="mb-3">
              Progress is the hours logged compared to the task&apos;s estimated hours (for example,
              5 of 10 hours is 50%).
            </div>
            <div className="mb-3">
              Unchecked: a green outline means progress is under 50%. A red outline with a pink fill
              means progress passed 50%, 75%, 90%, or 100%. Check in with the person.
            </div>
            <div className="mb-3">
              Solid green: you followed up and the person is on track. The box stays green until
              progress passes the next threshold (50%, 75%, 90%, 100%), then turns red again.
            </div>
            <div className="mb-3">
              Check mark: the task is done and accepted as complete. You can set it at any time.
              Thresholds never clear it.
            </div>
            <div className="mb-3">
              Check mark with a yellow warning triangle: time was logged after the task was accepted
              as complete. Click the triangle to acknowledge it. The check mark stays, and the
              triangle comes back only if more time is logged.
            </div>
            <div className="mb-3">
              Click the box to move it along: unchecked or red, then green, then check mark, then
              unchecked again.
            </div>
            <div className="mb-3">
              The red number next to this icon counts how many times the task&apos;s estimated hours
              were increased. Lowering the estimate does not add to it. Click it to see the
              task&apos;s change history. Only users with permission can see this number.
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

export default FollowUpInfoModal;
