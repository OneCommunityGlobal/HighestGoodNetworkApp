import { useDispatch, useSelector } from 'react-redux';
import { Spinner } from 'reactstrap';
import hasPermission from '~/utils/permissions';
import { permissions } from '~/utils/constants';
import WeeklySummariesBioView from './WeeklySummariesBioView';
import WeeklySummariesReport from './WeeklySummariesReport';

// Toggle Request Bio without See Weekly Summaries opens the bio view
function WeeklySummariesReportPage(props) {
  const dispatch = useDispatch();
  // Permission checks return false until the role list loads
  const rolesLoaded = useSelector(state => state.role?.roles?.length > 0);

  if (!rolesLoaded) {
    return (
      <div className="d-flex justify-content-center py-5">
        <Spinner color="primary" />
      </div>
    );
  }

  const bioOnly =
    dispatch(hasPermission(permissions.requestBio)) &&
    !dispatch(hasPermission(permissions.getWeeklySummaries));

  return bioOnly ? <WeeklySummariesBioView /> : <WeeklySummariesReport {...props} />;
}

export default WeeklySummariesReportPage;
