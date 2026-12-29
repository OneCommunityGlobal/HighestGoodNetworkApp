// Filters survive a refresh (sessionStorage is per-tab and already clears on a fresh visit
// or new tab) but hidden sections never go through here - they always come back on refresh.
export const FILTERS_SESSION_KEY = 'totalOrgSummaryFilters';

export function loadStoredFilters() {
  try {
    const raw = window.sessionStorage.getItem(FILTERS_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    // sessionStorage unavailable or holds corrupted JSON - fall back to the defaults.
    // eslint-disable-next-line no-console
    console.warn('Could not load stored Total Org Summary filters', err);
    return null;
  }
}

export function saveStoredFilters(filters) {
  try {
    window.sessionStorage.setItem(FILTERS_SESSION_KEY, JSON.stringify(filters));
  } catch (err) {
    // sessionStorage unavailable (e.g. private browsing) - filters just won't persist.
  }
}

export function hideSectionInSet(hiddenSections, sectionId) {
  const next = new Set(hiddenSections);
  next.add(sectionId);
  return next;
}
