import React, { useState, useEffect } from 'react';
import { Button, Modal, ModalHeader, ModalBody, ModalFooter } from 'reactstrap';
import { connect } from 'react-redux';
import ReactTooltip from 'react-tooltip';
import { DUE_DATE_MUST_GREATER_THAN_START_DATE } from '~/languages/en/messages';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import dateFnsFormat from 'date-fns/format';
import dateFnsParse from 'date-fns/parse';
import parseISO from 'date-fns/parseISO';
import { isValid } from 'date-fns';
import { updateTask } from '~/actions/task';
import { Editor } from '@tinymce/tinymce-react';
import hasPermission from '~/utils/permissions';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import { boxStyle, boxStyleDark } from '~/styles';
import { toast } from 'react-toastify';
import UserSearch from './UserSearch';
import UserTag from './UserTag';
import ReadOnlySectionWrapper from './ReadOnlySectionWrapper';
import '../../../../Header/index.module.css';
import styles from '../wbs.module.css';
import TagsSearch from '../components/TagsSearch';


import { permissions } from '../../../../../utils/constants';
/** tiny reusable v8 DateInput - manual control without useInput **/
function DateInput({ id, ariaLabel, placeholder, value, onChange, disabled, darkMode }) {
  const [isOpen, setIsOpen] = React.useState(false);
  
  // Parse the value properly - it could be in MM/dd/yy format or ISO format
  let selectedDate;
  if (value) {
    try {
      if (value.includes('T')) {
        // ISO format
        selectedDate = parseISO(value);
      } else {
        // MM/dd/yy format
        selectedDate = dateFnsParse(value, 'MM/dd/yy', new Date());
      }
      // Validate the parsed date
      if (!isValid(selectedDate)) {
        selectedDate = undefined;
      }
    } catch (error) {
      selectedDate = undefined;
    }
  }

  const handleDaySelect = (date) => {
    if (date) {
      const f = dateFnsFormat(date, 'MM/dd/yy');
      onChange(f);
      setIsOpen(false);
    }
  };

  return (
    <div style={{ position: 'relative' }}>
      <input
        id={id}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value || ''}
        onFocus={() => !disabled && setIsOpen(true)}
        readOnly
        disabled={disabled}
        className={darkMode ? styles.darkDateInput : ''}
        style={{ 
          cursor: disabled ? 'default' : 'pointer',
          backgroundColor: disabled ? (darkMode ? '#1c1c1c' : '#e9ecef') : undefined,
          opacity: 1
        }}
      />
      {isOpen && !disabled && (
        <div style={{ position: 'absolute', right: 0, overflow: 'auto', zIndex: 10, backgroundColor: darkMode ? '#1e293b' : 'white', boxShadow: '0 2px 8px rgba(0,0,0,0.15)', borderRadius: '4px' }}>
          <DayPicker 
            mode="single"
            selected={selectedDate}
            onSelect={handleDaySelect}
            className={styles['datePicker']}
          />
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className={`${styles.datePickerClose} ${darkMode ? styles.datePickerCloseDark : ''}`}
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}

function EditTaskModal(props) {
  /*
   * -------------------------------- variable declarations --------------------------------
   */
  // props from store
  const { /* allMembers, */ error, darkMode } = props;

  // permissions
  const canUpdateTask = props.hasPermission(permissions.updateTask);
  const canSuggestTask = props.hasPermission(permissions.suggestTask);
  const editable = canSuggestTask || canUpdateTask;

  // states from hooks
  const [thisTask, setThisTask] = useState();
  const [oldTask, setOldTask] = useState();
  const [modal, setModal] = useState(false);
  const [taskName, setTaskName] = useState();
  const [priority, setPriority] = useState();
  const [resourceItems, setResourceItems] = useState();
  const [assigned, setAssigned] = useState();
  const [status, setStatus] = useState();
  const [hoursBest, setHoursBest] = useState();
  const [hoursWorst, setHoursWorst] = useState();
  const [hoursMost, setHoursMost] = useState();
  const [hoursEstimate, setHoursEstimate] = useState();
  const [deadlineCount, setDeadlineCount] = useState();
  const [hoursWarning, setHoursWarning] = useState(false);
  const [link, setLink] = useState('');
  const [links, setLinks] = useState();
  const [category, setCategory] = useState();
  const [whyInfo, setWhyInfo] = useState();
  const [intentInfo, setIntentInfo] = useState();
  const [endstateInfo, setEndstateInfo] = useState();
  const [startedDate, setStartedDate] = useState();
  const [dueDate, setDueDate] = useState();
  const [dateWarning, setDateWarning] = useState(false);
  const [startDateFormatError, setStartDateFormatError] = useState(false);
  const [endDateFormatError, setEndDateFormatError] = useState(false);
  const [currentMode, setCurrentMode] = useState('');
  const [startDateError, setStartDateError] = useState(false);
  const [endDateError, setEndDateError] = useState(false);

  const categoryOptions = [
    { value: 'Unspecified', label: 'Unspecified' },
    { value: 'Housing', label: 'Housing' },
    { value: 'Food', label: 'Food' },
    { value: 'Energy', label: 'Energy' },
    { value: 'Education', label: 'Education' },
    { value: 'Society', label: 'Society' },
    { value: 'Economics', label: 'Economics' },
    { value: 'Stewardship', label: 'Stewardship' },
    { value: 'Other', label: 'Other' },
  ];
  const FORMAT = 'MM/dd/yy';

  const EditorInit = {
    license_key: 'gpl',
    menubar: false,
    plugins: 'advlist autolink autoresize lists link charmap table help',
    toolbar:
      'bold italic  underline numlist   |  removeformat link bullist  outdent indent |\
                        styleselect fontsizeselect | table| strikethrough forecolor backcolor |\
                        subscript superscript charmap  | help',
    branding: false,
    min_height: 280,
    max_height: 300,
    autoresize_bottom_margin: 1,
    skin: darkMode ? 'oxide-dark' : 'oxide',
    content_css: darkMode ? 'dark' : 'default',
    fixed_toolbar_container: '.modal-body',
    ui_container: '.modal-content',
  };
  /*
   * -------------------------------- functions --------------------------------
   */
  const toggle = () => setModal(!modal);

  // set different mode while show modal through different button
  const handleModalShow = mode => {
    setCurrentMode(mode);
    setLink('');
    toggle();
  };

  const removeResource = userID => {
    const newResource = resourceItems.filter(item => item.userID !== userID);
    setResourceItems(newResource);
    if (!newResource.length) setAssigned(false);
  };

  const addResources = (userID, first, last, profilePic) => {
    const newResource = [
      {
        userID,
        name: `${first} ${last}`,
        profilePic,
      },
      ...resourceItems,
    ];
    setResourceItems(newResource);
    setAssigned(true);
  };

  // Recompute the derived estimate (and the best <= most <= worst warning) from the
  // current field values only. Editing one hours field must NOT overwrite the others.
  const calHoursEstimate = () => {
    const currHoursBest = Number.parseInt(hoursBest, 10);
    const currHoursMost = Number.parseInt(hoursMost, 10);
    const currHoursWorst = Number.parseInt(hoursWorst, 10);

    setHoursEstimate(Number.parseInt((currHoursMost + currHoursBest + currHoursWorst) / 3, 10));

    if (!(currHoursBest <= currHoursMost && currHoursMost <= currHoursWorst)) {
      setHoursWarning(true);
    } else {
      setHoursWarning(false);
    }
  };

  const changeDateStart = (value) => {
    setStartedDate(value);
    
    // Validate format
    const isValidFormat = validateDateFormat(value);
    setStartDateFormatError(!isValidFormat);
    
    // Check date comparison
    if (dueDate && value) {
      if (value > dueDate) {
        setStartDateError(true); 
      } else {
        setStartDateError(false); 
      }
    }
    setEndDateError(false);
  };

  const changeDateEnd = (value) => {
    if (!startedDate && value) {
      const newDate = dateFnsFormat(new Date(), FORMAT);
      setStartedDate(newDate);
    }
    setDueDate(value);
    
    // Validate format
    const isValidFormat = validateDateFormat(value);
    setEndDateFormatError(!isValidFormat);
    
    // Check date comparison
    if (startedDate && value) {
      if (value !== startedDate && value < startedDate) {
        setEndDateError(true);
      } else {
        setEndDateError(false);
      }
    }
    setStartDateError(false); 
  };

  useEffect(() => {
    let parsedDueDate;
    let parsedStartedDate;
    if (dueDate) {
      parsedDueDate = dueDate.includes('T')
        ? parseISO(dueDate)
        : dateFnsParse(dueDate, FORMAT, new Date());
    }
    if (startedDate) {
      if (dueDate < startedDate) {
        setDateWarning(true);
      } else {
        setDateWarning(false);
      }
    }
  }, [startedDate, dueDate]);
  const formatDate = (date, format, locale) => dateFnsFormat(date, format, { locale });
  const parseDate = (str, format, locale) => {
    // Allow empty string for partial typing
    if (!str || str.trim() === '') return undefined;
    
    try {
      const parsed = dateFnsParse(str, format, new Date(), { locale });
      if (isValid(parsed)) {
        return parsed;
      }
    } catch (error) {
      // Return undefined for invalid dates while typing
    }
    return undefined;
  };

  const validateDateFormat = (dateString) => {
    if (!dateString || dateString.trim() === '') return true;
    
    // Check if it matches the expected format pattern MM/dd/yy
    const formatRegex = /^(0?[1-9]|1[0-2])\/(0?[1-9]|[12]\d|3[01])\/\d{2}$/;
    if (!formatRegex.test(dateString)) return false;
    
    // Check if it's a valid date
    try {
      const parsed = dateFnsParse(dateString, FORMAT, new Date());
      return isValid(parsed);
    } catch (error) {
      return false;
    }
  };

  const addLink = () => {
    const trimmed = link.trim();
    const currentLinks = links || [];
    if (trimmed && !currentLinks.includes(trimmed)) {
      setLinks([...currentLinks, trimmed]);
    }
    setLink('');
    setStartDateError(false);
    setEndDateError(false);
  };
  const removeLink = index => {
    setLinks((links || []).filter((_, i) => i !== index));
  };

  // A link typed into the input but not yet added with "+" should still be saved.
  const getLinksToSave = () => {
    const pending = link.trim();
    const currentLinks = links || [];
    return pending && !currentLinks.includes(pending) ? [...currentLinks, pending] : links;
  };

  const handleLinkKeyDown = e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addLink();
    }
  };

  const updateTask = async () => {
    let newDeadlineCount = deadlineCount;
    if (thisTask?.estimatedHours !== hoursEstimate) {
      newDeadlineCount = deadlineCount + 1;
      setDeadlineCount(newDeadlineCount);
    }

    const updatedTask = {
      ...oldTask,
      taskName,
      priority,
      resources: resourceItems,
      isAssigned: assigned,
      status,
      hoursBest: parseFloat(hoursBest),
      hoursWorst: parseFloat(hoursWorst),
      hoursMost: parseFloat(hoursMost),
      estimatedHours: parseFloat(hoursEstimate),
      deadlineCount: parseFloat(newDeadlineCount),
      startedDatetime: startedDate,
      dueDatetime: dueDate,
      links: getLinksToSave(),
      whyInfo,
      intentInfo,
      endstateInfo,
      category,
    };

    const updateTaskDirectly = currentMode === 'Edit';
    // console.log({canSuggestTask, canUpdateTask, updateTaskDirectly});

    props.setIsLoading?.(true);
    await props.updateTask(props.taskId, updatedTask, updateTaskDirectly, oldTask);
    props.setTask?.(updatedTask);
    await props.load?.();

    if (error === 'none' || Object.keys(error).length === 0) {
      toggle();
      toast.success('Update Success!');
    } else {
      toast.error(`Update failed! Error is ${props.tasks.error}`);
    }
  };

  const convertDate = date => {
    try {
      if (!date) return;

      // Handle ISO strings
      if (date.includes('T')) {
        const parsedDate = parseISO(date);
        if (!isValid(parsedDate)) return;
        const year = parsedDate.getUTCFullYear().toString().slice(-2);
        const month = String(parsedDate.getUTCMonth() + 1).padStart(2, '0');
        const day = String(parsedDate.getUTCDate()).padStart(2, '0');
        return `${month}/${day}/${year}`;
      }

      // Handle date string in FORMAT format
      return date;
    } catch (error) {
      // eslint-disable-next-line no-console
      console.log(error);
    }
  };
  /*
   * -------------------------------- useEffects --------------------------------
   */
  useEffect(() => {
    const fetchTaskData = async () => {
      if (!props.taskId) {
        return;
      }
      try {
        const res = await axios.get(ENDPOINTS.GET_TASK(props.taskId));
        setThisTask(res?.data || {});
        setOldTask(res?.data || {});
      } catch (error) {
        // eslint-disable-next-line no-console
        console.log(error);
      }
    };
    fetchTaskData();
  }, [props.taskId]);

  // associate states with thisTask state
  useEffect(() => {
    setTaskName(thisTask?.taskName);
    setPriority(thisTask?.priority);
    setResourceItems(thisTask?.resources);
    setAssigned(thisTask?.isAssigned);
    setStatus(thisTask?.status);
    setHoursBest(thisTask?.hoursBest);
    setHoursWorst(thisTask?.hoursWorst);
    setHoursMost(thisTask?.hoursMost);
    setHoursEstimate(thisTask?.estimatedHours);
    setDeadlineCount(thisTask?.deadlineCount);
    setLinks(thisTask?.links);
    setCategory(thisTask?.category);
    setWhyInfo(thisTask?.whyInfo);
    setIntentInfo(thisTask?.intentInfo);
    setEndstateInfo(thisTask?.endstateInfo);
    setStartedDate(convertDate(thisTask?.startedDatetime));
    setDueDate(convertDate(thisTask?.dueDatetime));
    setStartDateFormatError(false);
    setEndDateFormatError(false);
  }, [thisTask]);

  useEffect(() => {
    ReactTooltip.rebuild();
  }, [links]);

  // Validate date formats when dates change
  useEffect(() => {
    if (startedDate) {
      const isValidFormat = validateDateFormat(startedDate);
      setStartDateFormatError(!isValidFormat);
    } else {
      setStartDateFormatError(false);
    }
  }, [startedDate]);

  useEffect(() => {
    if (dueDate) {
      const isValidFormat = validateDateFormat(dueDate);
      setEndDateFormatError(!isValidFormat);
    } else {
      setEndDateFormatError(false);
    }
  }, [dueDate]);

  useEffect(() => {
    if (!modal) {
      setStartedDate('');
      setDueDate('');
      setStartDateError(false);
      setEndDateError(false);
    }
  }, [modal]);

  useEffect(() => {
    let isMounted = true;

    if (isMounted && startedDate && dueDate) {
      // Convert both dates to the same timezone for comparison
      const parsedDueDate = dueDate.includes('T')
        ? parseISO(dueDate)
        : dateFnsParse(dueDate, FORMAT, new Date());

      const parsedStartedDate = startedDate.includes('T')
        ? parseISO(startedDate)
        : dateFnsParse(startedDate, FORMAT, new Date());

      if (parsedDueDate < parsedStartedDate) {
        setDateWarning(true);
      } else {
        setDateWarning(false);
      }
    }

    return () => {
      isMounted = false;
    };
  }, [startedDate, dueDate]);

  return (
    <div className="text-center">
      <Modal isOpen={modal} toggle={toggle} className={darkMode ? 'dark-mode text-light' : ''}>
        <ReactTooltip delayShow={300} />
        <ModalHeader toggle={toggle} className={darkMode ? 'bg-space-cadet' : ''}>
          {currentMode}
        </ModalHeader>
        <ModalBody className={darkMode ? 'bg-yinmn-blue dark-mode no-hover' : ''}>
          <table
            className={`table table-bordered responsive ${darkMode ? styles.editTaskTableDark : ''}
            ${canUpdateTask || canSuggestTask ? null : 'disable-div'} 
            ${darkMode ? 'text-light' : ''}`}
          >
            <tbody>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col" data-tip="task ID">
                  Task #
                </td>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  {thisTask?.num}
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  Task Name<span className="red-asterisk">* </span>
                </td>
                <td id="edit-modal-td">
                  {ReadOnlySectionWrapper(
                    <textarea
                      rows="2"
                      type="text"
                      className={`task-name border border-dark rounded ${
                        darkMode ? `${styles.editTaskTextareaDark} text-light` : ''
                      }`}
                      onChange={e => setTaskName(e.target.value)}
                      onKeyPress={e => setTaskName(e.target.value)}
                      value={taskName}
                    />,
                    editable,
                    taskName,
                  )}
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  Priority
                </td>
                <td id="edit-modal-td">
                  {ReadOnlySectionWrapper(
                    <select
                      id="priority"
                      onChange={e => setPriority(e.target.value)}
                      value={priority}
                      className={darkMode ? 'bg-darkmode-liblack text-light border-0' : ''}
                    >
                      <option value="Primary">Primary</option>
                      <option value="Secondary">Secondary</option>
                      <option value="Tertiary">Tertiary</option>
                    </select>,
                    editable,
                    priority,
                  )}
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  Resources
                </td>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  <div>
                    <TagsSearch
                      placeholder="Add resources"
                      projectId={props.projectId}
                      addResources={editable ? addResources : () => {}}
                      removeResource={editable ? removeResource : () => {}}
                      resourceItems={resourceItems}
                      disableInput={!editable}
                      darkMode={darkMode}
                    />
                  </div>
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  Assigned
                </td>
                <td id="edit-modal-td">
                  {ReadOnlySectionWrapper(
                    <div className="flex-row d-inline align-items-center">
                      <div className="form-check form-check-inline">
                        <input
                          className={`form-check-input ${
                            darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                          }`}
                          type="radio"
                          id="true"
                          name="Assigned"
                          value="true"
                          onChange={e => setAssigned(true)}
                          checked={assigned}
                        />
                        <label
                          className={`form-check-label ${darkMode ? 'text-light' : ''}`}
                          htmlFor="true"
                        >
                          Yes
                        </label>
                      </div>
                      <div className="form-check form-check-inline">
                        <input
                          className={`form-check-input ${
                            darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                          }`}
                          type="radio"
                          id="false"
                          name="Assigned"
                          value="false"
                          onChange={e => setAssigned(false)}
                          checked={!assigned}
                        />
                        {/* eslint-disable-next-line jsx-a11y/label-has-associated-control */}
                        <label
                          className={`form-check-label ${darkMode ? 'text-light' : ''}`}
                          htmlFor="false"
                        >
                          No
                        </label>
                      </div>
                    </div>,
                    editable,
                    assigned ? 'Yes' : 'No',
                  )}
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  Status
                </td>
                <td id="edit-modal-td">
                  {ReadOnlySectionWrapper(
                    <div className="fd-flex  flex-column">
                      <div className="d-flex">
                        {' '}
                        {/* Added: New div to group Active and Not Started */}
                        <div className="form-check form-check-inline mr-5 mw-4">
                          <input
                            className={`form-check-input ${
                              darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                            }`}
                            type="radio"
                            id="active"
                            name="status"
                            value="Active"
                            checked={status === 'Active' || status === 'Started'}
                            onChange={e => setStatus(e.target.value)}
                          />
                          <label
                            className={`form-check-label ${darkMode ? 'text-light' : ''}`}
                            htmlFor="active"
                          >
                            Active
                          </label>
                        </div>
                        <div className="form-check form-check-inline">
                          <input
                            className={`form-check-input ${
                              darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                            }`}
                            type="radio"
                            id="notStarted"
                            name="status"
                            value="Not Started"
                            checked={status === 'Not Started'}
                            onChange={e => setStatus(e.target.value)}
                          />
                          <label
                            className={`form-check-label ${darkMode ? 'text-light' : ''}`}
                            htmlFor="notStarted"
                          >
                            Not Started
                          </label>
                        </div>
                      </div>
                      {/* Second row: Paused and Complete */}
                      <div className="d-flex mt-2">
                        {' '}
                        {/* Added: New div for Paused and Complete with margin-top */}
                        <div className="form-check form-check-inline mr-5 mw-4">
                          <input
                            className={`form-check-input ${
                              darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                            }`}
                            type="radio"
                            id="paused"
                            name="status"
                            value="Paused"
                            checked={status === 'Paused'}
                            onChange={e => setStatus(e.target.value)}
                          />
                          <label
                            className={`form-check-label ${darkMode ? 'text-light' : ''}`}
                            htmlFor="paused"
                          >
                            Paused
                          </label>
                        </div>
                        <div className="form-check form-check-inline">
                          <input
                            className={`form-check-input ${
                              darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                            }`}
                            type="radio"
                            id="complete"
                            name="status"
                            value="Complete"
                            checked={status === 'Complete'}
                            onChange={e => setStatus(e.target.value)}
                          />
                          <label
                            className={`form-check-label ${darkMode ? 'text-light' : ''}`}
                            htmlFor="complete"
                          >
                            Complete
                          </label>
                        </div>
                      </div>{' '}
                      {/* Added: Closing div for the second row */}
                    </div>,
                    editable,
                    status,
                  )}
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  Hours
                </td>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col" className="w-100">
                  <div className="py-2 flex-responsive">
                    <label
                      htmlFor="bestCase"
                     
                      className={`text-nowrap ${styles.hoursLabel} mr-2 ${darkMode ? 'text-light' : ''}`}
                    >
                      Best-case
                    </label>
                    {ReadOnlySectionWrapper(
                      <input
                        type="number"
                        min="0"
                        max="500"
                        value={hoursBest}
                        onChange={e => setHoursBest(Math.abs(e.target.value))}
                        onBlur={() => calHoursEstimate()}
                        id="bestCase"
                        className={`m-auto ${
                          darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                        }`}
                      />,
                      editable,
                      hoursBest,
                      { componentOnly: true },
                    )}
                  </div>
                    <div className={styles.warning}>
                      {hoursWarning ? 'The number of hours must be less than other cases' : ''}
                    </div>
                  
                  <div className="py-2 flex-responsive">
                    <label
                      htmlFor="worstCase"
                     
                      className={`text-nowrap ${styles.hoursLabel} mr-2 ${darkMode ? 'text-light' : ''}`}
                    >
                      Worst-case
                    </label>
                    {ReadOnlySectionWrapper(
                      <input
                        type="number"
                        min={hoursBest}
                        max="500"
                        value={hoursWorst}
                        onChange={e => setHoursWorst(Math.abs(e.target.value))}
                        onBlur={() => calHoursEstimate()}
                        className={`m-auto ${
                          darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                        }`}
                      />,
                      editable,
                      hoursWorst,
                      { componentOnly: true },
                    )}
                  </div>
                    <div className={styles.warning}>
                      {hoursWarning ? 'The number of hours must be higher than other cases' : ''}
                    </div>
                  
                  <div className="py-2 flex-responsive">
                    <label
                      htmlFor="mostCase"
                     
                      className={`text-nowrap ${styles.hoursLabel} mr-2 ${darkMode ? 'text-light' : ''}`}
                    >
                      Most-case
                    </label>
                    {ReadOnlySectionWrapper(
                      <input
                        type="number"
                        min="0"
                        max="500"
                        value={hoursMost}
                        onChange={e => setHoursMost(Math.abs(e.target.value))}
                        onBlur={() => calHoursEstimate()}
                        className={`m-auto ${
                          darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                        }`}
                      />,
                      editable,
                      hoursMost,
                      { componentOnly: true },
                    )}
                  </div>
                    <div className={styles.warning}>
                      {hoursWarning
                        ? 'The number of hours must range between best and worst cases'
                        : ''}
                    </div>
                  
                  <div className="py-2 flex-responsive">
                    <label
                      htmlFor="Estimated"
                     
                      className={`text-nowrap ${styles.hoursLabel} mr-2 ${darkMode ? 'text-light' : ''}`}
                    >
                      Estimated
                    </label>
                    {ReadOnlySectionWrapper(
                      <input
                        type="number"
                        min="0"
                        max="500"
                        value={hoursEstimate}
                        onChange={e => setHoursEstimate(Math.abs(e.target.value))}
                        className={`m-auto ${
                          darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                        }`}
                      />,
                      editable,
                      hoursEstimate,
                      { componentOnly: true },
                    )}
                  </div>
                </td>
              </tr>
              <tr className={styles['text-break']}>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  Links
                </td>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  {ReadOnlySectionWrapper(
                    <div>
                      <input
                        type="text"
                        aria-label="Link Input"
                        placeholder="Link"
                        className={`task-resouces-input ${
                          darkMode ? 'bg-darkmode-liblack text-light border-0' : ''
                        }`}
                        data-tip="Add a link"
                        onChange={e => setLink(e.target.value)}
                        onKeyDown={handleLinkKeyDown}
                        value={link}
                        disabled={!editable}
                      />
                      <button
                        className={styles['task-resouces-btn']}
                        type="button"
                        aria-label="Add Link"
                        data-tip="Add Link"
                        onClick={addLink}
                      >
                        <i
                          className={`fa fa-plus ${darkMode ? 'text-light' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>,
                    editable,
                    null,
                    { componentOnly: true },
                  )}
                  <div>
                    {links?.map((link, i) =>
                      link.length >= 1 ? (
                        <div key={i}>
                          {editable && (
                            <button
                              type="button"
                              aria-label={`Delete link ${link}`}
                              onClick={() => removeLink(i)}
                              style={{ background: 'none', border: 'none', padding: 0 }}
                            >
                              <i
                                className="fa fa-trash-o remove-link"
                                aria-hidden="true"
                                data-tip="delete"
                              />
                            </button>
                          )}
                          <a
                            href={link}
                            className="task-link"
                            target="_blank"
                            data-tip={link}
                            rel="noreferrer"
                          >
                            {link}
                          </a>
                        </div>
                      ) : null,
                    )}
                  </div>
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  Category
                </td>
                <td id="edit-modal-td">
                  {ReadOnlySectionWrapper(
                    <select
                      value={category}
                      onChange={e => setCategory(e.target.value)}
                      className={darkMode ? 'bg-darkmode-liblack text-light border-0' : ''}
                    >
                      {categoryOptions.map(cla => (
                        <option value={cla.value} key={cla.value}>
                          {cla.label}
                        </option>
                      ))}
                    </select>,
                    editable,
                    category,
                  )}
                </td>
              </tr>

              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col" colSpan="2">
                  <div>Why this Task is Important:</div>
                  {ReadOnlySectionWrapper(
                    <Editor
                      tinymceScriptSrc="/tinymce/tinymce.min.js"
                      licenseKey="gpl"
                      disabled={!editable}
                      init={EditorInit}
                      name="why-info"
                      className="why-info form-control"
                      value={whyInfo}
                      onEditorChange={content => setWhyInfo(content)}
                    />,
                    editable,
                    whyInfo,
                    { componentOnly: true },
                  )}
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col" colSpan="2">
                  <div>Design Intent:</div>
                  {ReadOnlySectionWrapper(
                    <Editor
                      tinymceScriptSrc="/tinymce/tinymce.min.js"
                      licenseKey="gpl"
                      disabled={!editable}
                      init={EditorInit}
                      name="intent-info"
                      className="intent-info form-control"
                      value={intentInfo}
                      onEditorChange={content => setIntentInfo(content)}
                    />,
                    editable,
                    intentInfo,
                    { componentOnly: true },
                  )}
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col" colSpan="2">
                  <div>Endstate:</div>
                  {ReadOnlySectionWrapper(
                    <Editor
                      tinymceScriptSrc="/tinymce/tinymce.min.js"
                      licenseKey="gpl"
                      disabled={!editable}
                      init={EditorInit}
                      name="endstate-info"
                      className="endstate-info form-control"
                      value={endstateInfo}
                      onEditorChange={content => setEndstateInfo(content)}
                    />,
                    editable,
                    endstateInfo,
                    { componentOnly: true },
                  )}
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  Start Date
                </td>
                <td id="edit-modal-td">
                  {ReadOnlySectionWrapper(
                    <div className="text-dark">
                      <DateInput
                        id="start-date-input"
                        ariaLabel="Start Date"
                        placeholder={dateFnsFormat(new Date(), FORMAT)}
                        value={startedDate}
                        onChange={changeDateStart}
                        disabled={!editable}
                        darkMode={darkMode}
                      />
                      <div className="warning text-danger">
                        {startDateFormatError && 'Please enter date in MM/dd/yy format'}
                      </div>
                      <div className="warning text-danger">
                        {dateWarning ? DUE_DATE_MUST_GREATER_THAN_START_DATE : ''}
                      </div>
                    </div>,
                    editable,
                    convertDate(startedDate),
                  )}
                </td>
              </tr>
              <tr>
                {/* eslint-disable-next-line jsx-a11y/scope */}
                <td id="edit-modal-td" scope="col">
                  End Date
                </td>
                <td id="edit-modal-td">
                  {ReadOnlySectionWrapper(
                    <div className="text-dark">
                      <DateInput
                        id="end-date-input"
                        ariaLabel="End Date"
                        placeholder={dateFnsFormat(new Date(), FORMAT)}
                        value={dueDate}
                        onChange={changeDateEnd}
                        disabled={!editable}
                        darkMode={darkMode}
                      />
                      <div className="warning text-danger">
                        {endDateFormatError && 'Please enter date in MM/dd/yy format'}
                      </div>
                      <div className="warning text-danger">
                        {dateWarning ? DUE_DATE_MUST_GREATER_THAN_START_DATE : ''}
                      </div>
                    </div>,
                    editable,
                    convertDate(dueDate),
                  )}
                </td>
              </tr>
            </tbody>
          </table>
        </ModalBody>
        {canUpdateTask || canSuggestTask ? (
          <ModalFooter className={darkMode ? 'bg-yinmn-blue' : ''}>
            {taskName !== '' && startedDate !== '' && dueDate !== '' ? (
              <Button
                color="primary"
                onClick={updateTask}
                disabled={dateWarning || startDateError || endDateError || startDateFormatError || endDateFormatError}
                style={darkMode ? boxStyleDark : boxStyle}
              >
                Update
              </Button>
            ) : null}
            <Button color="secondary" onClick={toggle} style={darkMode ? boxStyleDark : boxStyle}>
              Cancel
            </Button>
          </ModalFooter>
        ) : null}
      </Modal>
      <div className="task-action-buttons d-flex" />
        <div className={styles.taskTopActionButtons}>
          {canUpdateTask && (
            <Button
              className={styles.taskActionButton}
              color="primary"
              size="sm"
              onClick={() => handleModalShow('Edit')}
              style={darkMode ? boxStyleDark : boxStyle}
            >
              Edit
            </Button>
          )}

          {canSuggestTask && (
            <Button
              className={styles.taskActionButton}
              color="primary"
              size="sm"
              onClick={() => handleModalShow('Suggest')}
              style={darkMode ? boxStyleDark : boxStyle}
            >
              Suggest
            </Button>
          )}

          {!canUpdateTask && !canSuggestTask && (
            <Button
              className={styles.taskActionButton}
              color="primary"
              size="sm"
              onClick={() => handleModalShow('View')}
              style={darkMode ? boxStyleDark : boxStyle}
            >
              View
            </Button>
          )}
        </div>
    </div>
  );
}

const mapStateToProps = state => ({
  // allMembers: state.projectMembers.members,
  error: state.tasks.error,
  darkMode: state.theme.darkMode,
});
export default connect(mapStateToProps, { updateTask, hasPermission })(EditTaskModal);
