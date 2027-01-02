import axios from 'axios';
import { v4 as uuidv4 } from 'uuid';
import { ENDPOINTS } from '~/utils/URL';
import { Component } from 'react';
import PropTypes from 'prop-types';
import {
  Alert,
  Container,
  Row,
  Col,
  Form,
  FormGroup,
  Label,
  Input,
  CustomInput,
  Button,
  TabContent,
  TabPane,
  Nav,
  NavItem,
  NavLink,
  Modal,
  ModalHeader,
  ModalBody,
  ModalFooter,
  UncontrolledDropdown,
  DropdownMenu,
  DropdownItem,
  DropdownToggle,
} from 'reactstrap';
import styles from './WeeklySummary.module.css';
import { connect } from 'react-redux';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faExternalLinkAlt } from '@fortawesome/free-solid-svg-icons';
import { Editor } from '@tinymce/tinymce-react';
import moment from 'moment';
import 'moment-timezone';
import Joi from 'joi';
import { toast } from 'react-toastify';
import classnames from 'classnames';
import { getUserProfile } from '~/actions/userProfile';
import { boxStyle, boxStyleDark } from '~/styles';
import {
  DEV_ADMIN_ACCOUNT_EMAIL_DEV_ENV_ONLY,
  DEV_ADMIN_ACCOUNT_CUSTOM_WARNING_MESSAGE_DEV_ENV_ONLY,
  PROTECTED_ACCOUNT_MODIFICATION_WARNING_MESSAGE,
} from '../../utils/constants';
import { WeeklySummaryContentTooltip, MediaURLTooltip } from './WeeklySummaryTooltips';
import SkeletonLoading from '../common/SkeletonLoading';
import DueDateTime from './DueDateTime';
import {
  getWeeklySummaries as getUserWeeklySummaries,
  updateWeeklySummaries,
} from '../../actions/weeklySummaries';
import CurrentPromptModal from './CurrentPromptModal';
import WriteForMeModal from './WriteForMeModal';

// Images are not allowed in weekly summary
const customImageUploadHandler = () =>
  new Promise((_, reject) => {
    // eslint-disable-next-line prefer-promise-reject-errors
    reject({ message: 'Pictures are not allowed here!', remove: true });
  });

const escapeSummaryText = text =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const hasSummaryContent = value => {
  const parsedSummary = new DOMParser().parseFromString(value, 'text/html');
  const summaryText = parsedSummary.body.textContent || '';
  return summaryText.replaceAll('\u00a0', ' ').trim().length > 0;
};

// Need this export here in order for automated testing to work.
export class WeeklySummary extends Component {
  summaryEditors = {};

  // eslint-disable-next-line react/state-in-constructor
  state = {
    summariesCountShowing: 0,
    originSummaries: {
      summary: '',
      summaryLastWeek: '',
      summaryBeforeLast: '',
      summaryThreeWeeksAgo: '',
    },
    formElements: {
      summary: '',
      wordCount: 0,
      summaryLastWeek: '',
      summaryBeforeLast: '',
      summaryThreeWeeksAgo: '',
      mediaUrl: '',
      weeklySummariesCount: 0,
      mediaConfirm: false,
      editorConfirm: false,
      proofreadConfirm: false,
    },
    dueDate: moment()
      .tz('America/Los_Angeles')
      .endOf('week')
      .toISOString(),
    dueDateLastWeek: moment()
      .tz('America/Los_Angeles')
      .endOf('week')
      .subtract(1, 'week')
      .toISOString(),
    dueDateBeforeLast: moment()
      .tz('America/Los_Angeles')
      .endOf('week')
      .subtract(2, 'week')
      .toISOString(),
    dueDateThreeWeeksAgo: moment()
      .tz('America/Los_Angeles')
      .endOf('week')
      .subtract(3, 'week')
      .toISOString(),
    uploadDatesElements: {
      uploadDate: this.dueDate,
      uploadDateLastWeek: this.dueDateLastWeek,
      uploadDateBeforeLast: this.dueDateBeforeLast,
      uploadDateThreeWeeksAgo: this.dueDateThreeWeeksAgo,
    },
    submittedCountInFourWeeks: 0,
    activeTab: '1',
    errors: {},
    fetchError: null,
    loading: true,
    editPopup: false,
    mediaChangeConfirm: false,
    mediaFirstChange: false,
    moveSelect: '-1',
    movePopup: false,
    moveConfirm: false,
    isSavingMove: false,
    gracePeriodModalOpen: false,
  };

  // Minimum word count of 50 (handle words that also use non-ASCII characters by counting whitespace rather than word character sequences).
  regexPattern = /^\s*(?:\S+(?:\s+|$)){50,}$/;
  // individual rules, so we can validate one field at a time

  fieldSchemas = {
    mediaUrl: Joi.string()
      .trim()
      .uri()
      .required()
      .label('Media URL'),

    // summary is optional, so we allow '' to bypass
    summary: Joi.string()
      .allow('')
      .regex(this.regexPattern)
      .label('Minimum 50 words'),

    // allow 0 so your default state (0) doesn’t error
    wordCount: Joi.number()
      .min(50)
      .allow(0)
      .label('word count must be greater than 50 words'),

    summaryLastWeek: Joi.string()
      .allow('')
      .regex(this.regexPattern)
      .label('Minimum 50 words'),
    summaryBeforeLast: Joi.string()
      .allow('')
      .regex(this.regexPattern)
      .label('Minimum 50 words'),
    summaryThreeWeeksAgo: Joi.string()
      .allow('')
      .regex(this.regexPattern)
      .label('Minimum 50 words'),

    // these three only accept `true`
    mediaConfirm: Joi.boolean().invalid(false),
    editorConfirm: Joi.boolean().invalid(false),
    proofreadConfirm: Joi.boolean().invalid(false),
  };

  // regexPattern = /^(?=(?:\S*\s){50,})\S*$/;

  schema = Joi.object({
    mediaUrl: Joi.string()
      .trim()
      .uri()
      .required()
      .label('Media URL'),

    summary: Joi.string()
      .allow('')
      .regex(this.regexPattern)
      .label('Minimum 50 words'),

    wordCount: Joi.number()
      .min(50)
      .allow(0)
      .label('word count must be greater than 50 words'),

    summaryLastWeek: Joi.string()
      .allow('')
      .regex(this.regexPattern)
      .label('Minimum 50 words'),

    summaryBeforeLast: Joi.string()
      .allow('')
      .regex(this.regexPattern)
      .label('Minimum 50 words'),

    summaryThreeWeeksAgo: Joi.string()
      .allow('')
      .regex(this.regexPattern)
      .label('Minimum 50 words'),

    weeklySummariesCount: Joi.any(),

    // these three “invalid(false)” rules will fail if false
    mediaConfirm: Joi.boolean().invalid(false),
    editorConfirm: Joi.boolean().invalid(false),
    proofreadConfirm: Joi.boolean().invalid(false),
  });

  async componentDidMount() {
    const { dueDate: _dueDate } = this.state;
    // eslint-disable-next-line no-shadow
    const {
      getWeeklySummaries,
      displayUserId,
      currentUser,
      summaries,
      fetchError,
      loading,
      initialActiveTab,
    } = this.props;
    await getWeeklySummaries(displayUserId || currentUser.userid);

    const { mediaUrl, weeklySummaries, weeklySummariesCount } = summaries;

    const summary = (weeklySummaries && weeklySummaries[0] && weeklySummaries[0].summary) || '';
    const summaryLastWeek =
      (weeklySummaries && weeklySummaries[1] && weeklySummaries[1].summary) || '';
    const summaryBeforeLast =
      (weeklySummaries && weeklySummaries[2] && weeklySummaries[2].summary) || '';
    const summaryThreeWeeksAgo =
      (weeklySummaries && weeklySummaries[3] && weeklySummaries[3].summary) || '';

    // Before submitting summaries, count current submits in four weeks
    let submittedCountInFourWeeks = 0;
    if (summary !== '') {
      submittedCountInFourWeeks += 1;
    }
    if (summaryLastWeek !== '') {
      submittedCountInFourWeeks += 1;
    }
    if (summaryBeforeLast !== '') {
      submittedCountInFourWeeks += 1;
    }
    if (summaryThreeWeeksAgo !== '') {
      submittedCountInFourWeeks += 1;
    }

    const dueDateThisWeek = weeklySummaries && weeklySummaries[0] && weeklySummaries[0].dueDate;
    // Make sure server dueDate is not before the localtime dueDate.
    const dueDate = moment(dueDateThisWeek).isBefore(_dueDate) ? _dueDate : dueDateThisWeek;

    // Calculate due dates for the last three weeks by subtracting 1, 2, and 3 weeks from the current due date
    // and then setting the due date to the end of the ISO week (Saturday) for each respective week
    const dueDateLastWeek = moment(dueDate)
      .subtract(1, 'weeks')
      .toISOString();

    const dueDateBeforeLast = moment(dueDate)
      .subtract(2, 'weeks')
      .toISOString();
    const dueDateThreeWeeksAgo = moment(dueDate)
      .subtract(3, 'weeks')
      .toISOString();

    const uploadDateXWeeksAgo = x => {
      const summaryList = [summary, summaryLastWeek, summaryBeforeLast, summaryThreeWeeksAgo];
      const dueDateList = [dueDate, dueDateLastWeek, dueDateBeforeLast, dueDateThreeWeeksAgo];
      return summaryList[x] !== '' &&
        weeklySummaries &&
        weeklySummaries[x] &&
        weeklySummaries[x].uploadDate
        ? weeklySummaries[x].uploadDate
        : dueDateList[x];
    };
    const uploadDate = uploadDateXWeeksAgo(0);
    const uploadDateLastWeek = uploadDateXWeeksAgo(1);
    const uploadDateBeforeLast = uploadDateXWeeksAgo(2);
    const uploadDateThreeWeeksAgo = uploadDateXWeeksAgo(3);

    this.setState({
      originSummaries: {
        summary,
        summaryLastWeek,
        summaryBeforeLast,
        summaryThreeWeeksAgo,
      },
      formElements: {
        summary,
        summaryLastWeek,
        summaryBeforeLast,
        summaryThreeWeeksAgo,
        // wordCount: 0,
        mediaUrl: mediaUrl || '',
        weeklySummariesCount: weeklySummariesCount || 0,
        mediaConfirm: false,
        editorConfirm: false,
        proofreadConfirm: false,
      },
      uploadDatesElements: {
        uploadDate,
        uploadDateLastWeek,
        uploadDateBeforeLast,
        uploadDateThreeWeeksAgo,
      },
      dueDate,
      dueDateLastWeek,
      dueDateBeforeLast,
      dueDateThreeWeeksAgo,
      submittedCountInFourWeeks,
      activeTab: initialActiveTab || '1',
      fetchError,
      loading,
      editPopup: false,
      mediaChangeConfirm: false,
      mediaFirstChange: false,
    });

    // console.log('this.props.userRole in WeeklySummary: ', this.props.userRole);
  }

  doesDateBelongToWeek = (dueDate, weekIndex) => {
    const pstStartOfWeek = moment()
      .tz('America/Los_Angeles')
      .startOf('week')
      .subtract(weekIndex, 'week');
    const pstEndOfWeek = moment()
      .tz('America/Los_Angeles')
      .endOf('week')
      .subtract(weekIndex, 'week');
    const fromDate = moment(pstStartOfWeek).toDate();
    const toDate = moment(pstEndOfWeek).toDate();
    return moment(dueDate).isBetween(fromDate, toDate, undefined, '[]');
  };

  toggleTab = tab => {
    const { activeTab } = this.state;
    if (activeTab !== tab) {
      this.setState({ activeTab: tab });
    }
  };

  toggleMovePopup = () => {
    this.setState(prev => ({ movePopup: !prev.movePopup }));
  };

  toggleShowPopup = showPopup => {
    const { mediaChangeConfirm } = this.state;
    if (!mediaChangeConfirm) {
      this.setState({ editPopup: !showPopup });
    } else {
      this.setState({ editPopup: false });
    }
  };

  handleMoveSelect = moveWeek => {
    this.setState({ moveSelect: moveWeek, movePopup: true });
  };

  handleMove = () => {
    const { isNotAllowedToEdit } = this.props;
    if (isNotAllowedToEdit) {
      // eslint-disable-next-line no-alert
      alert(PROTECTED_ACCOUNT_MODIFICATION_WARNING_MESSAGE);
      return;
    }
    const { moveSelect, formElements, activeTab, movePopup } = this.state;
    const newformElements = { ...formElements };

    if (activeTab !== moveSelect) {
      let movedContent = '';
      switch (activeTab) {
        case '1':
          movedContent = newformElements.summary;
          newformElements.summary = '';
          break;
        case '2':
          movedContent = newformElements.summaryLastWeek;
          newformElements.summaryLastWeek = '';
          break;
        case '3':
          movedContent = newformElements.summaryBeforeLast;
          newformElements.summaryBeforeLast = '';
          break;
        case '4':
          movedContent = newformElements.summaryThreeWeeksAgo;
          newformElements.summaryThreeWeeksAgo = '';
          break;
        default:
          break;
      }
      switch (moveSelect) {
        case '1':
          newformElements.summary = movedContent;
          break;
        case '2':
          newformElements.summaryLastWeek = movedContent;
          break;
        case '3':
          newformElements.summaryBeforeLast = movedContent;
          break;
        case '4':
          newformElements.summaryThreeWeeksAgo = movedContent;
          break;
        default:
          break;
      }
    }
    // eslint-disable-next-line consistent-return
    return newformElements;
  };

  validate = () => {
    const options = { abortEarly: false };
    const { formElements } = this.state;
    const { error } = this.schema.validate(formElements, options);

    if (!error) return {};

    return error.details.reduce((errs, { path: [key], message }) => {
      let customMessage;
      // override for our three checkboxes
      if (key === 'mediaConfirm') {
        customMessage = 'Please confirm that you have provided the required media files.';
      } else if (key === 'editorConfirm') {
        customMessage = 'Please confirm that you used an AI editor to write your summary.';
      } else if (key === 'proofreadConfirm') {
        customMessage = 'Please confirm that you have proofread your summary.';
      } else {
        // leave Joi’s default message for everything else
        customMessage = message;
      }
      return { ...errs, [key]: customMessage };
    }, {});
  };

  validateProperty = inputOrEvent => {
    // normalize: if someone passed the event, pull out currentTarget
    const input = inputOrEvent.currentTarget || inputOrEvent;
    const { name, type, checked, value } = input;
    const attr = type === 'checkbox' ? checked : value;

    // get the individual Joi rule
    const rule = this.fieldSchemas[name];
    if (!rule) return null;

    // build a one‐field schema and validate
    const singleSchema = Joi.object({ [name]: rule });
    const { error } = singleSchema.validate({ [name]: attr });

    if (!error) return null;

    // custom messages for your three checkboxes:
    if (name === 'mediaConfirm') {
      return 'Please confirm that you have provided the required media files.';
    }
    if (name === 'editorConfirm') {
      return 'Please confirm that you used an AI editor to write your summary.';
    }
    if (name === 'proofreadConfirm') {
      return 'Please confirm that you have proofread your summary.';
    }

    // otherwise, return Joi’s default
    return error.details[0].message;
  };

  validateEditorProperty = (value, name) => {
    const rule = this.fieldSchemas[name];
    if (!rule) return null;

    const singleSchema = Joi.object({ [name]: rule });
    const { error } = singleSchema.validate({ [name]: value });
    return error ? error.details[0].message : null;
  };

  handleInputChange = event => {
    const {
      formElements: _formElements,
      mediaChangeConfirm,
      errors: _errors,
      editPopup,
    } = this.state;

    event.persist();
    const { name, value } = event.target;
    const formElements = { ..._formElements };
    if (mediaChangeConfirm) {
      const errors = { ..._errors };

      const errorMessage = this.validateProperty(event.target);
      if (errorMessage) errors[name] = errorMessage;
      else delete errors[name];
      formElements[name] = value;
      this.setState({ formElements, errors });
    } else {
      this.toggleShowPopup(editPopup);
    }
  };

  handleMediaChange = () => {
    const { editPopup } = this.state;
    this.setState({
      mediaChangeConfirm: true,
      mediaFirstChange: true,
    });

    this.toggleShowPopup(editPopup);
  };

  handleEditorChange = (content, editor) => {
    const { errors: _errors, formElements: _formElements } = this.state;
    // Filter out blank pagagraphs inserted by tinymce replacing new line characters. Need those removed so Joi could do word count checks properly.
    const filteredContent = content.replaceAll('<p>&nbsp;</p>', '');

    const wordCount = editor.plugins.wordcount.getCount();

    const errors = { ..._errors };
    const errorMessage = this.validateEditorProperty(filteredContent, editor.id);
    const errorWordCountMessage = this.validateEditorProperty(wordCount, 'wordCount');

    if (errorMessage) errors[editor.id] = errorMessage;
    else delete errors[editor.id];

    if (errorWordCountMessage) errors.wordCount = errorWordCountMessage;
    else delete errors.wordCount;

    const formElements = { ..._formElements, wordCount };

    formElements[editor.id] = content;
    this.setState({ formElements, errors });
  };

  pasteResponse = (draft, summaryName, allowReplace = false) => {
    const editor = this.summaryEditors[summaryName];
    if (!editor || !draft) return false;

    const existingText = editor.getContent({ format: 'text' }).trim();
    if (existingText && !allowReplace) return false;

    const formattedDraft = draft
      .split(/\n{2,}/)
      .map(paragraph => `<p>${escapeSummaryText(paragraph).replaceAll('\n', '<br />')}</p>`)
      .join('');
    editor.setContent(formattedDraft);
    this.handleEditorChange(editor.getContent(), editor);
    return true;
  };

  handleCheckboxChange = event => {
    const { errors: _errors, formElements: _formElements } = this.state;
    event.persist();
    const { name, checked } = event.target;
    const errors = { ..._errors };
    const errorMessage = this.validateProperty(event.target);
    if (errorMessage) errors[name] = errorMessage;
    else delete errors[name];

    const formElements = { ..._formElements };
    formElements[name] = checked;
    this.setState({ formElements, errors });
  };

  handleChangeInSummary = async (isMove = false) => {
    // Extract state variables for ease of access
    const {
      formElements,
      uploadDatesElements,
      originSummaries,
      dueDate,
      dueDateLastWeek,
      dueDateBeforeLast,
      dueDateThreeWeeksAgo,
      submittedCountInFourWeeks,
    } = this.state;
    let newformElements = { ...formElements };
    const newOriginSummaries = { ...originSummaries };
    const newUploadDatesElements = { ...uploadDatesElements };
    const dueDates = [dueDate, dueDateLastWeek, dueDateBeforeLast, dueDateThreeWeeksAgo];
    // Move or not, if did move, update the newformElements
    if (isMove) {
      newformElements = this.handleMove();
    }
    // Define summaries, updateDates for easier reference
    const summaries = ['summary', 'summaryLastWeek', 'summaryBeforeLast', 'summaryThreeWeeksAgo'];
    const uploadDates = [
      'uploadDate',
      'uploadDateLastWeek',
      'uploadDateBeforeLast',
      'uploadDateThreeWeeksAgo',
    ];
    // Calculate currentSubmittedCount using reduce
    const currentSubmittedCount = summaries.reduce((count, summary) => {
      return newformElements[summary] !== '' ? count + 1 : count;
    }, 0);
    const diffInSubmittedCount = currentSubmittedCount - submittedCountInFourWeeks;
    if (diffInSubmittedCount !== 0) {
      this.setState({
        summariesCountShowing: newformElements.weeklySummariesCount + diffInSubmittedCount,
      });
    }
    // Stamp the actual save time, not when the dashboard was opened, so late saves read as late
    const submittedDate = moment().toISOString();
    for (let i = 0; i < summaries.length; i++) {
      if (newformElements[summaries[i]] !== newOriginSummaries[summaries[i]]) {
        newOriginSummaries[summaries[i]] = newformElements[summaries[i]];
        newUploadDatesElements[uploadDates[i]] =
          newformElements[summaries[i]] === '' ? dueDates[i] : submittedDate;
      }
    }
    this.setState({
      formElements: newformElements,
      uploadDatesElements: newUploadDatesElements,
      originSummaries: newOriginSummaries,
    });

    // eslint-disable-next-line no-shadow
    const { updateWeeklySummaries, displayUserId, currentUser } = this.props;

    // Construct the modified weekly summaries
    const modifiedWeeklySummaries = {
      mediaUrl: newformElements.mediaUrl.trim(),
      weeklySummaries: summaries.map((summary, i) => ({
        summary: newformElements[summary],
        dueDate: dueDates[i],
        uploadDate: newUploadDatesElements[uploadDates[i]],
      })),
      weeklySummariesCount: newformElements.weeklySummariesCount + diffInSubmittedCount,
    };

    // Update weekly summaries
    return updateWeeklySummaries(displayUserId || currentUser.userid, modifiedWeeklySummaries);
  };

  // Updates user profile and weekly summaries
  updateUserData = async userId => {
    const { getWeeklySummaries } = this.props;
    if (typeof getWeeklySummaries === 'function') await getWeeklySummaries(userId);
  };

  // Handler for success scenario after save
  handleSaveSuccess = async (toastIdOnSave, shouldReload = true) => {
    const { displayUserId, currentUser } = this.props;
    toast.success('✔ The data was saved successfully!', {
      toastId: toastIdOnSave,
      pauseOnFocusLoss: false,
      autoClose: 3000,
    });
    this.updateUserData(displayUserId || currentUser.userid);
    if (shouldReload) {
      globalThis.location.reload();
    }
  };

  // Handler for error scenario after save
  handleSaveError = toastIdOnSave => {
    toast.error('✘ The data could not be saved!', {
      toastId: toastIdOnSave,
      pauseOnFocusLoss: false,
      autoClose: 3000,
    });
  };

  // Main save handler, used by both handleMoveSave and handleSave
  mainSaveHandler = async (closeAfterSave, isMove = false) => {
    const toastIdOnSave = 'toast-on-save';
    const errors = this.validate();
    this.setState({ errors });
    if (Object.keys(errors).length > 0) {
      this.setState({ moveConfirm: false });
      return false;
    }

    const result = await this.handleChangeInSummary(isMove);

    if (result === 200 || result?.status === 200) {
      await this.handleSaveSuccess(toastIdOnSave, closeAfterSave); // ← pass closeAfterSave
      if (closeAfterSave) {
        this.handleClose();
      }
      return true;
    } else {
      this.handleSaveError(toastIdOnSave);
      return false;
    }
  };

  handleMoveSave = event => {
    const { isNotAllowedToEdit, displayUserEmail } = this.props;
    if (isNotAllowedToEdit) {
      if (displayUserEmail === DEV_ADMIN_ACCOUNT_EMAIL_DEV_ENV_ONLY) {
        // eslint-disable-next-line no-alert, prettier/prettier
        alert(DEV_ADMIN_ACCOUNT_CUSTOM_WARNING_MESSAGE_DEV_ENV_ONLY);
      } else {
        // eslint-disable-next-line no-alert, prettier/prettier
        alert(PROTECTED_ACCOUNT_MODIFICATION_WARNING_MESSAGE);
      }
      return;
    }
    if (event) {
      event.preventDefault();
    }
    const { moveSelect } = this.state;
    const targetTab = moveSelect; // remember where to go
    this.setState({ moveConfirm: true, isSavingMove: true }, async () => {
      const ok = await this.mainSaveHandler(false, /* isMove */ true);
      if (ok) {
        this.toggleTab(targetTab);
        this.toggleMovePopup(); // close modal only on success
      }
      this.setState({ moveConfirm: false, isSavingMove: false, moveSelect: '-1' });
    });
  };

  isGracePeriodWindow = () => {
    const nowLA = moment().tz('America/Los_Angeles');
    return nowLA.day() === 1 && nowLA.hour() < 17;
  };

  handleGracePeriodConfirm = async submitForLastWeek => {
    this.setState({ gracePeriodModalOpen: false });

    if (!submitForLastWeek) {
      this.mainSaveHandler(true);
      return;
    }

    const { formElements } = this.state;
    const newFormElements = {
      ...formElements,
      summaryLastWeek: formElements.summary,
      summary: '',
    };

    // Update state synchronously first
    await new Promise(resolve =>
      this.setState({ formElements: newFormElements, activeTab: '2' }, resolve),
    );

    // Now save
    const result = await this.mainSaveHandler(false); // false = don't close/reload yet

    if (!result) return;

    const { currentUser, displayUserId } = this.props;
    const userId = displayUserId || currentUser.userid;

    try {
      const profileRes = await axios.get(ENDPOINTS.USER_PROFILE(userId));
      const infringements = profileRes.data.infringements || [];

      const summaryOnlyInfringement = [...infringements]
        .reverse()
        .find(
          inf =>
            inf.description?.includes('not submitting a weekly summary') &&
            !inf.description?.includes('not meeting weekly volunteer time commitment'),
        );

      if (summaryOnlyInfringement) {
        await axios.post(ENDPOINTS.POST_WARNINGS_BY_USER_ID(userId), {
          description: 'Blu Sq Rmvd - For No Summary',
          color: 'blue',
          iconId: uuidv4(),
          date: moment().format('MM/DD/YYYY'),
          warningsArray: null,
          userId,
          monitorData: {
            firstName: currentUser.firstName,
            lastName: currentUser.lastName,
            email: currentUser.email,
            userId: currentUser.userid,
          },
        });

        await axios.delete(ENDPOINTS.MODIFY_BLUE_SQUARE(userId, summaryOnlyInfringement._id));
      }
    } catch (err) {
      console.error('Failed to auto-remove blue square:', err);
    }

    // Reload after everything is done
    globalThis.location.reload();
  };

  handleSave = async event => {
    const { isNotAllowedToEdit, displayUserEmail } = this.props;
    if (isNotAllowedToEdit) {
      if (displayUserEmail === DEV_ADMIN_ACCOUNT_EMAIL_DEV_ENV_ONLY) {
        alert(DEV_ADMIN_ACCOUNT_CUSTOM_WARNING_MESSAGE_DEV_ENV_ONLY);
      } else {
        alert(PROTECTED_ACCOUNT_MODIFICATION_WARNING_MESSAGE);
      }
      return;
    }
    if (event) {
      event.preventDefault();
    }
    // Grace period: Monday midnight–5pm PT, This Week tab only
    if (this.state.activeTab === '1' && this.isGracePeriodWindow()) {
      this.setState({ gracePeriodModalOpen: true });
      return;
    }
    this.mainSaveHandler(true);
  };
  handleClose = () => {
    if (typeof this.props.setPopup === 'function') {
      this.props.setPopup(false);
    }
  };

  render() {
    const {
      formElements,
      dueDate,
      activeTab,
      errors,
      loading,
      fetchError,
      dueDateLastWeek,
      dueDateBeforeLast,
      dueDateThreeWeeksAgo,
      summariesCountShowing,
      mediaFirstChange,
      editPopup,
      movePopup,
    } = this.state;
    const { isDashboard, isPopup, isModal, isNotAllowedToEdit, darkMode } = this.props;

    // Create an object containing labels for each summary tab:
    // - 'This Week' for the current week's tab
    // - 'Last Week' or the specific date for the last week's tab, depending on whether it belongs to the same week as the due date
    // - 'Week Before Last' or the specific date for the week before the last week's tab, depending on whether it belongs to the same week as the due date
    // - 'Three Weeks Ago' or the specific date for the tab three weeks ago, depending on whether it belongs to the same week as the due date
    const summariesLabels = {
      summary: 'This Week',
      summaryLastWeek: this.doesDateBelongToWeek(dueDateLastWeek, 1)
        ? 'Last Week'
        : moment(dueDateLastWeek).format('YYYY-MMM-DD'),
      summaryBeforeLast: this.doesDateBelongToWeek(dueDateBeforeLast, 2)
        ? 'Week Before Last'
        : moment(dueDateBeforeLast).format('YYYY-MMM-DD'),
      summaryThreeWeeksAgo: this.doesDateBelongToWeek(dueDateThreeWeeksAgo, 3)
        ? 'Three Weeks Ago'
        : moment(dueDateThreeWeeksAgo).format('YYYY-MMM-DD'),
    };

    const fontColor = darkMode ? 'text-light' : '';
    const headerBg = darkMode ? 'bg-space-cadet' : '';
    const bodyBg = darkMode ? 'bg-yinmn-blue' : '';
    const boxStyling = darkMode ? boxStyleDark : boxStyle;

    const TINY_MCE_INIT_OPTIONS = {
      license_key: 'gpl',
      menubar: false,
      placeholder: `Did you: Write it in 3rd person with a minimum of 50-words? Remember to run it through ChatGPT or other AI editor using the “Current AI Editing Prompt” from above? Remember to read and do a final edit before hitting Save?`,
      plugins: 'advlist autolink autoresize lists link charmap table help wordcount',
      toolbar:
        'bold italic underline link removeformat | bullist numlist outdent indent | styleselect fontsizeselect | table| strikethrough forecolor backcolor | subscript superscript charmap | help',
      branding: false,
      min_height: 250,
      max_height: 500,
      autoresize_bottom_margin: 1,
      content_style:
        'body { font-size: 14px; } .mce-content-body[data-mce-placeholder]:focus::before {content: "";}',
      images_upload_handler: customImageUploadHandler,
      skin: darkMode ? 'oxide-dark' : 'oxide',
      content_css: darkMode ? 'dark' : 'default',
    };

    if (fetchError) {
      return (
        <Container>
          <Row className="align-self-center" data-testid="error">
            <Col>
              <Alert color="danger">
                Fetch error!
                {fetchError.message}
              </Alert>
            </Col>
          </Row>
        </Container>
      );
    }

    if (loading) {
      return (
        <Container fluid>
          <Row className="text-center" data-testid="loading">
            <SkeletonLoading template="WeeklySummary" />
          </Row>
        </Container>
      );
    }

    if (isDashboard) {
      return <DueDateTime isShow={isPopup} dueDate={moment(dueDate)} darkMode={darkMode} />;
    }

    const { userRole, displayUserId } = this.props;

    return (
      <Container
        fluid={!!isModal}
        style={{ minWidth: '100%' }}
        className={`py-3 mb-5 ${
          darkMode ? 'bg-space-cadet text-azure box-shadow-dark' : 'bg--white-smoke'
        }`}
      >
        <h3>Weekly Summaries</h3>
        {/* Before clicking Save button, summariesCountShowing is 0 */}
        <Row className="w-100 ml-1">
          <Col className="pl-0">
            Total submitted: {summariesCountShowing || formElements.weeklySummariesCount}
          </Col>
          <Col className="text-right">
            <Button
              className="btn--dark-sea-green responsive-font-size"
              onClick={this.handleClose}
              style={boxStyling}
            >
              Close this window
            </Button>
          </Col>
        </Row>
        <Form className="mt-4">
          <Nav tabs className="border-0 responsive-font-size">
            {Object.values(summariesLabels).map((weekName, i) => {
              const tId = String(i + 1);
              return (
                <NavItem key={tId}>
                  <NavLink
                    className={classnames({ active: activeTab === tId })}
                    data-testid={`tab-${tId}`}
                    onClick={() => {
                      this.toggleTab(tId);
                    }}
                  >
                    {weekName}
                  </NavLink>
                </NavItem>
              );
            })}
          </Nav>
          <TabContent
            activeTab={activeTab}
            className={`p-2 ${styles.weeklysummarypane} ${
              darkMode ? ' bg-yinmn-blue border-light' : ''
            }`}
          >
            {Object.keys(summariesLabels).map((summaryName, i) => {
              const tId = String(i + 1);
              return (
                <TabPane tabId={tId} key={tId}>
                  <Row className="w-100 ml-1">
                    <Col>
                      <FormGroup>
                        <div className={styles['summary-instructions-row']}>
                          <Label
                            for={summaryName}
                            className={`${styles['summary-instructions-copy']} ${fontColor} responsive-font-size`}
                          >
                            Enter your weekly summary below. (required)
                            <WeeklySummaryContentTooltip tabId={tId} />
                          </Label>
                          <div className={styles['summary-actions']}>
                            <CurrentPromptModal
                              userRole={userRole}
                              userId={displayUserId}
                              darkMode={darkMode}
                            />
                            {!isNotAllowedToEdit && (
                              <WriteForMeModal
                                userId={displayUserId || this.props.currentUser?.userid}
                                firstName={
                                  displayUserId ? undefined : this.props.currentUser?.firstName
                                }
                                hasExistingContent={hasSummaryContent(
                                  formElements[summaryName] || '',
                                )}
                                pasteResponse={(draft, allowReplace) =>
                                  this.pasteResponse(draft, summaryName, allowReplace)
                                }
                              />
                            )}
                            {isNotAllowedToEdit && isNotAllowedToEdit === true ? null : (
                              <UncontrolledDropdown className={styles['summary-dropdown']}>
                                <DropdownToggle
                                  className="btn--dark-sea-green w-100 responsive-font-size"
                                  caret
                                  style={boxStyling}
                                >
                                  Move This Summary
                                </DropdownToggle>
                                <DropdownMenu className={darkMode ? 'bg-oxford-blue' : ''}>
                                  <DropdownItem
                                    disabled={activeTab === '1'}
                                    onClick={() => this.handleMoveSelect('1')}
                                    style={{ backgroundColor: darkMode ? '#1C2541' : '' }}
                                    className={fontColor}
                                  >
                                    This Week
                                  </DropdownItem>
                                  <DropdownItem
                                    disabled={activeTab === '2'}
                                    onClick={() => this.handleMoveSelect('2')}
                                    style={{ backgroundColor: darkMode ? '#1C2541' : '' }}
                                    className={fontColor}
                                  >
                                    Last Week
                                  </DropdownItem>
                                  <DropdownItem
                                    disabled={activeTab === '3'}
                                    onClick={() => this.handleMoveSelect('3')}
                                    className={fontColor}
                                    style={{ backgroundColor: darkMode ? '#1C2541' : '' }}
                                  >
                                    Week Before Last
                                  </DropdownItem>
                                  <DropdownItem
                                    disabled={activeTab === '4'}
                                    onClick={() => this.handleMoveSelect('4')}
                                    className={fontColor}
                                    style={{ backgroundColor: darkMode ? '#1C2541' : '' }}
                                  >
                                    Three Weeks Ago
                                  </DropdownItem>
                                </DropdownMenu>
                              </UncontrolledDropdown>
                            )}
                          </div>
                        </div>
                        <Editor
                          tinymceScriptSrc="/tinymce/tinymce.min.js"
                          init={TINY_MCE_INIT_OPTIONS}
                          id={summaryName}
                          name={summaryName}
                          value={formElements[summaryName]}
                          onEditorChange={this.handleEditorChange}
                          onInit={(event, editor) => {
                            this.summaryEditors[summaryName] = editor;
                          }}
                        />
                      </FormGroup>
                      {(errors.summary ||
                        errors.summaryLastWeek ||
                        errors.summaryBeforeLast ||
                        errors.summaryThreeWeeksAgo ||
                        errors.wordCount) && (
                        <Alert color="danger">
                          The summary must contain a minimum of 50 words.
                        </Alert>
                      )}
                    </Col>
                  </Row>
                </TabPane>
              );
            })}
            <Row className="w-100 ml-1">
              <Col>
                {formElements.mediaUrl && !mediaFirstChange ? (
                  <FormGroup className={styles['media-url']}>
                    <FontAwesomeIcon icon={faExternalLinkAlt} className=" text--silver" />
                    <Label for="mediaUrl" className="mt-1 ml-2 responsive-font-size">
                      <a href={formElements.mediaUrl} target="_blank" rel="noopener noreferrer">
                        Your DropBox Media Files Link (Share your files here)
                      </a>
                      <MediaURLTooltip />
                    </Label>
                  </FormGroup>
                ) : (
                  <Col>
                    <Row>
                      <Label for="mediaUrl" className={`mt-1 ${fontColor} responsive-font-size`}>
                        Dropbox link to your weekly media files. (required)
                        <MediaURLTooltip />
                      </Label>
                    </Row>
                    <Row>
                      <FormGroup>
                        <Input
                          className={`responsive-font-size ${
                            darkMode ? 'bg-darkmode-liblack border-0 text-light' : ''
                          }`}
                          type="url"
                          name="mediaUrl"
                          id="mediaUrl"
                          data-testid="media-input"
                          placeholder="Enter a link"
                          value={formElements.mediaUrl}
                          onChange={this.handleInputChange}
                        />
                      </FormGroup>
                      {formElements.mediaUrl && !errors.mediaUrl && (
                        <Col md={4}>
                          <FormGroup className={styles['media-url']}>
                            <FontAwesomeIcon
                              icon={faExternalLinkAlt}
                              className="mx-1 text--silver responsive-font-size"
                            />
                            <a
                              href={formElements.mediaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Open link
                            </a>
                          </FormGroup>
                        </Col>
                      )}
                    </Row>
                    <Row form>
                      <Col md={8}>
                        <Modal isOpen={editPopup} className={fontColor}>
                          <ModalHeader className={headerBg}> Warning!</ModalHeader>
                          <ModalBody className={bodyBg}>
                            Whoa Tiger! Are you sure you want to do that? This link needs to be
                            added by an Admin when you were set up as a member of the team. Only
                            Update this if you are SURE your new link is correct.
                          </ModalBody>
                          <ModalFooter className={bodyBg}>
                            <Button onClick={this.handleMediaChange} style={boxStyling}>
                              Confirm
                            </Button>
                            <Button
                              onClick={() => this.toggleShowPopup(editPopup)}
                              style={boxStyling}
                            >
                              Close
                            </Button>
                          </ModalFooter>
                        </Modal>
                        {errors.mediaUrl && <Alert color="danger">{errors.mediaUrl}</Alert>}
                      </Col>
                    </Row>
                  </Col>
                )}

                <Row form>
                  <Modal isOpen={movePopup} toggle={this.toggleMovePopup} className={fontColor}>
                    <ModalHeader className={headerBg}> Warning!</ModalHeader>
                    <ModalBody className={bodyBg}>
                      Are you SURE you want to move the summary?
                    </ModalBody>
                    <ModalFooter className={bodyBg}>
                      <Button
                        onClick={this.handleMoveSave}
                        style={boxStyling}
                        disabled={this.state.isSavingMove || this.state.moveSelect === '-1'}
                      >
                        {this.state.isSavingMove ? 'Saving…' : 'Confirm and Save'}
                      </Button>
                      <Button
                        onClick={this.toggleMovePopup}
                        style={boxStyling}
                        disabled={this.state.isSavingMove}
                      >
                        Close
                      </Button>
                    </ModalFooter>
                  </Modal>
                </Row>
                <Row>
                  <Col>
                    <FormGroup
                      style={{ display: 'flex', alignItems: 'flex-start', marginBottom: '12px' }}
                    >
                      <CustomInput
                        id="mediaConfirm"
                        data-testid="mediaConfirm"
                        name="mediaConfirm"
                        type="checkbox"
                        htmlFor="mediaConfirm"
                        checked={formElements.mediaConfirm}
                        valid={formElements.mediaConfirm}
                        onChange={this.handleCheckboxChange}
                      />
                      <label
                        htmlFor="mediaConfirm"
                        style={{ marginLeft: '10px', lineHeight: '1.5', cursor: 'pointer' }}
                        className={darkMode ? 'text-light' : 'text-dark'}
                      >
                        I have provided a minimum of 4 screenshots (6-10 preferred) of this
                        week&apos;s work. (required)
                      </label>
                    </FormGroup>
                    {errors.mediaConfirm && (
                      <Alert color="danger">
                        Please confirm that you have provided the required media files.
                      </Alert>
                    )}
                  </Col>
                </Row>
                <Row>
                  <Col>
                    <FormGroup
                      style={{ display: 'flex', alignItems: 'flex-start', marginBottom: '12px' }}
                    >
                      <CustomInput
                        id="editorConfirm"
                        data-testid="editorConfirm"
                        name="editorConfirm"
                        type="checkbox"
                        htmlFor="editorConfirm"
                        checked={formElements.editorConfirm}
                        valid={formElements.editorConfirm}
                        onChange={this.handleCheckboxChange}
                      />
                      <label
                        htmlFor="editorConfirm"
                        style={{ marginLeft: '10px', lineHeight: '1.5', cursor: 'pointer' }}
                        className={darkMode ? 'text-light' : 'text-dark'}
                      >
                        I used ChatGPT (or other AI editor) with the most current prompt.
                      </label>
                    </FormGroup>
                    {errors.editorConfirm && (
                      <Alert color="danger">
                        Please confirm that you used an AI editor to write your summary.
                      </Alert>
                    )}
                  </Col>
                </Row>
                <Row>
                  <Col>
                    <FormGroup
                      style={{ display: 'flex', alignItems: 'flex-start', marginBottom: '12px' }}
                    >
                      <CustomInput
                        id="proofreadConfirm"
                        name="proofreadConfirm"
                        data-testid="proofreadConfirm"
                        type="checkbox"
                        htmlFor="proofreadConfirm"
                        checked={formElements.proofreadConfirm}
                        valid={formElements.proofreadConfirm}
                        onChange={this.handleCheckboxChange}
                      />
                      <label
                        htmlFor="proofreadConfirm"
                        style={{ marginLeft: '10px', lineHeight: '1.5', cursor: 'pointer' }}
                        className={darkMode ? 'text-light' : 'text-dark'}
                      >
                        I proofread my weekly summary.
                      </label>
                    </FormGroup>
                    {errors.proofreadConfirm && (
                      <Alert color="danger">
                        Please confirm that you have proofread your summary.
                      </Alert>
                    )}
                  </Col>
                </Row>
                <Row className="mt-4">
                  <Col>
                    <FormGroup className="mt-2">
                      <Button
                        className="px-5 btn--dark-sea-green"
                        disabled={Object.keys(this.validate()).length > 0}
                        onClick={this.handleSave}
                        style={boxStyling}
                      >
                        Save
                      </Button>
                    </FormGroup>
                  </Col>
                </Row>
              </Col>
            </Row>
          </TabContent>
        </Form>
        {/* Grace Period Modal */}
        <Modal isOpen={this.state.gracePeriodModalOpen}>
          <ModalHeader className={headerBg}>Did you mean Last Week?</ModalHeader>
          <ModalBody className={bodyBg}>
            <p>
              It looks like you&apos;re submitting a summary for <strong>This Week</strong>, but
              it&apos;s Monday — did you mean to submit this for <strong>Last Week</strong>?
            </p>
            <p>
              If you submit for Last Week and you received a blue square only for missing your
              summary, it will be automatically removed.
            </p>
          </ModalBody>
          <ModalFooter className={bodyBg}>
            <Button
              className="btn--dark-sea-green"
              onClick={() => this.handleGracePeriodConfirm(true)}
              style={boxStyling}
            >
              Yes, submit for Last Week
            </Button>
            <Button onClick={() => this.handleGracePeriodConfirm(false)} style={boxStyling}>
              No, submit for This Week
            </Button>
          </ModalFooter>
        </Modal>
      </Container>
    );
  }
}

WeeklySummary.propTypes = {
  currentUser: PropTypes.shape({
    userid: PropTypes.string.isRequired,
    firstName: PropTypes.string,
    lastName: PropTypes.string,
    email: PropTypes.string,
  }).isRequired,
  displayUserId: PropTypes.string,
  // eslint-disable-next-line react/forbid-prop-types, react/require-default-props
  fetchError: PropTypes.any,
  getWeeklySummaries: PropTypes.func.isRequired,
  loading: PropTypes.bool.isRequired,
  // eslint-disable-next-line react/forbid-prop-types
  summaries: PropTypes.object.isRequired,
  updateWeeklySummaries: PropTypes.func.isRequired,
  initialActiveTab: PropTypes.string,
};

const mapStateToProps = ({ auth, weeklySummaries }) => ({
  currentUser: auth.user,
  summaries: weeklySummaries?.summaries,
  loading: weeklySummaries.loading,
  fetchError: weeklySummaries.fetchError,
});

const mapDispatchToProps = dispatch => {
  return {
    updateWeeklySummaries: (userId, weeklySummary) =>
      updateWeeklySummaries(userId, weeklySummary)(dispatch),
    getWeeklySummaries: userId => getUserWeeklySummaries(userId)(dispatch),
    getUserProfile: userId => getUserProfile(userId)(dispatch),
  };
};

export default connect(mapStateToProps, mapDispatchToProps)(WeeklySummary);
