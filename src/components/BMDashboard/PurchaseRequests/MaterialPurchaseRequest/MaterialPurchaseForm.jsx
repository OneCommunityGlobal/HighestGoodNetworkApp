import { fetchBMProjects } from '~/actions/bmdashboard/projectActions';
import { fetchMaterialTypes } from '~/actions/bmdashboard/invTypeActions';
import {
  purchaseMaterial,
  fetchMaterialCostEstimate,
} from '~/actions/bmdashboard/materialsActions';
import PurchaseForm from '../PurchaseForm';

const formLabels = {
  headerText: 'Purchase Request: Materials',
  headerSubText:
    'Important: This form initiates a purchase request for approval/action by project admins.',
  primarySelectLabel: 'Project',
  primarySelectDefaultOption: 'Select Project...',
  secondarySelectLabel: 'Material',
  secondarySelectDefaultOption: 'Select Material...',
  quantityLabel: 'Quantity',
  priorityLabel: 'Priority',
  brandLabel: 'Preferred Brand (optional)',
  neededByLabel: 'Needed By Date',
  justificationLabel: 'Purpose / Justification',
  justificationPlaceholder: 'e.g., Foundation work for Building 3',
  attachmentLabel: 'Attachment (optional)',
};

function MaterialPurchaseForm() {
  return (
    <PurchaseForm
      fetchPrimaryDataAction={fetchBMProjects}
      fetchSecondaryDataAction={fetchMaterialTypes}
      submitFormAction={purchaseMaterial}
      primaryDataSelector={state => state.bmProjects}
      secondaryDataSelector={state => state.bmInvTypes.list}
      errorSelector={state => state.errors}
      formLabels={formLabels}
      showPurchaseContext
      fetchCostEstimate={fetchMaterialCostEstimate}
    />
  );
}

export default MaterialPurchaseForm;
