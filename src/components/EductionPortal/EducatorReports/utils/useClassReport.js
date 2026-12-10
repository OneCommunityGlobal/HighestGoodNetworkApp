import { useEffect, useState } from 'react';
import { fetchClassReport } from './reportsApi';

// Loads a class report and ignores responses that arrive after the class changed again.
export const useClassReport = classId => {
  const [state, setState] = useState({ loading: Boolean(classId), data: null, error: null });

  useEffect(() => {
    if (!classId) {
      setState({ loading: false, data: null, error: null });
      return undefined;
    }
    let cancelled = false;
    setState({ loading: true, data: null, error: null });
    fetchClassReport(classId)
      .then(data => {
        if (!cancelled) setState({ loading: false, data, error: null });
      })
      .catch(err => {
        if (!cancelled) {
          setState({
            loading: false,
            data: null,
            error: err?.response?.data?.error || 'Failed to load the class report.',
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [classId]);

  return state;
};
