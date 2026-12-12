import { useEffect, useState } from 'react';

// Loads one report whenever `id` changes and ignores responses that arrive after the id changed.
export default function useReportData(id, fetchReport, errorMessage) {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) {
      setData(null);
      setError(null);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchReport(id)
      .then(report => {
        if (!cancelled) setData(report);
      })
      .catch(err => {
        if (cancelled) return;
        setData(null);
        setError(err?.response?.data?.error || errorMessage);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, fetchReport, errorMessage]);

  return { loading, error, report: data };
}
