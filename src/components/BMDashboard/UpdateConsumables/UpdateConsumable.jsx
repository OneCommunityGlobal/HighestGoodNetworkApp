import moment from 'moment';
import PropTypes from 'prop-types';
import { Container, FormGroup, Input, Label, Form, Col, Button, Spinner } from 'reactstrap';
import { useState, useLayoutEffect, useRef } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { toast } from 'react-toastify';
import { postConsumableUpdate } from '../../../actions/bmdashboard/consumableActions';
import calculateConsumableUpdate from './consumableQuantities';
import styles from './UpdateConsumable.module.css';

const getInitialRecord = () => ({
  date: moment(new Date()).format('YYYY-MM-DD'),
  quantityUsed: '0',
  quantityWasted: '0',
  qtyUsedLogUnit: 'unit',
  qtyWastedLogUnit: 'unit',
});

function UpdateConsumable({ record, setModal }) {
  const dispatch = useDispatch();
  const darkMode = useSelector(state => state.theme.darkMode);
  const isSubmitting = useSelector(state =>
    state.bmConsumables.pendingUpdateIds?.includes(record._id),
  );
  const formOpen = useRef(true);
  // A previous save can refresh the selected row while this form is open.
  const latest = useSelector(state =>
    state.bmConsumables.consumableslist?.find(item => item._id === record._id),
  );
  const { stockAvailable, ...consumable } = { ...record, ...latest };

  const [updateRecord, setUpdateRecord] = useState(getInitialRecord);
  const quantities = {
    quantityUsed: Number(updateRecord.quantityUsed),
    quantityWasted: Number(updateRecord.quantityWasted),
    qtyUsedLogUnit: updateRecord.qtyUsedLogUnit,
    qtyWastedLogUnit: updateRecord.qtyWastedLogUnit,
    stockAvailable,
  };
  const isEmpty = quantities.quantityUsed === 0 && quantities.quantityWasted === 0;
  const { usedError, wastedError, error, newAvailable } = isEmpty
    ? {}
    : calculateConsumableUpdate(quantities);
  const canSubmit = !isSubmitting && newAvailable !== undefined;

  useLayoutEffect(() => {
    formOpen.current = true;
    return () => {
      formOpen.current = false;
    };
  }, []);

  const submitHandler = async () => {
    if (!canSubmit) return;

    const result = await dispatch(
      postConsumableUpdate({
        date: updateRecord.date,
        ...quantities,
        consumable,
      }),
    );
    const name = record.itemType?.name || 'consumable';
    if (result.success) {
      toast.success(`Updated ${name} successfully`);
      if (formOpen.current) setModal(false);
    } else {
      toast.error(formOpen.current ? result.message : `${name}: ${result.message}`);
    }
  };

  const changeRecordHandler = e => {
    const { value, name, validity } = e.target;
    // A malformed number and a deliberately cleared input both have an empty value.
    const nextValue = validity?.badInput ? undefined : value;
    setUpdateRecord(prev => ({ ...prev, [name]: nextValue }));
  };

  const labelClass = `${styles.consumableFormLabel} ${
    darkMode ? styles.consumableFormLabelDark : ''
  }`;
  const valueClass = `${styles.consumableFormValue} ${
    darkMode ? styles.consumableFormValueDark : ''
  }`;
  const inputClass = darkMode ? 'bg-space-cadet text-light' : '';
  const inputStyle = darkMode ? { borderColor: '#3a506b' } : {};

  return (
    <Container fluid className={styles.updateConsumableContainer}>
      <div
        className={`${styles.updateConsumablePage} ${
          darkMode ? styles.updateConsumablePageDark : ''
        }`}
      >
        <div
          className={`${styles.updateConsumable} ${darkMode ? styles.updateConsumableDark : ''}`}
        >
          <Form>
            <FormGroup row className="align-items-center justify-content-start">
              <Label for="updateConsumableName" sm={4} className={labelClass}>
                Consumable
              </Label>
              <Col sm={6} className={valueClass}>
                <b>{record?.itemType?.name}</b>
              </Col>
            </FormGroup>

            <FormGroup row className="align-items-center">
              <Label for="updateConsumableProject" sm={4} className={labelClass}>
                Project Name
              </Label>
              <Col sm={8} className={valueClass}>
                {record?.project.name}
              </Col>
            </FormGroup>

            <FormGroup row className="align-items-center justify-content-start">
              <Label for="updateConsumableDate" sm={4} className={labelClass}>
                Date
              </Label>
              <Col sm={6} className={valueClass}>
                <Input
                  id="updateConsumableDate"
                  name="date"
                  type="date"
                  value={updateRecord.date}
                  disabled
                  className={inputClass}
                />
              </Col>
            </FormGroup>

            <FormGroup row className="align-items-center justify-content-start">
              <Label for="updateConsumableUnit" sm={4} className={labelClass}>
                Available
              </Label>
              <Col sm={6} className={valueClass}>
                {stockAvailable}
              </Col>
            </FormGroup>

            {newAvailable !== undefined && (
              <FormGroup row className="align-items-center justify-content-start">
                <Label for="updateMaterialUnit" sm={4} className={labelClass}>
                  New Available
                </Label>
                <Col sm={6} className={valueClass}>
                  {newAvailable}
                </Col>
              </FormGroup>
            )}

            <FormGroup row>
              <Label for="updateConsumableQuantityUsed" sm={4} className={labelClass}>
                Quantity Used
              </Label>
              <Col sm={5} className={valueClass}>
                <Input
                  id="updateConsumableQuantityUsed"
                  name="quantityUsed"
                  placeholder="Used"
                  type="number"
                  value={updateRecord.quantityUsed ?? ''}
                  onChange={changeRecordHandler}
                  min={0}
                  className={inputClass}
                  style={inputStyle}
                  step={updateRecord.qtyUsedLogUnit === 'percent' ? 'any' : '0.0001'}
                  invalid={Boolean(usedError || error)}
                  aria-describedby={usedError ? 'usedError' : error && 'quantityError'}
                />
              </Col>
              <Col sm={3} className={`${valueClass} pl-sm-0`}>
                <Input
                  id="updateConsumableQtyUsedLogUnitSelect"
                  aria-label="Used unit"
                  name="qtyUsedLogUnit"
                  type="select"
                  value={updateRecord.qtyUsedLogUnit}
                  onChange={changeRecordHandler}
                  className={inputClass}
                  style={inputStyle}
                >
                  <option value="unit">{record?.itemType?.unit}</option>
                  <option value="percent">%</option>
                </Input>
              </Col>
              {usedError && (
                <Col id="usedError" sm={12} role="alert" className={styles.consumableFormError}>
                  {usedError}
                </Col>
              )}
            </FormGroup>

            <FormGroup row>
              <Label for="updateConsumablequantityWasted" sm={4} className={labelClass}>
                Quantity Wasted
              </Label>
              <Col sm={5} className={valueClass}>
                <Input
                  id="updateConsumablequantityWasted"
                  name="quantityWasted"
                  type="number"
                  placeholder="Wasted"
                  value={updateRecord.quantityWasted ?? ''}
                  onChange={changeRecordHandler}
                  min={0}
                  className={inputClass}
                  style={inputStyle}
                  step={updateRecord.qtyWastedLogUnit === 'percent' ? 'any' : '0.0001'}
                  invalid={Boolean(wastedError || error)}
                  aria-describedby={wastedError ? 'wastedError' : error && 'quantityError'}
                />
              </Col>
              <Col sm={3} className={`${valueClass} pl-sm-0`}>
                <Input
                  id="updateConsumableQtyWastedLogUnitSelect"
                  aria-label="Wasted unit"
                  name="qtyWastedLogUnit"
                  type="select"
                  value={updateRecord.qtyWastedLogUnit}
                  onChange={changeRecordHandler}
                  className={inputClass}
                  style={inputStyle}
                >
                  <option value="unit">{record?.itemType?.unit}</option>
                  <option value="percent">%</option>
                </Input>
              </Col>
              {wastedError && (
                <Col id="wastedError" sm={12} role="alert" className={styles.consumableFormError}>
                  {wastedError}
                </Col>
              )}
            </FormGroup>

            {error && (
              <FormGroup row>
                <Col id="quantityError" sm={12} role="alert" className={styles.consumableFormError}>
                  {error}
                </Col>
              </FormGroup>
            )}

            <FormGroup row className="d-flex justify-content-right">
              <Button
                disabled={!canSubmit}
                type="button"
                className={`${styles.consumableButtonBg} ${
                  darkMode ? styles.consumableButtonBgDark : ''
                }`}
                onClick={submitHandler}
              >
                {isSubmitting ? (
                  <>
                    <Spinner size="sm" /> Updating...
                  </>
                ) : (
                  'Update Consumable'
                )}
              </Button>
            </FormGroup>
          </Form>
        </div>
      </div>
    </Container>
  );
}

UpdateConsumable.propTypes = {
  record: PropTypes.shape({
    _id: PropTypes.string,
    itemType: PropTypes.shape({
      name: PropTypes.string,
      unit: PropTypes.string,
    }),
    project: PropTypes.shape({
      name: PropTypes.string,
    }),
    stockAvailable: PropTypes.number,
  }).isRequired,
  setModal: PropTypes.func.isRequired,
};

export default UpdateConsumable;
