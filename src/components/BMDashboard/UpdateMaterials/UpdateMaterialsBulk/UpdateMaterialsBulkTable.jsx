import { useState, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Button, Table } from 'reactstrap';
import { toast } from 'react-toastify';
import moment from 'moment';
import { fetchAllMaterials, postMaterialUpdateBulk } from '~/actions/bmdashboard/materialsActions';
import UpdateMaterial from '../UpdateMaterial';
import styles from './UpdateMaterialsBulk.module.css';
import { dropStaleEntries } from './staleStock';

function UpdateMaterialsBulkTable({ date, setDate, project, setProject }) {
  const dispatch = useDispatch();
  const materials = useSelector(state => state.materials.materialslist);
  const [materialsState, setMaterialsState] = useState([...materials]);
  const postMaterialUpdateBulkResult = useSelector(state => state.materials.updateMaterialsBulk);
  const [cancel, setCancel] = useState(1);
  const [updatedRecordsList, setUpdatedRecordsList] = useState({});
  const [validationsList, setValidationsList] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const bulkValidationError = Object.values(validationsList).some(validation =>
    Object.values(validation).some(Boolean),
  );
  const today = moment(new Date()).format('YYYY-MM-DD');

  // First load only: start with all projects and today's date. (Previously this ran on every
  // refresh, which reset the user's project filter.)
  useEffect(() => {
    setProject({ label: 'All Projects', value: '0' });
    setDate(today);
  }, []);

  // Refresh stock when the user comes back to this tab or window, so "Available" and the
  // checks use current stock (e.g. after a purchase was approved in another tab).
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') dispatch(fetchAllMaterials());
    };
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, [dispatch]);

  // If stock changed for rows the user already filled in, drop those values and warn,
  // so nothing is validated or saved against the old stock.
  useEffect(() => {
    const records = { ...updatedRecordsList };
    const errors = { ...validationsList };
    const staleNames = dropStaleEntries(materials, records, errors);
    if (staleNames.length > 0) {
      toast.info(`Stock was updated for ${staleNames.join(', ')}. Please re-enter those values.`);
      setUpdatedRecordsList(records);
      setValidationsList(errors);
    }
  }, [materials]);

  const cancelHandler = () => {
    setUpdatedRecordsList({});
    setValidationsList({});
    setCancel(prev => (prev === 1 ? 2 : 1));
  };

  useEffect(() => {
    dispatch(fetchAllMaterials());
  }, [dispatch]);

  // Apply the project filter to the latest materials (also after a refresh).
  useEffect(() => {
    if (project.value !== '0') {
      const _materials = materials.filter(mat => mat.project?.name === project.label);
      setMaterialsState(_materials);
    } else {
      setMaterialsState([...materials]);
    }
  }, [materials, project]);

  useEffect(() => {
    // Reset must be called if the result is being displayed due to caching of redux store
    if (
      postMaterialUpdateBulkResult.loading === false &&
      postMaterialUpdateBulkResult.error === true
    ) {
      toast.error(`${postMaterialUpdateBulkResult.result}`);
    } else if (
      postMaterialUpdateBulkResult.loading === false &&
      postMaterialUpdateBulkResult.result !== null
    ) {
      toast.success(postMaterialUpdateBulkResult.result);
    }
  }, [postMaterialUpdateBulkResult]);

  const submitHandler = async e => {
    e.preventDefault();
    if (bulkValidationError || submitting) return;
    const tempPostMaterialUpdateData = Object.values(updatedRecordsList).filter(
      d => d.newAvailable !== '',
    ); // In case , user enters and removes data
    if (tempPostMaterialUpdateData.length === 0) return;
    setSubmitting(true);
    try {
      await dispatch(
        postMaterialUpdateBulk({ upadateMaterials: tempPostMaterialUpdateData, date }),
      );
      // The server may have saved part of a failed batch. Clear the draft before allowing a retry.
      cancelHandler();
      await dispatch(fetchAllMaterials());
    } finally {
      setSubmitting(false);
    }
  };

  const sendUpdatedRecordHandler = (updatedRecord, validationRecord) => {
    const id = updatedRecord.material._id;
    setUpdatedRecordsList(previous => ({ ...previous, [id]: { ...updatedRecord } }));
    setValidationsList(previous => ({ ...previous, [id]: { ...validationRecord } }));
  };

  return (
    <fieldset disabled={submitting}>
      <Table borderless className={`${styles.logMaterialTable}`} responsive>
        <thead className={`${styles.logMTableHeaderLine}`}>
          <tr className="">
            <th colSpan={2}> Item </th>
            <th colSpan={1}>Quantity</th>
            <th colSpan={5} className={`${styles.logMTableHead}`}>
              {' '}
              Daily Log Input{' '}
            </th>
          </tr>
        </thead>
        <thead className={`${styles.logMTableHeaderLine}`}>
          <tr className="table-light">
            <th> Project </th>
            <th>Name</th>
            <th>Available</th>
            <th className={`${styles.logMTableHead}`}>Used</th>
            <th className={`${styles.logMTableHead}`}>Used(Unit)</th>
            <th className={`${styles.logMTableHead}`}>Wasted</th>
            <th className={`${styles.logMTableHead}`}>Wasted(Unit) </th>
            <th className={`${styles.logMTableHead}`}>New Available </th>
          </tr>
        </thead>
        <tbody>
          {materialsState.length === 0 ? (
            <tr align="center">
              <td colSpan={6}>
                {' '}
                <i>Please select a project that has valid material data! </i>
              </td>
            </tr>
          ) : (
            materialsState?.map((material, idx) => (
              <UpdateMaterial
                key={material._id + material.stockAvailable}
                cancel={cancel}
                idx={idx}
                bulk
                record={material}
                sendUpdatedRecord={sendUpdatedRecordHandler}
              />
            ))
          )}
        </tbody>
      </Table>
      <div
        style={{ marginRight: '0px', marginLeft: '0px' }}
        className="row justify-content-between "
      >
        <Button size="md" className="logMButtons" outline onClick={cancelHandler}>
          Cancel
        </Button>
        <Button
          size="md"
          className={`${styles.logMButtonBg}`}
          disabled={bulkValidationError}
          onClick={e => submitHandler(e)}
        >
          Submit
        </Button>
      </div>
    </fieldset>
  );
}

export default UpdateMaterialsBulkTable;
