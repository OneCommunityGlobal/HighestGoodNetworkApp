import { useEffect, useRef, useState } from 'react';
import { useHistory } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import Joi from 'joi-browser';
import {
  Form,
  FormGroup,
  Label,
  Input,
  Button,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from 'reactstrap';
import { boxStyle } from '~/styles';
import BMError from '../shared/BMError';
import styles from './PurchaseForm.module.css';

const MAX_JUSTIFICATION_LENGTH = 500;
const MAX_ATTACHMENT_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_ATTACHMENT_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];

// Today as YYYY-MM-DD in the user's local time zone (what <input type="date"> uses).
const getTodayLocal = () => {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

const currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const formatCurrency = value => (value == null ? null : currencyFormatter.format(value));

const formatDate = value => {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

function PurchaseForm({
  fetchPrimaryDataAction,
  fetchSecondaryDataAction,
  submitFormAction,
  primaryDataSelector,
  secondaryDataSelector,
  errorSelector,
  formLabels,
  showPurchaseContext = false,
  fetchCostEstimate,
}) {
  const dispatch = useDispatch();
  const history = useHistory();
  const primaryData = useSelector(primaryDataSelector);
  const secondaryData = useSelector(secondaryDataSelector);
  const errors = useSelector(errorSelector);
  const [primaryId, setPrimaryId] = useState('');
  const [secondaryId, setSecondaryId] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [priority, setPriority] = useState('Low');
  const [brand, setBrand] = useState('');
  const [neededBy, setNeededBy] = useState('');
  const [justification, setJustification] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [costEstimate, setCostEstimate] = useState({ status: 'idle', unitCost: null });
  const attachmentInputRef = useRef(null);
  const [validationError, setValidationError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [submittedData, setSubmittedData] = useState(null);

  // Fetch initial data
  useEffect(() => {
    dispatch(fetchPrimaryDataAction());
    dispatch(fetchSecondaryDataAction());
  }, [dispatch, fetchPrimaryDataAction, fetchSecondaryDataAction]);

  // Set error state based on errors from the store
  useEffect(() => {
    setIsError(Object.entries(errors).length !== 0);
  }, [errors]);

  // Automatically update unit state when secondaryId changes
  useEffect(() => {
    const selectedType = secondaryData.find(item => item._id === secondaryId);
    setUnit(selectedType ? selectedType.unit : '');
  }, [secondaryId, secondaryData]);

  // Look up the estimated unit cost whenever the material changes
  useEffect(() => {
    if (!showPurchaseContext || !fetchCostEstimate || !secondaryId) {
      setCostEstimate({ status: 'idle', unitCost: null });
      return undefined;
    }
    let cancelled = false;
    setCostEstimate({ status: 'loading', unitCost: null });
    fetchCostEstimate(secondaryId)
      .then(data => {
        if (!cancelled) setCostEstimate({ status: 'ready', unitCost: data?.unitCost ?? null });
      })
      .catch(() => {
        if (!cancelled) setCostEstimate({ status: 'error', unitCost: null });
      });
    return () => {
      cancelled = true;
    };
  }, [secondaryId, showPurchaseContext, fetchCostEstimate]);

  useEffect(() => {
    if (validationError) setValidationError('');
  }, [primaryId, secondaryId, quantity, priority, brand, neededBy, justification, attachment]);

  const quantityNum = Number(quantity);
  const estimatedTotalCost =
    costEstimate.unitCost != null && quantityNum > 0
      ? Math.round(costEstimate.unitCost * quantityNum * 100) / 100
      : null;

  const renderEstimate = value => {
    if (costEstimate.status === 'loading') return 'Loading...';
    if (costEstimate.status === 'error') return 'Unavailable';
    if (!secondaryId) return 'Select a material';
    if (costEstimate.unitCost == null) return 'No price history';
    return value == null ? 'Enter a quantity' : formatCurrency(value);
  };

  // Validate individual field
  const validateField = (fieldName, value) => {
    if (fieldName === 'neededBy') {
      return value && value < getTodayLocal() ? 'Needed By date cannot be in the past' : null;
    }
    if (fieldName === 'justification') {
      return value.trim().length > MAX_JUSTIFICATION_LENGTH
        ? `Purpose / Justification must be ${MAX_JUSTIFICATION_LENGTH} characters or fewer`
        : null;
    }
    const schemas = {
      primaryId: Joi.string()
        .required()
        .label('Project'),
      secondaryId: Joi.string()
        .required()
        .label('Material'),
      quantity: Joi.number()
        .greater(0)
        .required()
        .label('Quantity'),
      priority: Joi.string()
        .valid('Low', 'Medium', 'High')
        .required()
        .label('Priority'),
    };

    if (schemas[fieldName]) {
      const { error } = schemas[fieldName].validate(value);
      return error ? error.details[0].message : null;
    }
    return null;
  };

  // Handle field blur for validation
  const handleFieldBlur = (fieldName, value) => {
    const error = validateField(fieldName, value);
    setFieldErrors(prev => ({
      ...prev,
      [fieldName]: error,
    }));
  };

  // Errors for the optional context fields, which Joi does not cover
  const validateContextFields = () => {
    if (!showPurchaseContext) return {};
    const contextErrors = {};
    const neededByError = validateField('neededBy', neededBy);
    if (neededByError) contextErrors.neededBy = neededByError;
    const justificationError = validateField('justification', justification);
    if (justificationError) contextErrors.justification = justificationError;
    if (fieldErrors.attachment) contextErrors.attachment = fieldErrors.attachment;
    return contextErrors;
  };

  const handleAttachmentChange = e => {
    const file = e.target.files?.[0] || null;
    if (!file) {
      setAttachment(null);
      setFieldErrors(prev => ({ ...prev, attachment: null }));
      return;
    }
    let error = null;
    if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type)) {
      error = 'Attachment must be a PDF, PNG, JPG, or JPEG file';
    } else if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
      error = 'Attachment must be 5MB or smaller';
    }
    setAttachment(error ? null : file);
    setFieldErrors(prev => ({ ...prev, attachment: error }));
    if (error && attachmentInputRef.current) attachmentInputRef.current.value = '';
  };

  const clearAttachment = () => {
    setAttachment(null);
    setFieldErrors(prev => ({ ...prev, attachment: null }));
    if (attachmentInputRef.current) attachmentInputRef.current.value = '';
  };

  // Plain JSON when there is no file; multipart when an attachment is included
  const buildPayload = () => {
    const base = { primaryId, secondaryId, quantity, priority, brand };
    if (!showPurchaseContext) return base;
    const fields = { ...base, neededBy, justification: justification.trim() };
    if (!attachment) return fields;
    const formData = new FormData();
    Object.entries(fields).forEach(([key, value]) => formData.append(key, value ?? ''));
    formData.append('attachment', attachment);
    return formData;
  };

  // Form validation logic
  const validateForm = () =>
    Joi.object({
      primaryId: Joi.string()
        .required()
        .label('Project'),
      secondaryId: Joi.string()
        .required()
        .label('Material'),
      quantity: Joi.number()
        .greater(0)
        .required()
        .label('Quantity'),
      priority: Joi.string()
        .valid('Low', 'Medium', 'High')
        .required()
        .label('Priority'),
      brand: Joi.string().allow(''),
    }).validate({ primaryId, secondaryId, quantity, priority, brand }, { abortEarly: false });

  // Reset form to initial state
  const resetForm = () => {
    setPrimaryId('');
    setSecondaryId('');
    setQuantity('');
    setUnit('');
    setPriority('Low');
    setBrand('');
    setNeededBy('');
    setJustification('');
    clearAttachment();
    setValidationError('');
    setFieldErrors({});
  };

  // Handle form submission
  const handleSubmit = async e => {
    e.preventDefault();
    const { error } = validateForm();
    const contextErrors = validateContextFields();

    if (error || Object.keys(contextErrors).length) {
      const errors = { ...contextErrors };
      error?.details.forEach(detail => {
        const fieldName = detail.path[0];
        errors[fieldName] = detail.message;
      });
      setFieldErrors(errors);
      setValidationError('Please fix the errors above before submitting.');
      return;
    }

    setValidationError('');
    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await submitFormAction(buildPayload());

      if (response?.status === 201) {
        // Get project and material names for success message
        const projectName = primaryData.find(p => p._id === primaryId)?.name || 'Unknown Project';
        const materialName =
          secondaryData.find(m => m._id === secondaryId)?.name || 'Unknown Material';

        setSubmittedData({ projectName, materialName });
        toast.success(`Purchase request submitted for ${materialName} on ${projectName}`);
        setShowSuccessModal(true);
      } else if (response?.status === 400 && response?.data) {
        // Backend validation error - show specific error message
        const backendError = response.data;

        if (backendError.field && backendError.message) {
          // Map backend field names to frontend field names
          const fieldMapping = {
            projectId: 'primaryId',
            matTypeId: 'secondaryId',
            quantity: 'quantity',
            priority: 'priority',
            requestorId: 'requestorId',
            neededBy: 'neededBy',
            justification: 'justification',
            attachment: 'attachment',
          };

          const frontendFieldName = fieldMapping[backendError.field] || backendError.field;

          // Set field-specific error
          setFieldErrors(prev => ({
            ...prev,
            [frontendFieldName]: backendError.message,
          }));
          toast.error(backendError.message);
        } else {
          // Generic validation error
          toast.error(backendError.message || 'Validation error. Please check your inputs.');
        }
      } else {
        // Other server errors
        const errorMessage = response?.data?.message || response?.statusText || 'Unknown error';
        toast.error(
          `There was an issue submitting your request. ${errorMessage}. Please try again or contact an admin.`,
        );
      }
    } catch (err) {
      toast.error('Unable to connect. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle "Create Another Request" action
  const handleCreateAnother = () => {
    setShowSuccessModal(false);
    resetForm();
  };

  // Handle "Go to Materials List" action
  const handleGoToMaterials = () => {
    setShowSuccessModal(false);
    history.push('/bmdashboard/materials');
  };

  // Handle cancel action
  const handleCancel = () => {
    history.goBack();
  };

  if (isError) {
    return <BMError errors={errors} />;
  }

  return (
    <main className={`${styles.purchaseRequestContainer}`}>
      <header className={`${styles.purchaseHeader}`}>
        <h2>{formLabels.headerText}</h2>
        <p>{formLabels.headerSubText}</p>
      </header>
      <Form className={`${styles.purchaseForm}`} onSubmit={handleSubmit}>
        <FormGroup>
          <Label for="select-project">
            {formLabels.primarySelectLabel} <span className={styles.requiredIndicator}>*</span>
          </Label>
          <Input
            id="select-project"
            type="select"
            value={primaryId}
            onChange={({ currentTarget }) => {
              setPrimaryId(currentTarget.value);
              if (fieldErrors.primaryId) {
                setFieldErrors(prev => ({ ...prev, primaryId: null }));
              }
            }}
            onBlur={() => handleFieldBlur('primaryId', primaryId)}
            disabled={!primaryData.length || isSubmitting}
            className={fieldErrors.primaryId ? styles.invalidField : ''}
          >
            <option value="">{formLabels.primarySelectDefaultOption}</option>
            {primaryData.map(item => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </Input>
          {fieldErrors.primaryId && (
            <div className={styles.fieldError}>{fieldErrors.primaryId}</div>
          )}
        </FormGroup>

        <FormGroup>
          <Label for="select-material">
            {formLabels.secondarySelectLabel} <span className={styles.requiredIndicator}>*</span>
          </Label>
          <Input
            id="select-material"
            type="select"
            value={secondaryId}
            onChange={({ currentTarget }) => {
              setSecondaryId(currentTarget.value);
              if (fieldErrors.secondaryId) {
                setFieldErrors(prev => ({ ...prev, secondaryId: null }));
              }
            }}
            onBlur={() => handleFieldBlur('secondaryId', secondaryId)}
            disabled={isSubmitting}
            className={fieldErrors.secondaryId ? styles.invalidField : ''}
          >
            <option value="">{formLabels.secondarySelectDefaultOption}</option>
            {secondaryData.map(item => (
              <option key={item._id} value={item._id}>
                {item.name}
              </option>
            ))}
          </Input>
          {fieldErrors.secondaryId && (
            <div className={styles.fieldError}>{fieldErrors.secondaryId}</div>
          )}
        </FormGroup>

        <div className={`${styles.purchaseFlexGroup}`}>
          <FormGroup className={`${styles.purchaseQtyGroup}`}>
            <Label for="input-quantity">
              {formLabels.quantityLabel} <span className={styles.requiredIndicator}>*</span>
            </Label>
            <div className={`${styles.purchaseQtyContainer}`}>
              <Input
                id="input-quantity"
                type="number"
                min={0.01}
                step="any"
                value={quantity}
                onChange={e => {
                  setQuantity(e.target.value);
                  if (fieldErrors.quantity) {
                    setFieldErrors(prev => ({ ...prev, quantity: null }));
                  }
                }}
                onBlur={() => handleFieldBlur('quantity', quantity)}
                placeholder={formLabels.quantityPlaceholder}
                disabled={isSubmitting}
                className={fieldErrors.quantity ? styles.invalidField : ''}
              />
              <span>{unit}</span>
            </div>
            {fieldErrors.quantity && (
              <div className={styles.fieldError}>{fieldErrors.quantity}</div>
            )}
          </FormGroup>

          <FormGroup>
            <Label for="input-priority">
              {formLabels.priorityLabel} <span className={styles.requiredIndicator}>*</span>
            </Label>
            <Input
              id="input-priority"
              type="select"
              value={priority}
              onChange={e => {
                setPriority(e.target.value);
                if (fieldErrors.priority) {
                  setFieldErrors(prev => ({ ...prev, priority: null }));
                }
              }}
              disabled={isSubmitting}
              className={fieldErrors.priority ? styles.invalidField : ''}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </Input>
            {fieldErrors.priority && (
              <div className={styles.fieldError}>{fieldErrors.priority}</div>
            )}
          </FormGroup>
        </div>

        <FormGroup>
          <Label for="input-brand">{formLabels.brandLabel}</Label>
          <Input
            id="input-brand"
            type="text"
            value={brand}
            onChange={e => setBrand(e.target.value)}
            placeholder={formLabels.brandPlaceholder}
            disabled={isSubmitting}
          />
        </FormGroup>

        {showPurchaseContext && (
          <>
            <FormGroup>
              <Label for="input-needed-by">{formLabels.neededByLabel || 'Needed By Date'}</Label>
              <Input
                id="input-needed-by"
                type="date"
                min={getTodayLocal()}
                value={neededBy}
                onChange={e => {
                  setNeededBy(e.target.value);
                  if (fieldErrors.neededBy) {
                    setFieldErrors(prev => ({ ...prev, neededBy: null }));
                  }
                }}
                onBlur={() => handleFieldBlur('neededBy', neededBy)}
                disabled={isSubmitting}
                className={`${styles.neededByInput} ${
                  fieldErrors.neededBy ? styles.invalidField : ''
                }`}
              />
              {fieldErrors.neededBy && (
                <div className={styles.fieldError}>{fieldErrors.neededBy}</div>
              )}
            </FormGroup>

            <FormGroup>
              <Label for="input-justification">
                {formLabels.justificationLabel || 'Purpose / Justification'}
              </Label>
              <Input
                id="input-justification"
                type="textarea"
                rows={3}
                maxLength={MAX_JUSTIFICATION_LENGTH}
                value={justification}
                onChange={e => {
                  setJustification(e.target.value);
                  if (fieldErrors.justification) {
                    setFieldErrors(prev => ({ ...prev, justification: null }));
                  }
                }}
                onBlur={() => handleFieldBlur('justification', justification)}
                placeholder={formLabels.justificationPlaceholder}
                disabled={isSubmitting}
                className={fieldErrors.justification ? styles.invalidField : ''}
              />
              <div className={styles.fieldHint}>
                {justification.length}/{MAX_JUSTIFICATION_LENGTH}
              </div>
              {fieldErrors.justification && (
                <div className={styles.fieldError}>{fieldErrors.justification}</div>
              )}
            </FormGroup>

            <div className={styles.costEstimate} aria-live="polite">
              <div className={styles.costEstimateRow}>
                <span>Estimated Unit Cost</span>
                <strong>{renderEstimate(costEstimate.unitCost)}</strong>
              </div>
              <div className={styles.costEstimateRow}>
                <span>Estimated Total Cost</span>
                <strong>{renderEstimate(estimatedTotalCost)}</strong>
              </div>
              <small className={styles.fieldHint}>
                Estimates are based on past purchase prices for this material and may differ from
                the actual cost.
              </small>
            </div>

            <FormGroup>
              <Label for="input-attachment">
                {formLabels.attachmentLabel || 'Attachment (optional)'}
              </Label>
              <Input
                id="input-attachment"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                innerRef={attachmentInputRef}
                onChange={handleAttachmentChange}
                disabled={isSubmitting}
                className={fieldErrors.attachment ? styles.invalidField : ''}
              />
              <div className={styles.fieldHint}>
                Quotes or spec sheets. PDF, PNG, or JPG up to 5MB.
              </div>
              {attachment && (
                <div className={styles.attachmentChip}>
                  <span>{attachment.name}</span>
                  <Button
                    type="button"
                    color="link"
                    size="sm"
                    onClick={clearAttachment}
                    disabled={isSubmitting}
                  >
                    Remove
                  </Button>
                </div>
              )}
              {fieldErrors.attachment && (
                <div className={styles.fieldError}>{fieldErrors.attachment}</div>
              )}
            </FormGroup>

            <section className={styles.summaryPanel} aria-label="Request summary">
              <h3>Request Summary</h3>
              <dl>
                <dt>Project</dt>
                <dd>{primaryData.find(p => p._id === primaryId)?.name || '-'}</dd>
                <dt>Material</dt>
                <dd>{secondaryData.find(m => m._id === secondaryId)?.name || '-'}</dd>
                <dt>Quantity</dt>
                <dd>{quantityNum > 0 ? `${quantity} ${unit}`.trim() : '-'}</dd>
                <dt>Priority</dt>
                <dd>{priority}</dd>
                <dt>Needed By</dt>
                <dd>{formatDate(neededBy) || 'Not specified'}</dd>
                <dt>Estimated Total Cost</dt>
                <dd>{formatCurrency(estimatedTotalCost) || '-'}</dd>
              </dl>
            </section>
          </>
        )}

        {validationError && (
          <div className={`${styles.purchaseErrorMessage}`}>
            <p>{validationError}</p>
          </div>
        )}

        <div className={`${styles.purchaseActions}`}>
          <Button
            type="button"
            id="cancel-button"
            color="secondary"
            onClick={handleCancel}
            style={boxStyle}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            id="submit-button"
            type="submit"
            color="primary"
            style={boxStyle}
            disabled={
              !primaryId ||
              !secondaryId ||
              !quantity ||
              !priority ||
              !!validationError ||
              isSubmitting
            }
            className={isSubmitting ? styles.submitButtonLoading : ''}
          >
            {isSubmitting ? 'Submitting...' : 'Purchase Request'}
          </Button>
        </div>
      </Form>

      {/* Success Modal */}
      <Modal isOpen={showSuccessModal} toggle={() => setShowSuccessModal(false)}>
        <ModalHeader toggle={() => setShowSuccessModal(false)}>
          Request Submitted Successfully
        </ModalHeader>
        <ModalBody>
          {submittedData && (
            <p>
              Your purchase request for <strong>{submittedData.materialName}</strong> on project{' '}
              <strong>{submittedData.projectName}</strong> has been submitted for approval.
            </p>
          )}
          <p>What would you like to do next?</p>
        </ModalBody>
        <ModalFooter className={styles.successModalActions}>
          <Button color="secondary" onClick={handleCreateAnother} style={boxStyle}>
            Create Another Request
          </Button>
          <Button color="primary" onClick={handleGoToMaterials} style={boxStyle}>
            Go to Materials List
          </Button>
        </ModalFooter>
      </Modal>
    </main>
  );
}

export default PurchaseForm;
