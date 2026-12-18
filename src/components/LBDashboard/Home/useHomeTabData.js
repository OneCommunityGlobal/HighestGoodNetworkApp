import { useEffect, useMemo, useState } from 'react';
import { fetchListings, fetchBiddings } from './data';
import { buildApiFilters } from './homeApiUtils';

export const HOME_LOAD_ERROR = 'Failed to load data. Please try again later.';
const EMPTY_ITEMS = [];

export function useHomeTabData({
  activeTab,
  currentPage,
  pageSize,
  villageId,
  dateRange,
  enabled,
}) {
  const { startDate, endDate } = dateRange;
  const [result, setResult] = useState(null);
  const request = useMemo(() => {
    if (!enabled) return null;
    return {
      fetcher: activeTab === 'listings' ? fetchListings : fetchBiddings,
      page: currentPage,
      size: pageSize,
      filters: buildApiFilters(villageId, { startDate, endDate }),
    };
  }, [activeTab, currentPage, pageSize, villageId, startDate, endDate, enabled]);

  useEffect(() => {
    if (!request) return undefined;
    let active = true;

    const load = async () => {
      try {
        const { items, pagination, error } = await request.fetcher(
          request.page,
          request.size,
          request.filters,
        );
        if (!active) return;
        setResult({ request, items, totalPages: pagination.totalPages, error });
      } catch {
        if (active) setResult({ request, error: true });
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [request]);

  const current = result?.request === request ? result : null;
  return {
    items: current?.items || EMPTY_ITEMS,
    totalPages: current?.totalPages || 1,
    isLoading: Boolean(request && !current),
    error: current?.error ? HOME_LOAD_ERROR : null,
  };
}
