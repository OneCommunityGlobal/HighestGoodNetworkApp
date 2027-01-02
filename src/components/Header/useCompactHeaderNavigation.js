import { useLayoutEffect, useRef } from 'react';
import styles from './Header.module.css';

const navigationWidth = '--header-navigation-width';

export default function useCompactHeaderNavigation() {
  const navigationRef = useRef(null);

  useLayoutEffect(() => {
    const navigation = navigationRef.current;
    const row = navigation?.closest(`.${styles.headerRow}`);
    if (!row || typeof ResizeObserver === 'undefined') return undefined;

    let frame;
    const observed = new Set();
    const resizeObserver = new ResizeObserver(schedule);

    function measure() {
      // Restore the intrinsic layout first so a growing viewport can reunite rows.
      // Reading and restoring the compact width synchronously avoids an intermediate paint.
      row.style.removeProperty(navigationWidth);
      if (getComputedStyle(navigation).display === 'contents') return;

      // Portals choose their own CSS classes; measure the shared navigation marker.
      // Only direct items participate in layout, not nested dropdown contents.
      const items = [
        ...navigation.querySelectorAll('[data-header-navigation] > *'),
        navigation.querySelector(`.${styles.userInfoRow}`),
      ].filter(Boolean);
      const timer = row.querySelector(`.${styles.leftSection}`);
      const current = new Set([row, timer, ...items].filter(Boolean));
      observed.forEach(item => {
        if (!current.has(item)) {
          resizeObserver.unobserve(item);
          observed.delete(item);
        }
      });
      current.forEach(item => {
        if (!observed.has(item)) {
          resizeObserver.observe(item);
          observed.add(item);
        }
      });

      const bounds = items.map(item => item.getBoundingClientRect()).filter(rect => rect.width > 0);
      if (!bounds.length) return;
      // Right-aligned rows share an edge. Their union excludes the unused leading
      // space that a wrapped flex container still includes in its intrinsic width.
      const occupied = Math.ceil(
        Math.max(...bounds.map(rect => rect.right)) - Math.min(...bounds.map(rect => rect.left)),
      );
      row.style.setProperty(navigationWidth, `${occupied}px`);
    }

    function schedule() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    // Roles, labels and asynchronously loaded navigation can change without a resize.
    const mutationObserver = new MutationObserver(schedule);
    mutationObserver.observe(navigation, { childList: true, characterData: true, subtree: true });
    resizeObserver.observe(row);
    observed.add(row);
    measure();

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
      row.style.removeProperty(navigationWidth);
    };
  }, []);

  return navigationRef;
}
