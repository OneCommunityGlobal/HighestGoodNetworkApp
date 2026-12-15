import styles from './CreateEventModal.module.css';
import { useState, useEffect } from 'react';
import { Modal, ModalHeader, ModalBody, ModalFooter, Button } from 'reactstrap';
import { useSelector } from 'react-redux';
import moment from 'moment-timezone';
import { toast } from 'react-toastify';
import '../../../Header/DarkMode.module.css';

function CreateEventModal({ isOpen, toggle, onEventCreated = () => {} }) {
  const darkMode = useSelector(state => state.theme.darkMode);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const [formData, setFormData] = useState({
    title: '',
    type: 'Workshop',
    location: 'Virtual',
    startTime: moment()
      .tz('America/Los_Angeles')
      .format('HH:mm'),
    endTime: moment()
      .tz('America/Los_Angeles')
      .add(1, 'hour')
      .format('HH:mm'),
    date: moment()
      .tz('America/Los_Angeles')
      .format('YYYY-MM-DD'),
    description: '',
    maxAttendees: 10,
    coverImage: '',
  });

  useEffect(() => {
    if (isOpen && !loading) {
      resetForm();
    }
  }, [isOpen]);

  const resetForm = () => {
    setFormData({
      title: '',
      type: 'Workshop',
      location: 'Virtual',
      startTime: moment()
        .tz('America/Los_Angeles')
        .format('HH:mm'),
      endTime: moment()
        .tz('America/Los_Angeles')
        .add(1, 'hour')
        .format('HH:mm'),
      date: moment()
        .tz('America/Los_Angeles')
        .format('YYYY-MM-DD'),
      description: '',
      maxAttendees: 10,
      coverImage: '',
    });
    setErrors({});
    setLoading(false);
  };

  const handleToggle = () => {
    if (!loading) {
      toggle();
    }
  };

  const handleChange = e => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    // Clear error for this field when user starts typing
    if (errors[name]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const validateForm = () => {
    const newErrors = {};
    const maxAttendees = Number(formData.maxAttendees);

    if (!Number.isInteger(maxAttendees) || maxAttendees < 1) {
      newErrors.maxAttendees = 'Max Attendees must be a positive integer';
    }

    if (!formData.title.trim()) {
      newErrors.title = 'Title is required';
    }

    if (!formData.description.trim()) {
      newErrors.description = 'Description is required';
    }

    if (!formData.date) {
      newErrors.date = 'Date is required';
    }

    if (formData.date) {
      const selectedDate = moment(formData.date, 'YYYY-MM-DD').startOf('day');
      const today = moment()
        .tz('America/Los_Angeles')
        .startOf('day');
      if (selectedDate.isBefore(today)) {
        newErrors.date = 'Event Date Cannot be in the past';
      }
    }

    if (!formData.startTime) {
      newErrors.startTime = 'Start time is required';
    }

    if (!formData.endTime) {
      newErrors.endTime = 'End time is required';
    }

    // Validate that end time is after start time
    if (formData.startTime && formData.endTime) {
      const start = moment(`${formData.date} ${formData.startTime}`, 'YYYY-MM-DD HH:mm');
      const end = moment(`${formData.date} ${formData.endTime}`, 'YYYY-MM-DD HH:mm');
      if (end.isSameOrBefore(start)) {
        newErrors.endTime = 'End time must be after start time';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = e => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    // Format the event data according to the Event model
    const eventData = {
      id: `local-${Date.now()}`,
      title: formData.title.trim(),
      type: formData.type,
      location: formData.location,
      startTime: moment(`${formData.date} ${formData.startTime}`, 'YYYY-MM-DD HH:mm')
        .tz('America/Los_Angeles')
        .format(),
      endTime: moment(`${formData.date} ${formData.endTime}`, 'YYYY-MM-DD HH:mm')
        .tz('America/Los_Angeles')
        .format(),
      date: moment(formData.date)
        .tz('America/Los_Angeles')
        .toDate(),
      description: formData.description.trim(),
      maxAttendees: parseInt(formData.maxAttendees, 10),
      status: 'New',
      isActive: true,
    };

    if (formData.coverImage.trim()) {
      eventData.coverImage = formData.coverImage.trim();
    }

    toast.success(
      'Event created! Note: this preview event is not saved and will be lost on reload.',
    );
    onEventCreated(eventData);
    resetForm();
    toggle();
  };

  return (
    <Modal
      isOpen={isOpen}
      toggle={handleToggle}
      size="lg"
      contentClassName={`${styles.modal} ${darkMode ? styles.dark : ''}`}
    >
      <ModalHeader
        toggle={handleToggle}
        className={styles.header}
        cssModule={{ 'modal-title': styles.title }}
      >
        Create New Event
      </ModalHeader>
      <ModalBody>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="title">Event Title</label>
            <span className={styles.required}>* </span>
            <input
              type="text"
              className={`form-control ${errors.title ? 'is-invalid' : ''}`}
              id="title"
              name="title"
              placeholder="Enter event title"
              value={formData.title}
              onChange={handleChange}
              disabled={loading}
            />
            {errors.title && <div className="text-danger small">{errors.title}</div>}
          </div>

          <div className="form-group">
            <label htmlFor="type">Event Type</label>
            <span className={styles.required}>* </span>
            <select
              className="form-control"
              id="type"
              name="type"
              value={formData.type}
              onChange={handleChange}
              disabled={loading}
            >
              <option value="Workshop">Workshop</option>
              <option value="Meeting">Meeting</option>
              <option value="Webinar">Webinar</option>
              <option value="Social Gathering">Social Gathering</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="location">Location</label>
            <span className={styles.required}>* </span>
            <select
              className="form-control"
              id="location"
              name="location"
              value={formData.location}
              onChange={handleChange}
              disabled={loading}
            >
              <option value="Virtual">Virtual</option>
              <option value="In person">In person</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="date">Event Date</label>
            <span className={styles.required}>* </span>
            <input
              type="date"
              className={`form-control ${errors.date ? 'is-invalid' : ''}`}
              id="date"
              name="date"
              value={formData.date}
              onChange={handleChange}
              disabled={loading}
              min={moment()
                .tz('America/Los_Angeles')
                .format('YYYY-MM-DD')}
            />
            {errors.date && <div className="text-danger small">{errors.date}</div>}
          </div>

          <div className="form-row">
            <div className="form-group col-md-6">
              <label htmlFor="startTime">Start Time</label>
              <span className={styles.required}>* </span>
              <input
                type="time"
                className={`form-control ${errors.startTime ? 'is-invalid' : ''}`}
                id="startTime"
                name="startTime"
                value={formData.startTime}
                onChange={handleChange}
                disabled={loading}
              />
              {errors.startTime && <div className="text-danger small">{errors.startTime}</div>}
            </div>

            <div className="form-group col-md-6">
              <label htmlFor="endTime">End Time</label>
              <span className={styles.required}>* </span>
              <input
                type="time"
                className={`form-control ${errors.endTime ? 'is-invalid' : ''}`}
                id="endTime"
                name="endTime"
                value={formData.endTime}
                onChange={handleChange}
                disabled={loading}
              />
              {errors.endTime && <div className="text-danger small">{errors.endTime}</div>}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="description">Description</label>
            <span className={styles.required}>* </span>
            <textarea
              className={`form-control ${errors.description ? 'is-invalid' : ''}`}
              id="description"
              name="description"
              rows="4"
              placeholder="Enter event description"
              value={formData.description}
              onChange={handleChange}
              disabled={loading}
            />
            {errors.description && <div className="text-danger small">{errors.description}</div>}
          </div>

          <div className="form-group">
            <label htmlFor="maxAttendees">Max Attendees</label>
            <span className={styles.required}>* </span>
            <input
              type="number"
              className={`form-control ${errors.maxAttendees ? 'is-invalid' : ''}`}
              id="maxAttendees"
              name="maxAttendees"
              min="1"
              placeholder="Enter maximum number of attendees"
              value={formData.maxAttendees}
              onChange={handleChange}
              disabled={loading}
            />
            {errors.maxAttendees && <div className="text-danger small">{errors.maxAttendees}</div>}
          </div>

          <div className="form-group">
            <label htmlFor="coverImage">Cover Image URL (Optional)</label>
            <input
              type="url"
              className="form-control"
              id="coverImage"
              name="coverImage"
              placeholder="Enter cover image URL"
              value={formData.coverImage}
              onChange={handleChange}
              disabled={loading}
            />
          </div>
        </form>
      </ModalBody>
      <ModalFooter>
        <Button color="secondary" onClick={handleToggle} disabled={loading}>
          Cancel
        </Button>
        <Button color="primary" onClick={handleSubmit} disabled={loading}>
          {loading ? 'Creating...' : 'Create Event'}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

export default CreateEventModal;
