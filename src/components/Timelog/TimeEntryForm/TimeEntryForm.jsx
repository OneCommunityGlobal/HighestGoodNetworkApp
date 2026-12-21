/* eslint-disable no-unused-vars */
/* eslint-disable react/destructuring-assignment */
/* eslint-disable react/require-default-props */
/* eslint-disable react/no-unused-prop-types */
/* eslint-disable react/forbid-prop-types */
/* eslint-disable no-param-reassign */
import { useState, useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { connect, useDispatch } from 'react-redux';
import {
  Form,
  FormGroup,
  Label,
  Input,
  Row,
  Col,
  Button,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
} from 'reactstrap';
import moment from 'moment-timezone';
import { isEmpty, isEqual } from 'lodash';
import { Editor } from '@tinymce/tinymce-react';
import { toast } from 'react-toastify';
import ReactTooltip from 'react-tooltip';
import axios from 'axios';
import { getUserProfile } from '~/actions/userProfile';
import hasPermission from '~/utils/permissions';
import { fetchTeamMembersTask } from '~/actions/task';
import { boxStyle, boxStyleDark } from '~/styles';
import { postTimeEntry, editTimeEntry, getTimeEntriesForWeek } from '../../../actions/timeEntries';
import AboutModal from './AboutModal';
import SplitTimeEntryForm from './SplitTimeEntryForm';
import { readSplitDraft } from './splitTimeEntryUtils';
import TangibleInfoModal from './TangibleInfoModal';
import ReminderModal from './ReminderModal';
import TimeLogConfirmationModal from './TimeLogConfirmationModal';
import DuplicateTimeLogModal from './DuplicateTimeLogModal';
import { ENDPOINTS } from '../../../utils/URL';
import '../../Header/index.module.css';
import styles from '../Timelog.module.css';

import { updateIndividualTaskTime } from '../../TeamMemberTasks/actions';

import { permissions } from '../../../utils/constants';
// Images are not allowed in timelog
const customImageUploadHandler = () =>
  new Promise((_, reject) => {
    // eslint-disable-next-line prefer-promise-reject-errors
    reject({ message: 'Pictures are not allowed here!', remove: true });
  });

function getInitialProjectOrTaskId(edit, projectId, wbsId, taskId) {
  if (!edit) return 'defaultProject';
  const wbsSuffix = wbsId ? `/${wbsId}` : '';
  const taskSuffix = taskId ? `/${taskId}` : '';
  return projectId + wbsSuffix + taskSuffix;
}

function getEditorOptions(darkMode) {
  return {
    license_key: 'gpl',
    menubar: false,
    placeholder: 'Description (10-word minimum) and reference link',
    plugins: 'advlist autolink autoresize lists link charmap table help wordcount',
    toolbar:
      // eslint-disable-next-line no-multi-str
      'bold italic underline link removeformat | bullist numlist outdent indent |\
                      styleselect fontsizeselect | table| strikethrough forecolor backcolor |\
                      subscript superscript charmap  | help',
    branding: false,
    toolbar_mode: 'sliding',
    min_height: 250,
    max_height: 300,
    autoresize_bottom_margin: 1,
    content_style: 'body { cursor: text !important; } .mce-content-body[data-mce-placeholder]:focus::before {content: "";}',
    images_upload_handler: customImageUploadHandler,
    skin: darkMode ? 'oxide-dark' : 'oxide',
    content_css: darkMode ? 'dark' : 'default',
  };
}

function TimeEntryFormHeader({
  edit,
  isTangible,
  darkMode,
  viewingUser,
  isAsyncDataLoaded,
  toggle,
  aboutModalToggle,
  headerBg,
}) {
  return (
    <ModalHeader toggle={toggle} className={`${headerBg}`}>
      <div>
        {edit ? 'Edit ' : 'Add '}
        {isTangible ? (
          <span style={{ color: darkMode ? '#007BFF' : 'blue' }}>Tangible </span>
        ) : (
          <span style={{ color: 'orange' }}>Intangible </span>
        )}
        Time Entry
        {viewingUser.userId ? ` for ${viewingUser.firstName} ${viewingUser.lastName} ` : ' '}
        <i
          className={`fa fa-info-circle ${styles.customStyle}`}
          data-tip
          data-for="registerTip"
          aria-hidden="true"
          title="timeEntryTip"
          onClick={aboutModalToggle}
        />
        {!isAsyncDataLoaded && <span> Loading Data...</span>}
      </div>
      <ReactTooltip id="registerTip" place="bottom" effect="solid">
        Click this icon to learn about this time entry form
      </ReactTooltip>
    </ModalHeader>
  );
}
// A Timer-sourced submission computes its own hours/minutes from the server's resync
// (see submitTimerTimeEntry) instead of going through validateForm, which only ever
// checks the form's own input fields - so it needs the same 1-minute-minimum/5-hour-
// maximum bounds applied explicitly before that computed time is saved.
const TIMER_MAX_HOURS = 5;
const isElapsedTimeWithinBounds = (hours, minutes) => {
  // hours/minutes can fall back to the form's OWN input values (see submitTimerTimeEntry),
  // which are strings - '1' + '43' / 60 silently string-concatenates instead of adding,
  // so these must be coerced to numbers before the arithmetic bounds check below.
  const h = Number(hours) || 0;
  const m = Number(minutes) || 0;
  return (h > 0 || m > 0) && h + m / 60 <= TIMER_MAX_HOURS;
};

/**
 * Modal used to submit and edit tangible and intangible time entries.
 * There are several use cases:
 *  1. Auth user logs new time entry from Timer to auth user (from 'Timer')
 *  2. Auth user adds time entry from 'Add Intangible Time Entry' button to auth user (from 'Timelog')
 *  3. Auth user with permission adds time entry from 'Add Intangible Time Entry for XXX' button to XXX user (from other's 'Timelog')
 *  4. Auth user edits existing time entry of auth user (from 'WeeklyTab')
 *  5. Auth user with permission edits existing time entry of other user (from other's 'WeeklyTab')
 *  6. TODO: Owner like users edits time entry of other users on Task tab (from 'TaskTab')
 *
 * @param {boolean} props.edit If true, the time entry already exists and is being modified
 * @param {string} props.timeEntryUserId
 * @param {function} props.toggle Toggles the visability of this modal
 * @param {boolean} props.isOpen Whether or not this modal is visible
 * @param {boolean} props.dataIsTangible
 * @param {*} props.userProfile
 * @returns
 */

function renderTimeEntryHeading({ edit, isTangible, darkMode, viewingUser, onAbout, loading }) {
  return (
    <>
      <div>
        {edit ? 'Edit ' : 'Add '}
        {isTangible ? (
          <span style={{ color: darkMode ? '#007BFF' : 'blue' }}>Tangible </span>
        ) : (
          <span style={{ color: 'orange' }}>Intangible </span>
        )}
        Time Entry
        {viewingUser.userId ? ` for ${viewingUser.firstName} ${viewingUser.lastName} ` : ' '}
        <i
          className={`fa fa-info-circle ${styles.customStyle}`}
          data-tip
          data-for="registerTip"
          aria-hidden="true"
          title="timeEntryTip"
          onClick={onAbout}
        />
        {loading && <span> Loading Data...</span>}
      </div>
      <ReactTooltip id="registerTip" place="bottom" effect="solid">
        Click this icon to learn about this time entry form
      </ReactTooltip>
    </>
  );
}

function initialProjectSelection(edit, projectId, wbsId, taskId) {
  if (!edit) return 'defaultProject';
  return projectId + (wbsId ? `/${wbsId}` : '') + (taskId ? `/${taskId}` : '');
}

function entryUserId(from, viewingUser, authUser, data) {
  return from === 'Timer' ? viewingUser.userId ?? authUser.userid : data.personId;
}

function allowsTimeChange(from, canEditTimeEntryTime, isSameDayAuthUserEdit) {
  return from !== 'Timer' && (from === 'TimeLog' || canEditTimeEntryTime || isSameDayAuthUserEdit);
}

function timeEntryEditorOptions(darkMode) {
  return {
    license_key: 'gpl',
    menubar: false,
    placeholder: 'Description (10-word minimum) and reference link',
    plugins: 'advlist autolink autoresize lists link charmap table help wordcount',
    toolbar:
      // eslint-disable-next-line no-multi-str
      'bold italic underline link removeformat | bullist numlist outdent indent |\
                      styleselect fontsizeselect | table| strikethrough forecolor backcolor |\
                      subscript superscript charmap  | help',
    branding: false,
    toolbar_mode: 'sliding',
    min_height: 250,
    max_height: 300,
    autoresize_bottom_margin: 1,
    content_style:
      'body { cursor: text !important; } .mce-content-body[data-mce-placeholder]:focus::before {content: "";}',
    images_upload_handler: customImageUploadHandler,
    skin: darkMode ? 'oxide-dark' : 'oxide',
    content_css: darkMode ? 'dark' : 'default',
  };
}

function timeEntryTheme(darkMode) {
  if (darkMode)
    return {
      fontColor: 'text-light',
      headerBg: 'bg-space-cadet',
      bodyBg: 'bg-yinmn-blue',
      modalClass: 'text-light dark-mode',
      modalStyle: boxStyleDark,
      buttonStyle: boxStyleDark,
    };
  return {
    fontColor: '',
    headerBg: '',
    bodyBg: '',
    modalClass: '',
    modalStyle: {},
    buttonStyle: boxStyle,
  };
}

function SplitModeToggle({ locked, mode, tooShort, timerSessionId, fontColor, onChange }) {
  const showMinimumTimeHelp = tooShort && !locked;
  return (
    <FormGroup check>
      <Label check className={fontColor}>
        <Input
          type="checkbox"
          checked={mode}
          disabled={locked || !timerSessionId || (!mode && tooShort)}
          aria-describedby={showMinimumTimeHelp ? 'split-minimum-time-help' : undefined}
          onChange={event => onChange(event.target.checked)}
        />
        Worked on multiple tasks?
      </Label>
      {showMinimumTimeHelp && (
        <div id="split-minimum-time-help" className={fontColor}>
          At least 2 minutes are needed to split time between tasks.
        </div>
      )}
    </FormGroup>
  );
}

SplitModeToggle.propTypes = {
  locked: PropTypes.bool.isRequired,
  mode: PropTypes.bool.isRequired,
  tooShort: PropTypes.bool.isRequired,
  timerSessionId: PropTypes.string,
  fontColor: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

export function TimeEntryForm(props) {
  /* ---------------- variables -------------- */
  // props from parent
  const {
    from,
    sendStop,
    sendGetTimerAndConfirm,
    edit,
    data,
    toggle,
    isOpen,
    tab,
    darkMode,
    userProfile,
    userProjects,
    onTimeSubmitted,
    onDuplicateCancel,
    sessionId,
    timerConnected,
    maxHoursPerEntry,
  } = props;
  // props from store
  const { authUser } = props;
  const dispatch = useDispatch();

  // Set as soon as a Timer-sourced submit computes its authoritative elapsed hours/minutes -
  // BEFORE sendStop() is even called, not only once it resolves true. sendStop() gives up and
  // resolves false after a flat timeout (see Timer.jsx), even when the server actually
  // processed STOP_TIMER just after that window closed - without caching this early, a timed-
  // out-but-actually-successful stop had nothing cached, so a retry re-ran the GET_TIMER check
  // below, read back the server's now-stopped state, and discarded the time as "stopped
  // elsewhere" instead of retrying the save. Also read by the `data` sync effect further down,
  // to stop the live Timer countdown from clobbering the Hours/Minutes fields mid-retry.
  const confirmedStopRef = useRef(null);

  const viewingUser = JSON.parse(sessionStorage.getItem('viewingUser') ?? '{}');
  const userTimeZone = userProfile?.timeZone || 'America/Los_Angeles';
  const [actualDate, setActualDate] = useState('');
  const [editorKey, setEditorKey] = useState(0);

  const initialFormValues = {
    dateOfWork: moment()
      .tz('America/Los_Angeles')
      .format('YYYY-MM-DD'),
    personId: viewingUser.userId ?? authUser.userid,
    projectId: '',
    wbsId: '',
    taskId: '',
    hours: 0,
    minutes: 0,
    notes: '',
    isTangible: from === 'Timer',
    entryType: 'default',
    ...data,
  };

  const TINY_MCE_INIT_OPTIONS = getEditorOptions(darkMode);

  const timeEntryUserId = entryUserId(from, viewingUser, authUser, data);

  const {
    dateOfWork: initialDateOfWork,
    projectId: initialProjectId,
    wbsId: initialwbsId,
    taskId: initialTaskId,
    hours: initialHours,
    minutes: initialMinutes,
    notes: initialNotes,
    isTangible: initialIsTangible,
  } = initialFormValues;

  const timeEntryInitialProjectOrTaskId = getInitialProjectOrTaskId(
    edit,
    initialProjectId,
    initialwbsId,
    initialTaskId,
  );

  const initialReminder = {
    openModal: false,
    hasLink: initialNotes.includes('http'),
    remind: '',
    enoughWords: initialNotes.split(' ').length > 10,
    editLimitNotification: true,
  };

  const [formValues, setFormValues] = useState(initialFormValues);
  const [timeEntryFormUserProfile, setTimeEntryFormUserProfile] = useState(null);
  const [timeEntryFormUserProjects, setTimeEntryFormUserProjects] = useState(userProjects || []);
  const [timeEntryFormUserTasks, setTimeEntryFormUserTasks] = useState([]);
  const [projectOrTaskId, setProjectOrTaskId] = useState(timeEntryInitialProjectOrTaskId);
  const [isAsyncDataLoaded, setIsAsyncDataLoaded] = useState(

    Boolean(userProjects?.length),
  );
  const [errors, setErrors] = useState({});
  const [reminder, setReminder] = useState(initialReminder);
  const [isTangibleInfoModalVisible, setTangibleInfoModalVisibility] = useState(false);
  const [isAboutModalVisible, setAboutModalVisible] = useState(false);
  const [isTimelogConfirmationModalVisible, setTimelogConfirmationModalVisible] = useState(false);
  const [projectsAndTasksOptions, setProjectsAndTasksOptions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const notesEditorRef = useRef(null);
  const restoreFocusAfterDuplicateEditRef = useRef(false);
  const [isDuplicateModalVisible, setDuplicateModalVisible] = useState(false);
  const pendingDuplicatePayloadRef = useRef(null);
  const postRequestInFlightRef = useRef(false);
  const splitAvailable = from === 'Timer' && !edit && formValues.personId === authUser.userid;
  const splitTotalMinutes = Number(formValues.hours) * 60 + Number(formValues.minutes);
  const splitTooShort = !Number.isSafeInteger(splitTotalMinutes) || splitTotalMinutes < 2;
  const hasPendingSplit = () => splitAvailable && Boolean(readSplitDraft(authUser.userid)?.attempted);
  const [splitMode, setSplitMode] = useState(hasPendingSplit);
  const [splitLocked, setSplitLocked] = useState(hasPendingSplit);
  const toggleForm = () => {
    if (!splitLocked) toggle();
  };
  const finishSplit = async (receipt, payload) => {
    // A recovered save may belong to a timer that was reset in another tab.
    if (props.timerSessionId === payload.batchId) {
      const stopped = await sendStop(payload.batchId);
      if (!stopped) return false;
      if (onTimeSubmitted) {
        onTimeSubmitted({
          hours: Math.floor(receipt.totalMinutes / 60),
          minutes: receipt.totalMinutes % 60,
          sessionId,
        });
      }
    } else {
      toast.info('The earlier split is saved. Your current timer was left running.');
    }
    await Promise.allSettled([
      Promise.resolve().then(() => props.getUserProfile(payload.personId)),
      Promise.resolve().then(() => props.getTimeEntriesForWeek(payload.personId, 0)),
      Promise.resolve().then(() => dispatch(fetchTeamMembersTask(payload.personId))),
    ]);
    toggle();
    return true;
  };

  const isForAuthUser = timeEntryUserId === authUser.userid;
  const isSameDayTimeEntry =
    moment(actualDate)
      .tz('America/Los_Angeles')
      .format('YYYY-MM-DD') === formValues.dateOfWork;
  const isSameDayAuthUserEdit = isForAuthUser && isSameDayTimeEntry;
  const canEditTimeEntryTime = props.hasPermission(permissions.editTimeEntryTime);
  const canEditTimeEntryDescription = props.hasPermission(permissions.editTimeEntryDescription);
  const canEditTimeEntryToggleTangible = isForAuthUser
    ? props.hasPermission(permissions.toggleTangibleTime)
    : props.hasPermission(permissions.editTimeEntryToggleTangible);
  const canEditTimeEntryDate = props.hasPermission(permissions.editTimeEntryDate);
  const canPutUserProfileImportantInfo = props.hasPermission(permissions.putUserProfileImportantInfo);

  // Administrator/Owner can add time entries for any dates, and other roles can only edit their own time entry in the same day.
  const canChangeTime = allowsTimeChange(from, canEditTimeEntryTime, isSameDayAuthUserEdit);

  /* ---------------- methods -------------- */
  const toggleRemainder = () =>
    setReminder(r => ({
      ...r,
      openModal: !r.openModal,
    }));

  const cancelChange = () => {
    setReminder(initialReminder);
    setFormValues(fv => ({
      ...fv,
      hours: initialHours,
      minutes: initialMinutes,
    }));
  };

  const getEditMessage = () => {
    const editCount = timeEntryFormUserProfile?.timeEntryEditHistory.filter(
      item =>
        moment()
          .tz('America/Los_Angeles')
          .diff(item.date, 'days') <= 365,
    ).length;
    return `If you edit your time entries 5 times or more within the span of a year, you will be issued a blue square on the 5th time.
    You will receive an additional blue square for each edit beyond the 5th.
    Currently, you have edited your time entries ${editCount} times within the last 365 days.
    Do you wish to continue?`;
  };

  const allowOnlyNumbersKeyDown = (e) => {
    const allowedKeys = ['Backspace', 'ArrowLeft', 'ArrowRight', 'Delete', 'Tab'];

    if (e.ctrlKey || e.metaKey) {
      if (['a', 'c', 'v', 'x'].includes(e.key.toLowerCase())) return;
    }

    if (!allowedKeys.includes(e.key) && !/^\d$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handleInputChange = (event) => {
    const { name, value, checked } = event.target;

    const updateFormValues = (key, val) => {
      setFormValues((prev) => ({ ...prev, [key]: val }));
    };

    if (name === 'hours' || name === 'minutes') {
      const numValue = +value;
    
      const isValid =
        name === 'hours' ? numValue >= 0 && numValue <= 1000 : numValue >= 0 && numValue <= 59;
    
      if (isValid) {
        updateFormValues(name, numValue);
      }
    
      return;
    } else if (name === 'isTangible') {
      updateFormValues(name, checked);
    } else {
      updateFormValues(name, value);
    }
  };
  
  const handleProjectOrTaskChange = event => {
    const optionValue = event.target.value;
    const ids = optionValue.split('/');
    const [projectId, wbsId, taskId] = ids.length > 1 ? ids : [ids[0], null, null];
    setFormValues(fv => ({
      ...fv,
      projectId,
      wbsId,
      taskId,
    }));
    setProjectOrTaskId(optionValue);
  };

  const handleEditorChange = (content, editor) => {
    editor.focus();
    const { wordcount } = editor.plugins;
    const regexFilter = /https:\/\/(?!(www\.)?localhost|(www\.)?dropbox\.com(?!\/scl\/)|(www\.)?[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+)[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}.*$/gim;
    const hasLink = regexFilter.test(content);
    const dropboxRegex = /https:\/\/(www\.)?dropbox\.com/gim;
    const hasDropboxLink = dropboxRegex.test(content);
    const enoughWords = wordcount.body.getWordCount() > 10;
    setFormValues(fv => ({ ...fv, [editor.id]: content }));
    setReminder(r => ({
      ...r,
      enoughWords,
      hasLink,
      hasDropboxLink,
    }));
  };

  // Extracted out of validateForm to keep its cognitive complexity down (SonarQube S3776) -
  // these checks are independent of each other, so each is its own `if`.
  const getBasicValidationErrors = () => {
    const errorObj = {};
    const date = moment(formValues.dateOfWork);

    if (!formValues.dateOfWork) errorObj.dateOfWork = 'Date is required';
    if (!date.isValid()) errorObj.dateOfWork = 'Invalid date';
    if (from !== 'Timer' && from !== 'WeeklyTab' && !canChangeTime)
      errorObj.dateOfWork = 'Invalid date. Please refresh the page.';
    if (!formValues.hours && !formValues.minutes)
      errorObj.time = 'Time should be greater than 0 minutes';
    if (!formValues.projectId) errorObj.projectId = 'Project/Task is required';

    return errorObj;
  };

  // Extracted out of validateForm to keep its cognitive complexity down (SonarQube S3776) -
  // early returns instead of an if/else-if chain keep each check at the same nesting level.
  const getNotesValidation = () => {
    if (!reminder.enoughWords) {
      return {
        remind:
          'Please write a more detailed description of your work completed, write at least 1-2 sentences.',
        notesError: 'Description and reference link are required',
      };
    }
    if (!reminder.hasLink && !reminder.hasDropboxLink) {
      return {
        remind:
          'Do you have a link to your Google Doc or other place to review this work? You should add it if you do. (Note: Please include http[s]:// in your URL)',
        notesError: 'Description and reference link are required',
      };
    }
    if (!reminder.hasLink && reminder.hasDropboxLink) {
      return {
        remind:
          'Halt, Link Wrangler! You’ve tried to share a DropBox link by just copying the DropBox URL from your browser, creating a link like a locked door with no key. Use the DropBox “Share” option to create a link that is guest-friendly!',
        notesError: 'A valid Dropbox link from the “Share” option is required',
      };
    }
    return null;
  };

  const validateForm = isTimeModified => {
    const errorObj = getBasicValidationErrors();
    const remindObj = { ...reminder, remind: '' };

    const notesValidation = getNotesValidation();
    if (notesValidation) {
      remindObj.remind = notesValidation.remind;
      errorObj.notes = notesValidation.notesError;
    }

    setErrors(errorObj);

    if (remindObj.remind) {
      setReminder(remindObj);
      toggleRemainder();
      return false;
    }

    if (
      !canPutUserProfileImportantInfo &&
      initialIsTangible &&
      isTimeModified &&
      reminder.editLimitNotification
    ) {
      remindObj.remind = getEditMessage();
      remindObj.editLimitNotification = !reminder.editLimitNotification;
      setReminder(remindObj);
      toggleRemainder();
      return false;
    }

    return isEmpty(errorObj);
  };

  /**
   * Resets the project/task and notes fields of the form without resetting hours and minutes.
   * @param {*} closed If true, the form closes after being cleared.
   */
  const clearForm = closed => {
    setFormValues(initialFormValues);
    setReminder({ ...initialReminder });
    setErrors({});
    setProjectOrTaskId('defaultProject');
    if (closed === true && isOpen) toggle();
  };

  // Extracted out of submitTimerTimeEntry to keep its cognitive complexity down (SonarQube
  // S3776) - computes the authoritative elapsed hours/minutes from a GET_TIMER resync (the
  // CLIENT's own ticked countdown can lag the server's truth, e.g. a backgrounded/throttled
  // tab), falling back to the form's own values if the resync didn't come back in time.
  // Returns null if the resync shows the session was already stopped/logged elsewhere.
  const resolveAuthoritativeElapsed = async (formHours, formMinutes) => {
    const resynced = sendGetTimerAndConfirm ? await sendGetTimerAndConfirm() : null;
    // Only an EXPLICIT "started: false" from the server means another tab really did
    // stop/log this session already - abort rather than risk a duplicate entry. A
    // timeout/no-response (resynced === null) is not that signal - it just means we
    // couldn't confirm either way (e.g. a slow connection, or a backend that hasn't
    // picked up the GET_TIMER requestId echo yet). Treating a timeout as "definitely
    // stopped elsewhere" used to abort the WHOLE submission before sendStop() was ever
    // called - the timer kept running and the form never closed, looking exactly like
    // a hung save. Proceed with best effort instead; sendStop() right below is itself
    // a real, authoritative check.
    if (resynced?.started === false) return null;

    let authoritativeHours = formHours;
    let authoritativeMinutes = formMinutes;
    if (resynced) {
      const resyncedGoalMs = Number(resynced.goal);
      const resyncedTimeMs = Number(resynced.time);
      const trueRemainingMs = resynced.paused
        ? resyncedTimeMs
        : Math.max(0, resyncedTimeMs - (Date.now() - new Date(resynced.startAt).getTime()));
      const elapsedMs = Math.max(0, resyncedGoalMs - trueRemainingMs);
      authoritativeHours = Math.floor(elapsedMs / 3600000);
      authoritativeMinutes = Math.floor((elapsedMs % 3600000) / 60000);
    }
    return { authoritativeHours, authoritativeMinutes };
  };

  // Extracted out of submitTimerTimeEntry to keep its cognitive complexity down (SonarQube
  // S3776) - submits the authoritative entry and classifies the result, including the
  // duplicate-409 case the non-Timer path's postNewTimeEntry also handles. Returns
  // 'duplicate' | 'failed' | 'saved'.
  const saveTimerEntry = async (
    timeEntry,
    authoritativeHours,
    authoritativeMinutes,
    personId,
    taskId,
    allowDuplicate,
  ) => {
    let saveStatus;
    let saveCode;
    try {
      const payload = allowDuplicate ? { ...timeEntry, allowDuplicate: true } : timeEntry;
      const saveResult = await props.postTimeEntry(payload, {
        displayedUserId: props.displayedUserId,
        detailed: true,
      });
      ({ status: saveStatus, code: saveCode } = saveResult || {});
    } catch (error) {
      // The timer is already safely stopped server-side, so retrying here only re-attempts
      // the save - it cannot log the same worked time twice.
      toast.error(`The timer was stopped, but logging the time failed. Please try again. Error: ${error}`);
      return 'failed'; // form stays open with hours/minutes intact for retry
    }
    // The timer is already safely stopped server-side, so a duplicate the user confirms via
    // PROCEED only needs to retry the save (with allowDuplicate) - not re-stop the timer.
    if (!allowDuplicate && saveStatus === 409 && saveCode === 'DUPLICATE_TIME_ENTRY') {
      pendingDuplicatePayloadRef.current = { ...timeEntry };
      setDuplicateModalVisible(true);
      return 'duplicate'; // form stays open; the duplicate modal takes over from here
    }
    // postTimeEntry swallows HTTP errors and resolves with the response status instead of
    // throwing, so a 500 would otherwise fall straight through to the "success" path below
    // and tell the user their time was logged when it was not.
    if (!saveStatus || saveStatus < 200 || saveStatus >= 300) {
      toast.error(`The timer was stopped, but logging the time failed (status ${saveStatus}). Please try again.`);
      return 'failed'; // form stays open with hours/minutes intact for retry
    }

    confirmedStopRef.current = null;
    if (onTimeSubmitted) {
      onTimeSubmitted({
        hours: authoritativeHours,
        minutes: authoritativeMinutes,
        sessionId,
        timestamp: new Date().toISOString(),
        userProfile: `${userProfile?.firstName || ''} ${userProfile?.lastName || ''}`.trim(),
      });
    }
    dispatch(
      updateIndividualTaskTime({
        newTime: { hours: authoritativeHours, minutes: authoritativeMinutes },
        taskId,
        personId,
      }),
    );
    return 'saved';
  };

  // This is the Timer-sourced stop-then-save flow on its own. Returns
  // 'already-stopped' | 'failed' | 'duplicate' | 'saved' so the caller can drive its own
  // form/submitting state.
  const submitTimerTimeEntry = async (
    timeEntry,
    formHours,
    formMinutes,
    personId,
    taskId,
    allowDuplicate = false,
  ) => {
    let authoritativeHours;
    let authoritativeMinutes;

    if (confirmedStopRef.current) {
      // A prior attempt in this same form session already computed its authoritative elapsed
      // time and sent (or tried to send) STOP_TIMER, whether or not that stop was confirmed in
      // time - reuse it and skip straight to saving. Re-running GET_TIMER here would read back
      // the server's now-stopped state and be mistaken for "stopped elsewhere" (see below),
      // discarding time that only failed to *save* or whose stop ack simply arrived late.
      ({ hours: authoritativeHours, minutes: authoritativeMinutes } = confirmedStopRef.current);
    } else {
      const resolved = await resolveAuthoritativeElapsed(formHours, formMinutes);
      if (!resolved) {
        toast.info('This timer session was already stopped or logged elsewhere - please refresh.');
        return 'already-stopped';
      }
      ({ authoritativeHours, authoritativeMinutes } = resolved);

      // Bypasses validateForm (which only checks the form's own input fields), so the
      // same 1-minute/5-hour bounds are enforced here before this gets anywhere near
      // sendStop()/postTimeEntry.
      if (!isElapsedTimeWithinBounds(authoritativeHours, authoritativeMinutes)) {
        toast.error(
          `Could not log an invalid elapsed time (${authoritativeHours}h ${authoritativeMinutes}m). Please refresh and try again.`,
        );
        return 'failed';
      }

      // Cache BEFORE calling sendStop(), not after it resolves true - sendStop() gives up
      // and resolves false after a flat timeout even if the server actually processed
      // STOP_TIMER just after that window closed. Caching early means a retry after that
      // kind of timeout still has the authoritative elapsed time to fall back on.
      confirmedStopRef.current = { hours: authoritativeHours, minutes: authoritativeMinutes };

      const timerStopped = await sendStop();
      if (!timerStopped) {
        toast.error('Could not confirm the timer stopped - your time was NOT logged. Please try again.');
        return 'failed'; // cached above - a retry skips this branch and saves directly
      }
    }
    timeEntry.hours = authoritativeHours;
    timeEntry.minutes = authoritativeMinutes;

    return saveTimerEntry(
      timeEntry,
      authoritativeHours,
      authoritativeMinutes,
      personId,
      taskId,
      allowDuplicate,
    );
  };

  // Extracted out of submitTimeEntry to keep that function's cognitive complexity down
  // (SonarQube S3776) - runs the from-specific side effects (refresh lists, bump the task's
  // tracked time, etc.) after a non-Timer save has already gone through.
  const runPostSubmitActions = async (timeEntry, formHours, formMinutes, personId, taskId, isTangible) => {
    switch (from) {
      case 'WeekEnd':
        // Handle week-end time log completion
        if (props.onComplete) {
          await props.onComplete(timeEntry);
        }
        clearForm();
        break;
      case 'TimeLog': {
        const date = moment(formValues.dateOfWork);
        const today = moment().tz('America/Los_Angeles');
        const offset = today.week() - date.week();
        props.getTimeEntriesForWeek(timeEntryUserId, Math.min(offset, 3));
        clearForm();

        if (isTangible) {
          dispatch(
            updateIndividualTaskTime({
              newTime: { hours: formHours, minutes: formMinutes },
              taskId,
              personId,
            }),
          );
        }
        break;
      }
      case 'WeeklyTab':
        await Promise.all([
          props.getUserProfile(timeEntryUserId),
          props.getTimeEntriesForWeek(timeEntryUserId, tab),
        ]);
        break;
      default:
        break;
    }

    if (from !== 'WeekEnd' && !reminder.editLimitNotification) {
      setReminder(r => ({
        ...r,
        editLimitNotification: !r.editLimitNotification,
      }));
    }
  };

  // Extracted out of submitTimeEntry to keep its cognitive complexity down (SonarQube
  // S3776) - Timer-sourced entries go through submitTimerTimeEntry and its own three
  // outcomes instead of the non-Timer save/duplicate/postSubmit flow below.
  const handleTimerSubmit = async (
    timeEntry,
    formHours,
    formMinutes,
    personId,
    taskId,
    allowDuplicate,
    handleFormReset,
  ) => {
    const result = await submitTimerTimeEntry(
      timeEntry,
      formHours,
      formMinutes,
      personId,
      taskId,
      allowDuplicate,
    );
    if (result === 'already-stopped') {
      handleFormReset();
    } else if (result === 'saved') {
      // Closes the modal (not just clearing its fields) - the save is done and the timer is
      // stopped, so there's nothing left for the user to see here; leaving it open after a
      // slow save looked exactly like the save had silently failed or hung.
      clearForm(true);
    }
    setSubmitting(false);
    if (!edit) postRequestInFlightRef.current = false;
  };

  const submitTimeEntry = async ({ retryPayload, allowDuplicate = false } = {}) => {
    if (!edit && postRequestInFlightRef.current) return;
    if (!edit) {
      postRequestInFlightRef.current = true;
      setSubmitting(true);
    }

    // Prevent submission when logging timer time but timer is disconnected
    if (from === 'Timer' && timerConnected === false) {
      toast.error('Cannot log time entry while timer is disconnected. Please wait for connection to be restored or refresh the page.');
      postRequestInFlightRef.current = false;
      setSubmitting(false);
      return;
    }

    const timeEntry = { ...(retryPayload || formValues) };
    const { hours: formHours, minutes: formMinutes, personId, taskId, isTangible } = timeEntry;
    const isTimeModified = edit && (initialHours !== formHours || initialMinutes !== formMinutes);

    if (!retryPayload && !validateForm(isTimeModified)) {
      postRequestInFlightRef.current = false;
      setSubmitting(false);
      return;
    }

    const handleFormReset = () => {
      setFormValues(initialFormValues);
      setReminder(initialReminder);
      if (isOpen) toggle();
      setSubmitting(false);
    };

    const handleError = error => {
      toast.error(`An error occurred while attempting to submit your time entry. Error: ${error}`);
      setSubmitting(false);
    };

    // Timer-sourced entries: stop the timer (server-confirmed) BEFORE saving, not after -
    // the old order saved first and stopped second, so a failed/late stop (or a stale second
    // tab) could leave the exact same worked time logged twice. A fresh GET_TIMER resync goes
    // first so a stale tab - whose own local "started" flag may not have caught up with
    // another tab already stopping/logging this same session - doesn't save a duplicate.
    if (from === 'Timer') {
      await handleTimerSubmit(
        timeEntry,
        formHours,
        formMinutes,
        personId,
        taskId,
        allowDuplicate,
        handleFormReset,
      );
      return;
    }

    const postNewTimeEntry = async () => {
      const payload = allowDuplicate ? { ...timeEntry, allowDuplicate: true } : timeEntry;
      const result = await props.postTimeEntry(payload, {
        displayedUserId: props.displayedUserId,
        detailed: true,
      });
      const { status, code } = result || {};

      if (!allowDuplicate && status === 409 && code === 'DUPLICATE_TIME_ENTRY') {
        pendingDuplicatePayloadRef.current = { ...timeEntry };
        setDuplicateModalVisible(true);
        setSubmitting(false);
        return false;
      }

      if (!Number.isInteger(status) || status < 200 || status >= 300) {
        handleError(`request failed with status ${status}`);
        return false;
      }
      return true;
    };

    try {
      if (edit) {
        await props.editTimeEntry(data._id, timeEntry, initialDateOfWork);
      } else if (!(await postNewTimeEntry())) {
        return;
      }

      await runPostSubmitActions(timeEntry, formHours, formMinutes, personId, taskId, isTangible);
      pendingDuplicatePayloadRef.current = null;
      handleFormReset();
    } catch (error) {
      handleError(error);
    } finally {
      if (!edit) postRequestInFlightRef.current = false;
    }
  };

  const handleDuplicateCancel = () => {
    const targetPersonId = timeEntryUserId;
    pendingDuplicatePayloadRef.current = null;
    restoreFocusAfterDuplicateEditRef.current = false;
    setDuplicateModalVisible(false);
    // Timer-sourced entries already stopped the timer (and cached its authoritative elapsed
    // time in confirmedStopRef) before this duplicate warning ever appeared - there is no way
    // to un-stop it server-side. Closing the form here would throw that worked time away with
    // no way to get it back, contradicting this button's own "timer is not reset, nothing is
    // submitted" promise. Leave the form open with the cached time intact instead.
    if (from === 'Timer') return;
    if (isOpen) toggle();
    if (onDuplicateCancel) onDuplicateCancel(targetPersonId);
  };

  const handleDuplicateEdit = () => {
    restoreFocusAfterDuplicateEditRef.current = true;
    setDuplicateModalVisible(false);
    pendingDuplicatePayloadRef.current = null;
  };

  const handleDuplicateModalClosed = () => {
    if (!restoreFocusAfterDuplicateEditRef.current) return;
    restoreFocusAfterDuplicateEditRef.current = false;
    window.setTimeout(() => notesEditorRef.current?.focus(), 0);
  };

  const handleDuplicateProceed = async () => {
    const payload = pendingDuplicatePayloadRef.current;
    if (!payload || postRequestInFlightRef.current) return;
    restoreFocusAfterDuplicateEditRef.current = false;
    setDuplicateModalVisible(false);
    setSubmitting(true);
    await submitTimeEntry({ retryPayload: payload, allowDuplicate: true });
  };

  const handleSubmit = async event => {
    if (event) {
      event.preventDefault();
    }
    setSubmitting(true);
  
    if (edit && isEqual(formValues, initialFormValues)) {
      toast.info(`Nothing is changed for this time entry`);
      setSubmitting(false);
      return;
    }
  
    const maxHours = maxHoursPerEntry || 40;
    const totalHours =
      Number(formValues.hours || 0) + Number(formValues.minutes || 0) / 60;

    if (from === 'TimeLog' && maxHoursPerEntry && totalHours > maxHours) {
      toast.warning(
        `Hold up, workhorse! You’ve hit the ${maxHours}-hour limit for a single entry. You can pop in a new time log for any additional hours.`
      );
      setSubmitting(false);
      return;
    }
  
    if (!edit && !formValues.isTangible) {
      setTimelogConfirmationModalVisible(true);
      setSubmitting(false);
      return;
    }
  
    await submitTimeEntry();
  };
  

  const handleTangibleTimelogConfirm = async () => {
    setTimelogConfirmationModalVisible(false);
    await submitTimeEntry();
  };

  const handleTangibleTimelogCancel = () => {
    setTimelogConfirmationModalVisible(false);
  };

  const tangibleInfoModalToggle = e => {
    e.preventDefault();
    setTangibleInfoModalVisibility(!isTangibleInfoModalVisible);
  };

  const aboutModalToggle = e => {
    e.preventDefault();
    setAboutModalVisible(!isTangibleInfoModalVisible);
  };

  const buildOptions = () => {
    const projectsObject = {};

    // Initialize default option
    const options = [];

    // Build projectsObject with WBS and tasks
    const buildProjectsObject = () => {
      timeEntryFormUserProjects.forEach(project => {
        const { projectId } = project;
        project.WBSObject = {};
        projectsObject[projectId] = project;
      });

      timeEntryFormUserTasks.forEach(task => {
        const { projectId, wbsId, _id: taskId, wbsName, projectName } = task;
        if (!projectsObject[projectId]) {
          projectsObject[projectId] = {
            projectName,
            WBSObject: {
              [wbsId]: {
                wbsName,
                taskObject: { [taskId]: task },
              },
            },
          };
        } else if (!projectsObject[projectId].WBSObject[wbsId]) {
          projectsObject[projectId].WBSObject[wbsId] = {
            wbsName,
            taskObject: { [taskId]: task },
          };
        } else {
          projectsObject[projectId].WBSObject[wbsId].taskObject[taskId] = task;
        }
      });
    };

    // Add options for tasks, WBS, and projects
    const buildOptionsFromProjects = () => {
      Object.entries(projectsObject).forEach(([projectId, project]) => {
        const { projectName, WBSObject } = project;

        // Add project option
        options.push(
          <option value={projectId} key={projectId}>
            {projectName}
          </option>,
        );

        Object.entries(WBSObject).forEach(([wbsId, WBS]) => {
          const { wbsName, taskObject } = WBS;

          // Add WBS option if it has tasks
          if (Object.keys(taskObject).length) {
            options.push(
              <option value={`${projectId}/${wbsId}`} key={`TimeEntryForm_${wbsId}`} disabled>
                {`\u2003WBS: ${wbsName}`}
              </option>,
            );

            Object.entries(taskObject).forEach(([taskId, task]) => {
              const { taskName } = task;

              // Add task option
              options.push(
                <option value={`${projectId}/${wbsId}/${taskId}`} key={`TimeEntryForm_${taskId}`}>
                  {`\u2003\u2003 ↳ ${taskName}`}
                </option>,
              );
            });
          }
        });
      });
    };

    // Build the projects object and options
    buildProjectsObject();
    buildOptionsFromProjects();

    return options;
  };

  /**
   * Rectify: This will run whenever TimeEntryForm is opened, since time entry data does not bound to store states (e.g., userProfile, userProjects, userTasks..)
   * */
  const loadAsyncData = async tuid => {
    setIsAsyncDataLoaded(false);
    try {
      const profileURL = ENDPOINTS.USER_PROFILE(tuid);
      const projectURL = ENDPOINTS.USER_PROJECTS(tuid);
      const taskURL = ENDPOINTS.TASKS_BY_USERID(tuid);

      const profilePromise = axios.get(profileURL);
      const projectPromise = axios.get(projectURL);
      const taskPromise = axios.get(taskURL);

      const [userProfileRes, userProjectsRes, userTasksRes] = await Promise.all([
        profilePromise,
        projectPromise,
        taskPromise,
      ]);
      setTimeEntryFormUserProfile(userProfileRes.data);
      setTimeEntryFormUserProjects(userProjectsRes.data);
      setTimeEntryFormUserTasks(userTasksRes.data);
      setIsAsyncDataLoaded(true);
    } catch (e) {
      toast.error('An error occurred while loading the form data. Please try again later.');
    }
  };

  const getActualDate = () => {
    try {
      const now = moment()
        .tz(userTimeZone)
        .toISOString();
      setActualDate(now);
    } catch (error) {
      setActualDate(null);
      toast.error('Failed to fetch the actual date. Please refresh and try logging time again');
    }
  };

  /* ---------------- useEffects -------------- */
  useEffect(() => {
    if (isAsyncDataLoaded) {
      const options = buildOptions();
      setProjectsAndTasksOptions(options);
    }
  }, [isAsyncDataLoaded, timeEntryFormUserProjects, timeEntryFormUserTasks]);

  // grab form data before editing
  useEffect(() => {
    if (isOpen) {
      loadAsyncData(timeEntryUserId);
    }
  }, [isOpen, timeEntryUserId]);

  useEffect(() => {
    if (isOpen) {
      setEditorKey(prev => prev + 1);
      setActualDate(null);
      getActualDate();
      confirmedStopRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    if (actualDate && !edit) {
      setFormValues(prev => ({
        ...prev,
        dateOfWork: moment(actualDate)
          .tz('America/Los_Angeles')
          .format('YYYY-MM-DD'),
      }));
    }
  }, [actualDate, edit]);

  useEffect(() => {
    setFormValues(prev => {
      const next = { ...prev, ...data };
      // Once a Timer-sourced stop has been computed/sent for THIS submission attempt,
      // the authoritative elapsed time lives in confirmedStopRef, not in this live `data`
      // prop. Timer.jsx's logTimer keeps recalculating from the live countdown, so the
      // moment a late STOP_TIMER ack lands the leftover/zeroed session time flows back
      // down here as a new `data` object - overwriting the Hours/Minutes fields with 0
      // right while the form sits open waiting for the user to retry a failed save, and
      // (since those fields are disabled for Timer entries) leaving them with no way to
      // fix it back and nothing to resubmit.
      if (confirmedStopRef.current) {
        next.hours = prev.hours;
        next.minutes = prev.minutes;
      }
      return next;
    });
  }, [data]);

  const { fontColor, headerBg, bodyBg, modalClass, modalStyle, buttonStyle } = timeEntryTheme(darkMode);

  return (
    <>
      <Modal
        className={modalClass}
        isOpen={isOpen}
        toggle={toggleForm}
        data-testid="timeEntryFormModal"
        style={modalStyle}
      >
        <TimeEntryFormHeader
          edit={edit}
          isTangible={formValues.isTangible}
          darkMode={darkMode}
          viewingUser={viewingUser}
          isAsyncDataLoaded={isAsyncDataLoaded}
          toggle={toggleForm}
          aboutModalToggle={aboutModalToggle}
          headerBg={headerBg}
        />
        <ModalBody className={bodyBg}>
          <Form>
            <FormGroup>
              <Label for="dateOfWork" className={fontColor}>
                Date
              </Label>
              <Input
                type="date"
                name="dateOfWork"
                id="dateOfWork"
                value={formValues.dateOfWork}
                onChange={handleInputChange}
                // min={userProfile?.isFirstTimelog === true ? moment().toISOString().split('T')[0] : userProfile?.startDate.split('T')[0]}
                disabled={splitMode || !canEditTimeEntryDate}
                className={
                  darkMode ? 'bg-darkmode-liblack text-light border-0 calendar-icon-dark' : ''
                }
              />
              {'dateOfWork' in errors && (
                <div className="text-danger">
                  <small>{errors.dateOfWork}</small>
                </div>
              )}
            </FormGroup>
            <FormGroup>
              <Label for="timeSpent" className={fontColor}>
                Time (HH:MM)
              </Label>
              <Row form>
                <Col>
                <Input
                  type="number"
                  name="hours"
                  id="hours"
                  min={0}
                  placeholder="Hours"
                  value={formValues.hours}
                  onChange={handleInputChange}
                  disabled={splitMode || !canChangeTime}
                  className={darkMode ? 'bg-darkmode-liblack text-light border-0' : ''}
                />
                </Col>
                <Col>
                  <Input
                    type="number"
                    name="minutes"
                    id="minutes"
                    min={0}
                    max={59}
                    placeholder="Minutes"
                    value={formValues.minutes}
                    onChange={handleInputChange}
                    onFocus={(e) => {
                      if (e.target.value === '0') {
                        setFormValues((prev) => ({ ...prev, minutes: '' }));
                      }
                    }}
                    onKeyDown={allowOnlyNumbersKeyDown}
                    disabled={splitMode || !canChangeTime}
                    className={darkMode ? 'bg-darkmode-liblack text-light border-0' : ''}
                  />
                </Col>
              </Row>
              {'time' in errors && (
                <div className="text-danger">
                  <small>{errors.time}</small>
                </div>
              )}
            </FormGroup>
            {splitAvailable && (
              <SplitModeToggle
                locked={splitLocked}
                mode={splitMode}
                tooShort={splitTooShort}
                timerSessionId={props.timerSessionId}
                fontColor={fontColor}
                onChange={setSplitMode}
              />
            )}
            {splitMode ? (
              <SplitTimeEntryForm
                key={`${authUser.userid}:${props.timerSessionId || ''}`}
                personId={authUser.userid}
                batchId={props.timerSessionId || ''}
                dateOfWork={formValues.dateOfWork}
                totalMinutes={splitTotalMinutes}
                tasks={timeEntryFormUserTasks}
                loading={!isAsyncDataLoaded}
                connected={timerConnected !== false}
                darkMode={darkMode}
                onComplete={finishSplit}
                onLockChange={setSplitLocked}
              />
            ) : <>
            <FormGroup>
              <Label for="projectOrTask" className={fontColor}>
                Project/Task
              </Label>
              <Input
                type="select"
                name="projectOrTask"
                id="projectOrTask"
                value={projectOrTaskId || 'defaultProject'}
                onChange={handleProjectOrTaskChange}
                className={darkMode ? 'bg-darkmode-liblack text-light border-0' : ''}
              >
                {/* static placeholder always in the DOM */}
                <option value="defaultProject" disabled>
                  Select Project/Task
                </option>
                {/* then any loaded project/task options */}
                {projectsAndTasksOptions}
              </Input>
              {'projectId' in errors && (
                <div className="text-danger">
                  <small>{errors.projectId}</small>
                </div>
              )}
            </FormGroup>
            <FormGroup>
              <Label for="notes" className={fontColor}>
                Notes
              </Label>

              <div
                onClick={() =>
                  //prettier-ignore
                  formValues.projectId === '' && toast.error('Please select a project or task in the dropdown first.')
                }
                onKeyDown={() => {}} // Empty onKeyDown added to prevent ESLint error
                role='button'
                tabIndex={0}
                style={{ cursor: formValues.projectId === '' ? 'not-allowed' : 'text' }}
              >
                <div
                  style={{
                    pointerEvents: formValues.projectId === '' ? 'none' : 'auto',
                    opacity: formValues.projectId === '' ? 0.8 : 1,
                  }}
                >
                  <Editor
                    key={editorKey}
                    tinymceScriptSrc="/tinymce/tinymce.min.js"
                    init={TINY_MCE_INIT_OPTIONS}
                    id="notes"
                    name="notes"
                    className="form-control"
                    value={formValues.notes}
                    onInit={(_event, editor) => {
                      notesEditorRef.current = editor;
                    }}
                    onEditorChange={handleEditorChange}
                    disabled={!(isSameDayAuthUserEdit || canEditTimeEntryDescription)}
                  />
                </div>
              </div>

              {'notes' in errors && (
                <div className="text-danger">
                  <small>{errors.notes}</small>
                </div>
              )}
            </FormGroup>
            <FormGroup check>
              <Label check className={fontColor}>
                <Input
                  type="checkbox"
                  name="isTangible"
                  checked={formValues.isTangible}
                  onChange={handleInputChange}
                  disabled={!canEditTimeEntryToggleTangible}
                />
                Tangible&nbsp;
                <i
                  className={`fa fa-info-circle ${styles.customStyle}`}
                  data-tip
                  data-for="tangibleTip"
                  aria-hidden="true"
                  title="tangibleTip"
                  onClick={tangibleInfoModalToggle}
                />
                <ReactTooltip id="tangibleTip" place="bottom" effect="solid">
                  Click this icon to learn about tangible and intangible time.
                </ReactTooltip>
              </Label>
            </FormGroup>
            </>}
          </Form>
        </ModalBody>
        <ModalFooter className={bodyBg}>
          <small className="mr-auto">* All the fields are required</small>
          {!splitMode && (
            <>
          <Button onClick={clearForm} color="danger" style={buttonStyle}>
            Clear Form
          </Button>
          <Button
            color="primary"
            onClick={handleSubmit}
            style={buttonStyle}
            disabled={!actualDate || submitting}
          >
            {(() => {
              if (edit) {
                return submitting ? 'Saving...' : 'Save';
              }
              return submitting ? 'Submitting...' : 'Submit';
            })()}
          </Button>
            </>
          )}
        </ModalFooter>
      </Modal>
      <TangibleInfoModal
        visible={isTangibleInfoModalVisible}
        setVisible={setTangibleInfoModalVisibility}
        darkMode={darkMode}
      />
      <AboutModal
        visible={isAboutModalVisible}
        setVisible={setAboutModalVisible}
        darkMode={darkMode}
      />
      <ReminderModal
        inputs={formValues}
        data={data}
        edit={edit}
        reminder={reminder}
        visible={reminder.openModal}
        setVisible={toggleRemainder}
        cancelChange={cancelChange}
        darkMode={darkMode}
      />
      <TimeLogConfirmationModal
        isOpen={isTimelogConfirmationModalVisible}
        toggleModal={handleTangibleTimelogCancel}
        onConfirm={handleTangibleTimelogConfirm}
        onReject={handleTangibleTimelogCancel}
        onIntangible={handleTangibleTimelogConfirm}
        darkMode={darkMode}
      />
      <DuplicateTimeLogModal
        isOpen={isDuplicateModalVisible}
        onCancel={handleDuplicateCancel}
        onEdit={handleDuplicateEdit}
        onProceed={handleDuplicateProceed}
        onClosed={handleDuplicateModalClosed}
        darkMode={darkMode}
      />
    </>
  );
}

TimeEntryForm.propTypes = {
  from: PropTypes.string,
  sendStop: PropTypes.func,
  sendGetTimerAndConfirm: PropTypes.func,
  edit: PropTypes.bool.isRequired,
  toggle: PropTypes.func.isRequired,
  isOpen: PropTypes.bool.isRequired,
  data: PropTypes.any.isRequired,
  tab: PropTypes.number,
  darkMode: PropTypes.bool,
  userProfile: PropTypes.shape({
    firstName: PropTypes.string,
    lastName: PropTypes.string,
    timeZone: PropTypes.string,
  }),
  userProjects: PropTypes.arrayOf(PropTypes.object), // eslint-disable-line react/forbid-prop-types
  onTimeSubmitted: PropTypes.func,
  onDuplicateCancel: PropTypes.func,
  sessionId: PropTypes.string,
  timerSessionId: PropTypes.string,
  timerStats: PropTypes.object, // eslint-disable-line react/forbid-prop-types
  timerConnected: PropTypes.bool,
  maxHoursPerEntry: PropTypes.number,
  handleStop: PropTypes.func,
};

const mapStateToProps = state => ({
  authUser: state.auth.user,
  darkMode: state.theme.darkMode,
  userProjects: state.userProjects.projects,
  displayedUserId: state.userProfile?._id,
});

export default connect(mapStateToProps, {
  hasPermission,
  getUserProfile,
  editTimeEntry,
  postTimeEntry,
  getTimeEntriesForWeek,
})(TimeEntryForm);
