import { useEffect, useMemo, useState } from 'react';
import { buildKpiRequestParams } from '../dashboardQuery';
import { validateKpiResponse } from '~/services/projectKpiService';

// No client is supplied by the production dashboard until the route and authorization are approved.
export default function useProjectKpis(client, projectIds, hasProjectSelection, filters) {
  const key = JSON.stringify({ projectIds, hasProjectSelection, filters });
  const plan = useMemo(() => {
    const input = JSON.parse(key);
    if (!input.filters.startDate || !input.filters.endDate || input.filters.error) return null;
    try {
      return { requests: buildKpiRequestParams(input) };
    } catch (error) {
      return { error: error.message };
    }
  }, [key]);
  const [state, setState] = useState(null);

  useEffect(() => {
    if (!client || !plan?.requests) return undefined;
    const controller = new AbortController();
    let active = true;
    setState({ key, client, status: 'loading' });
    Promise.all(
      plan.requests.map(async request => {
        const response = await client(request, { signal: controller.signal });
        return validateKpiResponse(response, request);
      }),
    )
      .then(responses => {
        if (!active) return;
        const reports = Object.fromEntries(
          responses.flatMap(response =>
            response.projects.map(report => [report.projectId.toLowerCase(), report]),
          ),
        );
        setState({
          key,
          client,
          status: Object.keys(reports).length ? 'success' : 'empty',
          reports,
          reportingPeriod: responses[0].reportingPeriod,
        });
      })
      .catch(error => {
        if (!active || controller.signal.aborted) return;
        controller.abort();
        setState({
          key,
          client,
          status: 'error',
          message: error?.message || 'Unable to load KPI data.',
        });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [client, key, plan]);

  if (!client) return { status: 'disconnected' };
  if (!plan) return { status: 'waiting' };
  if (plan.error) return { status: 'error', message: plan.error };
  if (!state || state.key !== key || state.client !== client) return { status: 'loading' };
  return state;
}
