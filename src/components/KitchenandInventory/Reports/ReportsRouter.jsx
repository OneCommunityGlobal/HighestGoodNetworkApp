import { Redirect, Route, Switch, useRouteMatch } from 'react-router-dom';
import KitchenReports from './KitchenReports';
import PreservationEfficiency from './PreservationEfficiency';
import ReportPlaceholder from './ReportPlaceholder';

export default function ReportsRouter() {
  const { path } = useRouteMatch();

  return (
    <Switch>
      <Route path={`${path}/overview`} exact>
        <ReportPlaceholder title="Overview" />
      </Route>
      <Route path={`${path}/sustainability`} exact>
        <ReportPlaceholder title="Sustainability Dashboard" />
      </Route>
      <Route path={`${path}/preservation-efficiency`} exact>
        <PreservationEfficiency />
      </Route>
      <Route path={`${path}/forecast-accuracy`} exact>
        <KitchenReports />
      </Route>
      <Redirect to={`${path}/overview`} />
    </Switch>
  );
}
