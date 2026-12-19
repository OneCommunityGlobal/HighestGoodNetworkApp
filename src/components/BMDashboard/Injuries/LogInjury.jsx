import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useDispatch, useSelector } from 'react-redux';
import { useHistory, useParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { Button, Form, FormFeedback, FormGroup, Input, Label } from 'reactstrap';
import { fetchBMProjects } from '../../../actions/bmdashboard/projectActions';
import { ENDPOINTS } from '../../../utils/URL';
import styles from './LogInjury.module.css';

// Same values as the Injury Severity by Projects chart filters and the backend validation
export const INJURY_TYPES = ['Cut', 'Bruise', 'Fracture', 'Burn', 'Electric Shock'];
export const SEVERITIES = ['Minor', 'Major', 'Critical'];
export const WORK_CATEGORIES = ['Welding', 'Electrical', 'Plumbing', 'Carpentry'];

// Today's date as YYYY-MM-DD in the user's own time zone
export const getTodayYMD = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate(),
  ).padStart(2, '0')}`;
};

const getEmptyForm = () => ({
  date: getTodayYMD(),
  injuryType: '',
  severity: '',
  department: '',
  count: '1',
});

// Returns an object of field errors; empty when the form is valid
export const validateInjuryForm = form => {
  const errors = {};
  if (!form.date) {
    errors.date = 'Select the injury date';
  } else if (form.date > getTodayYMD()) {
    errors.date = 'The injury date cannot be in the future';
  }
  if (!form.injuryType) errors.injuryType = 'Select the injury type';
  if (!form.severity) errors.severity = 'Select the severity';
  if (!form.department) errors.department = 'Select the work category';

  const count = Number(form.count);
  if (!Number.isInteger(count) || count < 1) {
    errors.count = 'Enter a whole number of at least 1';
  }
  return errors;
};

function LogInjury() {
  const { projectId } = useParams();
  const history = useHistory();
  const dispatch = useDispatch();
  const darkMode = useSelector(state => state.theme?.darkMode);
  const projects = useSelector(state => state.bmProjects || []);

  const [form, setForm] = useState(getEmptyForm);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!projects.length) dispatch(fetchBMProjects());
  }, [dispatch, projects.length]);

  const projectLabel = useMemo(() => {
    if (!projects.length) return 'Loading…';
    const project = projects.find(p => String(p._id) === String(projectId));
    return project?.name || 'Unknown project';
  }, [projects, projectId]);

  const handleChange = event => {
    const { name, value } = event.target;
    setForm(prev => ({ ...prev, [name]: value }));
    setErrors(prev => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async event => {
    event.preventDefault();
    const validationErrors = validateInjuryForm(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length) return;

    setSubmitting(true);
    try {
      await axios.post(ENDPOINTS.BM_INJURY_LOG, {
        projectId,
        date: form.date,
        injuryType: form.injuryType,
        severity: form.severity,
        department: form.department,
        count: Number(form.count),
      });
      toast.success('Injury logged. It now appears in Injury Severity by Projects.');
      setForm(getEmptyForm());
    } catch (error) {
      toast.error(error?.response?.data?.error || 'Could not log the injury. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const renderSelect = (name, label, options, placeholder) => (
    <FormGroup>
      <Label for={`injury-${name}`}>{label}</Label>
      <Input
        id={`injury-${name}`}
        type="select"
        name={name}
        value={form[name]}
        onChange={handleChange}
        invalid={Boolean(errors[name])}
      >
        <option value="">{placeholder}</option>
        {options.map(option => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </Input>
      <FormFeedback>{errors[name]}</FormFeedback>
    </FormGroup>
  );

  return (
    <div className={`${styles.page} ${darkMode ? styles.dark : ''}`}>
      <div className={styles.card}>
        <h2 className={styles.title}>Log Injury</h2>
        <p className={styles.subtitle}>
          Project: <strong>{projectLabel}</strong>
        </p>

        <Form onSubmit={handleSubmit} noValidate>
          <FormGroup>
            <Label for="injury-date">Injury date</Label>
            <Input
              id="injury-date"
              type="date"
              name="date"
              max={getTodayYMD()}
              value={form.date}
              onChange={handleChange}
              invalid={Boolean(errors.date)}
            />
            <FormFeedback>{errors.date}</FormFeedback>
          </FormGroup>

          {renderSelect('injuryType', 'Injury type', INJURY_TYPES, 'Select injury type')}
          {renderSelect('severity', 'Severity', SEVERITIES, 'Select severity')}
          {renderSelect('department', 'Work category', WORK_CATEGORIES, 'Select work category')}

          <FormGroup>
            <Label for="injury-count">Number of injuries</Label>
            <Input
              id="injury-count"
              type="number"
              name="count"
              min="1"
              step="1"
              value={form.count}
              onChange={handleChange}
              invalid={Boolean(errors.count)}
            />
            <FormFeedback>{errors.count}</FormFeedback>
          </FormGroup>

          <div className={styles.actions}>
            <Button type="button" color="secondary" onClick={() => history.goBack()}>
              Back
            </Button>
            <Button type="submit" color="primary" disabled={submitting}>
              {submitting ? 'Saving…' : 'Log Injury'}
            </Button>
          </div>
        </Form>
      </div>
    </div>
  );
}

export default LogInjury;
