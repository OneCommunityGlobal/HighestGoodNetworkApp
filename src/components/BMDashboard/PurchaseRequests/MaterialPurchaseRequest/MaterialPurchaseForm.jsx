import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { fetchBMProjects } from '~/actions/bmdashboard/projectActions';
import { fetchMaterialTypes } from '~/actions/bmdashboard/invTypeActions';
import { purchaseMaterial } from '~/actions/bmdashboard/materialsActions';
import PurchaseForm from '../PurchaseForm';
import AddMaterialModal from '../../AddMaterial/AddMaterialModal';
import MaterialCatalogPicker from '../../AddMaterial/MaterialCatalogPicker';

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
};

function MaterialPurchaseForm() {
  const dispatch = useDispatch();
  const { state } = useLocation();

  useEffect(() => {
    dispatch(fetchMaterialTypes({ reportError: false }));
  }, [dispatch]);

  return (
    <PurchaseForm
      fetchPrimaryDataAction={fetchBMProjects}
      initialSecondaryId={state?.materialId}
      renderSecondaryPicker={props => <PurchaseMaterialPicker {...props} />}
      submitFormAction={purchaseMaterial}
      primaryDataSelector={state => state.bmProjects}
      secondaryDataSelector={state => state.bmInvTypes.materialCatalog.items}
      errorSelector={state => state.errors}
      formLabels={formLabels}
    />
  );
}

function PurchaseMaterialPicker(props) {
  const [materialName, setMaterialName] = useState('');
  const selectRef = useRef(null);
  const close = () => setMaterialName('');

  return (
    <>
      <MaterialCatalogPicker {...props} selectRef={selectRef} onCreate={setMaterialName} />
      <AddMaterialModal
        mode="catalog"
        isAMOpen={Boolean(materialName)}
        initialName={materialName}
        toggle={close}
        onClosed={() => selectRef.current?.focus()}
        onCreated={material => {
          props.onSelect(material._id);
          close();
        }}
      />
    </>
  );
}

export default MaterialPurchaseForm;
