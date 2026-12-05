import { useEffect, useState } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../../../utils/URL';

// Cost categories stored on planned and actual cost records
export const COST_CATEGORIES = ['Plumbing', 'Electrical', 'Structural', 'Mechanical'];

// Active BM projects as dropdown options: [{ value: projectId, label: name }], sorted by name
export default function useBMProjectOptions() {
  const [options, setOptions] = useState([]);

  useEffect(() => {
    let cancelled = false;
    axios
      .get(ENDPOINTS.BM_PROJECTS_NAMES)
      .then(res => {
        if (cancelled || !Array.isArray(res.data)) return;
        setOptions(
          res.data
            .filter(p => p?.projectId)
            .map(p => ({ value: String(p.projectId), label: p.projectName || String(p.projectId) }))
            .sort((a, b) => a.label.localeCompare(b.label)),
        );
      })
      .catch(() => {
        // Dropdown falls back to "All" only
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return options;
}
