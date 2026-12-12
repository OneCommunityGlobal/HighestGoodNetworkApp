import { useEffect, useId, useRef, useState } from 'react';
import { useHistory } from 'react-router-dom';
import { Button, Form, FormGroup, Input, Label, Modal, ModalBody, ModalHeader } from 'reactstrap';
import { toast } from 'react-toastify';
import { useDispatch, useSelector } from 'react-redux';
import PropTypes from 'prop-types';
import Joi from 'joi';
import {
  fetchMaterialTypes,
  postBuildingInventoryType,
} from '../../../actions/bmdashboard/invTypeActions';
import { fetchInvUnits } from '../../../actions/bmdashboard/invUnitActions';
import { fetchBMProjects } from '../../../actions/bmdashboard/projectActions';
import { fetchAllMaterials } from '../../../actions/bmdashboard/materialsActions';
import { MaterialSupplierDetails } from './MaterialSupplierDetails';
import {
  listRegistrationProjects,
  materialRequestError,
  registerProjectMaterial,
} from './materialRegistrationApi';
import { boxStyle } from '../../../styles';
import MaterialCatalogPicker, { normalizeMaterialName } from './MaterialCatalogPicker';
import styles from './AddMaterial.module.css';

const shortMaterialNameError = 'Material name must be at least 3 characters.';
const newMaterialName = Joi.string()
  .trim()
  .min(3)
  .required()
  .label('Material name')
  .messages({
    'string.empty': shortMaterialNameError,
    'string.min': shortMaterialNameError,
  });

const schema = Joi.object({
  name: newMaterialName.max(15),
  unit: Joi.string()
    .trim()
    .min(1)
    .max(15)
    .required()
    .label('Unit'),
  description: Joi.string()
    .trim()
    .min(5)
    .max(150)
    .required()
    .label('Description'),
});

const registrationSchema = Joi.object({
  name: newMaterialName.max(150),
  unit: Joi.string()
    .trim()
    .max(50)
    .required()
    .label('Unit'),
  description: Joi.string()
    .trim()
    .max(150)
    .required()
    .label('Description'),
});

const emptyDraft = { name: '', unit: '', description: '' };
const customUnitOption = '__custom_unit__';

function validateNewMaterial(draft, inventoryMode, items) {
  const draftSchema = inventoryMode ? registrationSchema : schema;
  const { error, value } = draftSchema.validate(draft, { abortEarly: false });
  const fieldErrors = {};
  error?.details.forEach(detail => {
    fieldErrors[detail.path[0]] = detail.message;
  });
  if (
    !fieldErrors.name &&
    items.some(item => normalizeMaterialName(item.name) === normalizeMaterialName(draft.name))
  ) {
    fieldErrors.name = 'A material with this name already exists in the catalog.';
  }
  return { value, fieldErrors };
}

function validateRegistration({
  creating,
  items,
  selectedId,
  projects,
  projectStatus,
  projectId,
  supplier,
}) {
  const fieldErrors = {};
  if (!creating && !items.some(item => item._id === selectedId)) {
    fieldErrors.catalog = 'Select a material from the catalog.';
  }
  if (projectStatus !== 'ready' || !projects.some(project => project._id === projectId)) {
    fieldErrors.project = 'Select an available project.';
  }
  if (!supplier || supplier.length > 150) {
    fieldErrors.supplier = 'Enter a supplier name of 1 to 150 characters.';
  }
  return fieldErrors;
}

function renderSuccessContent(saved, inventoryMode, successHeading, history, stayHere) {
  let successMessage;
  let savedMaterialId;
  if (inventoryMode) {
    successMessage = saved.projectInventory.created
      ? 'Material registered in project inventory.'
      : 'This material and supplier were already registered in the project inventory.';
    savedMaterialId = saved.materialSupplier.material.id;
  } else {
    successMessage = `Material type "${saved.name}" was added to the catalog.`;
    savedMaterialId = saved._id;
  }

  return (
    <div>
      <output
        className={`d-block mb-3 ${styles.successMessage}`}
        ref={successHeading}
        tabIndex={-1}
      >
        {successMessage}
      </output>
      {inventoryMode && (
        <>
          <p>
            Stock bought {saved.projectInventory.stockBought} · Available{' '}
            {saved.projectInventory.stockAvailable} · Used {saved.projectInventory.stockUsed} ·
            Wasted {saved.projectInventory.stockWasted}
          </p>
          <MaterialSupplierDetails initialAssociation={saved.materialSupplier} />
        </>
      )}
      <div className={styles.navigationActions}>
        <Button color="primary" onClick={() => history.push('/bmdashboard/inventorytypes')}>
          View All Inventory Types
        </Button>
        <Button
          color="success"
          onClick={() =>
            history.push('/bmdashboard/materials/purchase', {
              materialId: savedMaterialId,
            })
          }
        >
          Start Purchase Request
        </Button>
        <Button color="secondary" onClick={stayHere}>
          Stay on Current Page
        </Button>
      </div>
    </div>
  );
}

function renderProjectFeedback(status, projectCount, retry) {
  if (status === 'loading') {
    return <output className="d-block mb-3">Loading projects…</output>;
  }
  if (status === 'ready' && !projectCount) {
    return <output className="d-block mb-3">No projects available.</output>;
  }
  if (status === 'error') {
    return (
      <>
        <p role="alert">Could not load projects.</p>
        <Button type="button" outline onClick={retry}>
          Retry projects
        </Button>
      </>
    );
  }
  return null;
}

function getFormContainerClassName(inModal, darkMode) {
  if (inModal) return undefined;
  return darkMode
    ? `${styles.addMaterialContainer} ${styles.darkDialog}`
    : styles.addMaterialContainer;
}

export default function AddMaterialForm({
  mode,
  initialName,
  inModal,
  onCancel,
  onCreated,
  onSavingChange,
}) {
  const dispatch = useDispatch();
  const history = useHistory();
  const id = useId();
  const inventoryMode = mode === 'inventory';
  const isManager = useSelector(state => state.auth.user.role === 'Manager');
  const [projects, setProjects] = useState([]);
  const [projectStatus, setProjectStatus] = useState('loading');
  const [projectRetry, setProjectRetry] = useState(0);
  const [projectId, setProjectId] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [generateSku, setGenerateSku] = useState(false);
  const attempt = useRef(null);
  const { items, status } = useSelector(state => state.bmInvTypes.materialCatalog);
  const units = useSelector(state => state.bmInvUnits.list);
  const createdBy = useSelector(state => state.auth.user.email);
  const darkMode = useSelector(state => state.theme?.darkMode);
  const [draft, setDraft] = useState({ ...emptyDraft, name: initialName });
  const [creating, setCreating] = useState(Boolean(initialName));
  const [selectedId, setSelectedId] = useState('');
  const [unitChoice, setUnitChoice] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null);
  const inFlight = useRef(false);
  const nameInput = useRef(null);
  const successHeading = useRef(null);

  useEffect(() => {
    dispatch(fetchMaterialTypes({ reportError: false }));
    dispatch(fetchInvUnits());
  }, [dispatch]);

  useEffect(() => {
    if (!inventoryMode) return undefined;
    let active = true;
    listRegistrationProjects().then(
      available => {
        if (!active) return;
        setProjects(available);
        setProjectStatus('ready');
      },
      () => {
        if (active) setProjectStatus('error');
      },
    );
    return () => {
      active = false;
    };
  }, [inventoryMode, projectRetry]);

  useEffect(() => {
    if (!creating) return undefined;
    const frame = requestAnimationFrame(() => nameInput.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [creating]);

  useEffect(() => {
    if (saved && inModal) successHeading.current?.focus();
  }, [saved, inModal]);

  const updateField = (field, value) => {
    setDraft(previous => ({ ...previous, [field]: value }));
    setErrors(previous => ({ ...previous, [field]: undefined }));
    setSubmitError('');
  };

  const startCreating = name => {
    updateField('name', name);
    setCreating(true);
  };

  const resetForm = () => {
    setDraft(emptyDraft);
    setCreating(false);
    setSelectedId('');
    setUnitChoice('');
    setErrors({});
    setSubmitError('');
  };

  const handleCancel = () => {
    if (inFlight.current) return;
    if (onCancel) onCancel();
    else history.push('/bmdashboard/materials');
  };

  const saveRegistration = async (value, supplier) => {
    const payload = {
      material: creating ? value : { id: selectedId },
      supplier: { name: supplier },
      generateSku: isManager && generateSku,
    };
    const fingerprint = JSON.stringify([projectId, payload]);
    if (attempt.current?.fingerprint !== fingerprint) {
      const key = Array.from(window.crypto.getRandomValues(new Uint8Array(16)), byte =>
        byte.toString(16).padStart(2, '0'),
      ).join('');
      attempt.current = { fingerprint, key };
    }
    const result = await registerProjectMaterial(projectId, payload, attempt.current.key);
    attempt.current = null;
    dispatch(fetchMaterialTypes({ reportError: false }));
    dispatch(fetchAllMaterials());
    dispatch(fetchBMProjects());
    toast.success(
      result.projectInventory.created
        ? 'Material registered in project inventory.'
        : 'Existing project inventory record confirmed.',
      { theme: darkMode ? 'dark' : 'light' },
    );
    resetForm();
    setSupplierName('');
    setGenerateSku(false);
    setSaved(result);
  };

  const saveCatalogMaterial = async value => {
    const result = await dispatch(
      postBuildingInventoryType({ ...value, category: 'Material' }, { publishResult: false }),
    );
    if (result.error) {
      if (result.status === 409) {
        setErrors({ name: result.error });
        dispatch(fetchMaterialTypes({ reportError: false }));
      } else {
        setSubmitError(result.error);
      }
      return;
    }

    toast.success(`Created material type "${result.material.name}".`, {
      theme: darkMode ? 'dark' : 'light',
    });
    dispatch(fetchMaterialTypes({ reportError: false }));
    if (onCreated) onCreated(result.material);
    else {
      resetForm();
      setSaved(result.material);
    }
  };

  const handleSubmit = async event => {
    event.preventDefault();
    event.stopPropagation();
    if (inFlight.current || (!creating && !inventoryMode) || status !== 'ready') return;

    const { value, fieldErrors } = creating
      ? validateNewMaterial(draft, inventoryMode, items)
      : { fieldErrors: {} };
    const supplier = supplierName.trim().replace(/\s+/g, ' ');
    if (inventoryMode) {
      Object.assign(
        fieldErrors,
        validateRegistration({
          creating,
          items,
          selectedId,
          projects,
          projectStatus,
          projectId,
          supplier,
        }),
      );
    }
    setErrors(fieldErrors);
    setSubmitError('');
    if (Object.keys(fieldErrors).length) return;

    inFlight.current = true;
    setSaving(true);
    onSavingChange?.(true);
    try {
      if (inventoryMode) await saveRegistration(value, supplier);
      else await saveCatalogMaterial(value);
    } catch (error) {
      setSubmitError(materialRequestError(error, 'register'));
    } finally {
      inFlight.current = false;
      setSaving(false);
      onSavingChange?.(false);
    }
  };

  const fieldId = field => `${id}-${field}`;
  const errorId = field => `${fieldId(field)}-error`;
  const inputProps = field => ({
    id: fieldId(field),
    invalid: Boolean(errors[field]),
    'aria-describedby': errors[field] ? errorId(field) : undefined,
  });
  const fieldError = field =>
    errors[field] && (
      <div id={errorId(field)} className={styles.materialFormError} role="alert">
        {errors[field]}
      </div>
    );

  const stayHere = () => {
    setSaved(null);
    onCancel?.();
  };

  const successContent = saved
    ? renderSuccessContent(saved, inventoryMode, successHeading, history, stayHere)
    : null;
  const containerClassName = getFormContainerClassName(inModal, darkMode);

  if (inModal && saved) return successContent;

  return (
    <>
      <div className={containerClassName}>
        {!inModal && <h2>Add Material</h2>}
        <p>
          {inventoryMode
            ? 'Register a material and its invoice supplier in a project. Purchase requests are entered separately.'
            : 'This form saves a material type to the catalog. Purchase requests are entered separately.'}
        </p>
        <Form className={styles.addMaterialForm} onSubmit={handleSubmit} noValidate>
          {!creating ? (
            <FormGroup>
              <Label for={fieldId('catalog')}>Search Material Catalog</Label>
              <MaterialCatalogPicker
                id={fieldId('catalog')}
                selectedId={selectedId}
                onSelect={value => {
                  setSelectedId(value);
                  setErrors(previous => ({ ...previous, catalog: undefined }));
                  setSubmitError('');
                }}
                disabled={saving}
                invalid={Boolean(errors.catalog)}
                errorId={errorId('catalog')}
                onCreate={startCreating}
              />
              {fieldError('catalog')}
              {selectedId && <p className="mt-2">This material is already in the catalog.</p>}
            </FormGroup>
          ) : (
            <>
              <FormGroup>
                <Label for={fieldId('name')}>
                  Material Name <span aria-hidden="true">*</span>
                </Label>
                <Input
                  {...inputProps('name')}
                  innerRef={nameInput}
                  value={draft.name}
                  onChange={event => updateField('name', event.target.value)}
                  required
                  disabled={saving}
                />
                {fieldError('name')}
              </FormGroup>
              <FormGroup>
                <Label for={fieldId('unit')}>
                  Unit <span aria-hidden="true">*</span>
                </Label>
                <Input
                  {...inputProps('unit')}
                  type="select"
                  value={unitChoice}
                  disabled={saving}
                  required
                  onChange={event => {
                    const value = event.target.value;
                    setUnitChoice(value);
                    updateField('unit', value === customUnitOption ? '' : value);
                  }}
                >
                  <option value="">Select a unit</option>
                  {[...new Set(units.map(unit => unit.unit))].map(unit => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                  <option value={customUnitOption}>Other</option>
                </Input>
                {unitChoice === customUnitOption && (
                  <>
                    <Label className="mt-2" for={fieldId('custom-unit')}>
                      Custom Unit
                    </Label>
                    <Input
                      {...inputProps('unit')}
                      id={fieldId('custom-unit')}
                      value={draft.unit}
                      required
                      disabled={saving}
                      onChange={event => updateField('unit', event.target.value)}
                    />
                  </>
                )}
                {fieldError('unit')}
              </FormGroup>
              <FormGroup>
                <Label for={fieldId('description')}>
                  Material Description <span aria-hidden="true">*</span>
                </Label>
                <Input
                  {...inputProps('description')}
                  type="textarea"
                  rows={inventoryMode && inModal ? 3 : 4}
                  value={draft.description}
                  onChange={event => updateField('description', event.target.value)}
                  aria-describedby={
                    errors.description ? errorId('description') : fieldId('description-limit')
                  }
                  required
                  disabled={saving}
                />
                <small id={fieldId('description-limit')}>Up to 150 characters.</small>
                {fieldError('description')}
              </FormGroup>
              {inventoryMode && (
                <Button
                  type="button"
                  outline
                  className="mb-3"
                  disabled={saving}
                  onClick={() => setCreating(false)}
                >
                  Back to material search
                </Button>
              )}
              {status === 'loading' && (
                <output className="d-block mb-3">Checking the material catalog…</output>
              )}
              {status === 'error' && (
                <div>
                  <p role="alert">Could not check the catalog for duplicate materials.</p>
                  <Button
                    type="button"
                    outline
                    onClick={() => dispatch(fetchMaterialTypes({ reportError: false }))}
                  >
                    Retry catalog search
                  </Button>
                </div>
              )}
            </>
          )}
          {inventoryMode && (
            <>
              <FormGroup>
                <Label for={fieldId('project')}>Project</Label>
                <Input
                  {...inputProps('project')}
                  type="select"
                  required
                  value={projectId}
                  disabled={saving || projectStatus !== 'ready' || !projects.length}
                  onChange={event => {
                    setProjectId(event.target.value);
                    setErrors(previous => ({ ...previous, project: undefined }));
                    setSubmitError('');
                  }}
                >
                  <option value="">Select a project</option>
                  {projects.map(project => (
                    <option key={project._id} value={project._id}>
                      {project.name}
                    </option>
                  ))}
                </Input>
                {fieldError('project')}
                {renderProjectFeedback(projectStatus, projects.length, () => {
                  setProjectStatus('loading');
                  setProjectRetry(count => count + 1);
                })}
              </FormGroup>
              <FormGroup>
                <Label for={fieldId('supplier')}>Supplier name from invoice</Label>
                <Input
                  {...inputProps('supplier')}
                  required
                  value={supplierName}
                  disabled={saving}
                  onChange={event => {
                    setSupplierName(event.target.value);
                    setErrors(previous => ({ ...previous, supplier: undefined }));
                    setSubmitError('');
                  }}
                />
                {fieldError('supplier')}
              </FormGroup>
              {isManager && (
                <FormGroup check className="mb-3">
                  <Input
                    id={fieldId('generate')}
                    type="checkbox"
                    checked={generateSku}
                    disabled={saving}
                    onChange={event => {
                      setGenerateSku(event.target.checked);
                      setSubmitError('');
                    }}
                  />
                  <Label for={fieldId('generate')} check>
                    Generate SKU if unassigned
                  </Label>
                </FormGroup>
              )}
            </>
          )}
          <p className={styles.createdby}>Created by {createdBy}</p>
          {submitError && (
            <p className={styles.materialFormError} role="alert">
              {submitError}
            </p>
          )}
          {saving && (
            <output className="d-block mb-3">
              {inventoryMode ? 'Registering material…' : 'Saving material type…'}
            </output>
          )}
          <div className={styles.addMaterialButtons}>
            <Button type="button" outline style={boxStyle} onClick={handleCancel} disabled={saving}>
              Cancel
            </Button>
            <Button
              type="submit"
              color="primary"
              style={boxStyle}
              disabled={
                (!creating && (!inventoryMode || !selectedId)) || saving || status !== 'ready'
              }
            >
              Submit
            </Button>
          </div>
        </Form>
      </div>
      {!inModal && (
        <Modal
          isOpen={Boolean(saved)}
          toggle={stayHere}
          trapFocus
          labelledBy={fieldId('success-title')}
          contentClassName={darkMode ? styles.darkDialog : undefined}
        >
          <ModalHeader id={fieldId('success-title')} toggle={stayHere}>
            {inventoryMode ? 'Material Registered' : 'Material Added'}
          </ModalHeader>
          <ModalBody>{successContent}</ModalBody>
        </Modal>
      )}
    </>
  );
}

export function AddMaterialRegistration() {
  return <AddMaterialForm mode="inventory" />;
}

AddMaterialForm.propTypes = {
  mode: PropTypes.oneOf(['catalog', 'inventory']),
  initialName: PropTypes.string,
  inModal: PropTypes.bool,
  onCancel: PropTypes.func,
  onCreated: PropTypes.func,
  onSavingChange: PropTypes.func,
};

AddMaterialForm.defaultProps = {
  mode: 'catalog',
  initialName: '',
  inModal: false,
  onCancel: undefined,
  onCreated: undefined,
  onSavingChange: undefined,
};
