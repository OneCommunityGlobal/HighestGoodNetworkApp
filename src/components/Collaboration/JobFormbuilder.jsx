/* eslint-disable no-alert */
/* eslint-disable no-console */
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import { Button, Modal, ModalBody, ModalFooter, ModalHeader } from 'reactstrap';
import { useDispatch, useSelector } from 'react-redux';
import { Prompt } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import styles from './JobFormBuilder.module.css';
import { ENDPOINTS } from '~/utils/URL';
import hasPermission from '~/utils/permissions';
import OneCommunityImage from './One-Community-Horizontal-Homepage-Header-980x140px-2.png';
import QuestionSetManager from './QuestionSetManager';
import QuestionFieldActions from './QuestionFieldActions';
import QuestionEditModal from './QuestionEditModal';
import FormPreviewModal from './FormPreviewModal';
import useJobFormSelection from './useJobFormSelection';
import questionnaireLabel from './jobFormSelectionLabels';
import {
  normalizeQuestionType,
  resolveInputType,
  STANDARD_APPLICANT_FIELDS,
  buildJobFormRequestor,
  isFieldRequired,
  normalizeQuestionForApi,
  normalizeLoadedQuestions,
  isDuplicateQuestion,
  numberedQuestionLabel,
  stripLeadingQuestionNumber,
} from './jobFormQuestionUtils';
import { hasUnsavedJobFormChanges } from './jobFormDirtyState';

import { permissions } from '../../utils/constants';

const initialNewField = {
  questionText: '',
  questionType: 'textbox',
  options: [],
  visible: true,
  isRequired: false,
  required: false,
};

function JobFormBuilder() {
  const dispatch = useDispatch();
  const { auth } = useSelector(state => state);
  const frontPermissions = auth?.user?.permissions?.frontPermissions;
  const rolePermissions = useSelector(state => state.role?.roles);
  const darkMode = useSelector(state => state.theme.darkMode);

  const canManageJobForms = useMemo(() => dispatch(hasPermission(permissions.manageJobForms)), [
    dispatch,
    frontPermissions,
    rolePermissions,
  ]);

  const getRequestor = () => buildJobFormRequestor(auth?.user);
  const [formFields, setFormFields] = useState([]);
  const [initialFormFields, setInitialFormFields] = useState([]);
  const [templateName, setTemplateName] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [currentFormId, setCurrentFormId] = useState(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [newField, setNewField] = useState(initialNewField);

  const [jobTitle, setJobTitle] = useState('Please Choose an option');
  const [initialJobTitle, setInitialJobTitle] = useState('Please Choose an option');
  const [searchTitle, setSearchTitle] = useState('');
  const [searchError, setSearchError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const mutationInFlight = useRef(false);
  const editorVersion = useRef(0);

  const [newOption, setNewOption] = useState('');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState(null);
  const [editingIndex, setEditingIndex] = useState(null);
  const [pendingDeleteIndex, setPendingDeleteIndex] = useState(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const markAsSaved = useCallback((fields, savedJobTitle) => {
    setInitialFormFields(structuredClone(fields));
    if (savedJobTitle !== undefined) setInitialJobTitle(savedJobTitle);
    setHasUnsavedChanges(false);
  }, []);

  const resetRole = useCallback(
    title => {
      editorVersion.current += 1;
      setCurrentFormId(null);
      setFormFields([]);
      setJobTitle(title);
      markAsSaved([], title);
      setNewField(initialNewField);
      setNewOption('');
      setTemplateName('');
      setSelectedTemplate('');
      setEditModalOpen(false);
      setEditingQuestion(null);
      setEditingIndex(null);
      setShowPreviewModal(false);
    },
    [markAsSaved],
  );

  const loadRole = useCallback(
    form => {
      const questions = normalizeLoadedQuestions(form.questions);
      setFormFields(questions);
      setJobTitle(form.title);
      markAsSaved(questions, form.title);
      setCurrentFormId(form._id || form.id);
    },
    [markAsSaved],
  );

  const selection = useJobFormSelection({
    enabled: canManageJobForms,
    onReset: resetRole,
    onLoad: loadRole,
  });
  const version = editorVersion.current;
  const canEdit = canManageJobForms && selection.status === 'ready' && Boolean(currentFormId);
  const canEditCurrentRole = () =>
    canEdit && version === editorVersion.current && !mutationInFlight.current;

  const selectRole = (title, targetId) => {
    if (mutationInFlight.current) return;
    if (hasUnsavedChanges && !window.confirm('Discard unsaved changes and switch job roles?'))
      return;
    setSearchError('');
    setSearchTitle('');
    selection.selectRole(title, targetId);
  };

  const searchRole = event => {
    event.preventDefault();
    const query = searchTitle.trim().toLowerCase();
    if (!query) {
      if (selection.selectedTitle) selectRole(selection.selectedTitle);
      return;
    }
    const exact = selection.options.find(title => title.toLowerCase() === query);
    const matches = exact
      ? [exact]
      : selection.options.filter(title => title.toLowerCase().includes(query));
    if (matches.length === 1) selectRole(matches[0]);
    else
      setSearchError(
        matches.length
          ? 'Several roles match. Choose the intended role from the dropdown.'
          : 'No matching job role was found.',
      );
  };

  const startMutation = () => {
    if (!canEditCurrentRole()) return false;
    mutationInFlight.current = true;
    setIsSaving(true);
    return true;
  };

  const finishMutation = () => {
    mutationInFlight.current = false;
    setIsSaving(false);
  };

  // Prevent refresh while unsaved changes exist
  useEffect(() => {
    const handler = event => {
      if (hasUnsavedChanges) {
        event.preventDefault();
        event.returnValue = '';
      }
    };

    globalThis.addEventListener('beforeunload', handler);
    return () => globalThis.removeEventListener('beforeunload', handler);
  }, [hasUnsavedChanges]);

  // Reset builder after template is saved
  const resetBuilderState = () => {
    setFormFields([]);
    setNewField({
      questionText: '',
      questionType: 'textbox',
      options: [],
      visible: true,
      isRequired: false,
      required: false,
    });
    setNewOption('');
  };

  // Detect unsaved changes
  useEffect(() => {
    const changed = hasUnsavedJobFormChanges({
      formFields,
      initialFormFields,
      newField,
      initialNewField,
      templateName,
      jobTitle,
      initialJobTitle,
    });

    setHasUnsavedChanges(changed);
  }, [formFields, initialFormFields, newField, templateName, jobTitle, initialJobTitle]);

  // A per-question save must not mark unrelated local template/visibility changes as persisted.
  const markQuestionChangeSaved = fields => {
    if (JSON.stringify(formFields) === JSON.stringify(initialFormFields)) markAsSaved(fields);
  };

  // CRUD Functions with Dynamic Form ID
  const moveField = async (index, direction) => {
    const newIndex = direction === 'up' ? index - 1 : index + 1;

    if (
      (direction === 'up' && index > 0) ||
      (direction === 'down' && index < formFields.length - 1)
    ) {
      if (!startMutation()) return;
      // Update local state immediately
      const newFields = [...formFields];
      [newFields[index], newFields[newIndex]] = [newFields[newIndex], newFields[index]];
      setFormFields(newFields);

      // Sync with backend if form exists
      if (currentFormId) {
        try {
          await axios.put(ENDPOINTS.REORDER_QUESTIONS(currentFormId), {
            fromIndex: index,
            toIndex: newIndex,
            requestor: getRequestor(),
          });
          markQuestionChangeSaved(newFields);
        } catch (error) {
          console.error('Error reordering questions on server:', error);
        } finally {
          finishMutation();
        }
      }
    }
  };

  const deleteField = async index => {
    setPendingDeleteIndex(null);
    if (!startMutation()) return;
    // Update local state immediately
    const newFields = [...formFields];
    newFields.splice(index, 1);
    setFormFields(newFields);

    // Sync with backend if form exists
    if (currentFormId) {
      try {
        await axios.delete(ENDPOINTS.DELETE_QUESTION(currentFormId, index), {
          data: { requestor: getRequestor() },
        });
        markQuestionChangeSaved(newFields);
        console.log('Question deleted successfully');
      } catch (error) {
        console.error('Error deleting question on server:', error);
      } finally {
        finishMutation();
      }
    }
  };

  const editField = (field, index) => {
    if (!canEditCurrentRole()) return;
    // Transform the field structure to match what QuestionEditModal expects
    const questionForEdit = {
      label: stripLeadingQuestionNumber(field.questionText),
      type: field.questionType,
      options: field.options,
      required: isFieldRequired(field),
      placeholder: field.placeholder || '',
    };

    setEditingQuestion(questionForEdit);
    setEditingIndex(index);
    setEditModalOpen(true);
  };

  const handleSaveEditedQuestion = async editedQuestion => {
    if (editingIndex === null || !startMutation()) return;
    const isRequired = Boolean(editedQuestion.required || editedQuestion.isRequired);
    const updatedField = normalizeQuestionForApi({
      ...formFields[editingIndex],
      questionText: editedQuestion.label,
      questionType: editedQuestion.type,
      options: editedQuestion.options || [],
      isRequired,
      required: isRequired,
      placeholder: editedQuestion.placeholder,
    });

    // Update local state immediately
    const updatedFields = [...formFields];
    updatedFields[editingIndex] = updatedField;
    setFormFields(updatedFields);

    // Sync with backend if form exists
    if (currentFormId) {
      try {
        await axios.patch(ENDPOINTS.UPDATE_QUESTION(currentFormId, editingIndex), {
          ...updatedField,
          requestor: getRequestor(),
        });
        markQuestionChangeSaved(updatedFields);
        console.log('Question updated successfully');
      } catch (error) {
        console.error('Error updating question on server:', error);
      } finally {
        finishMutation();
      }
    }

    // Close the modal
    setEditModalOpen(false);
    setEditingQuestion(null);
    setEditingIndex(null);
  };

  const handleCancelEdit = () => {
    setEditModalOpen(false);
    setEditingQuestion(null);
    setEditingIndex(null);
  };

  // Import questions from template
  const importQuestions = questions => {
    if (!canEditCurrentRole()) return;
    setFormFields(normalizeLoadedQuestions(questions));
  };

  const handleAddOption = () => {
    if (newOption.trim() === '') {
      alert('Option cannot be empty!');
      return;
    }
    setNewField(prev => ({
      ...prev,
      options: [...prev.options, newOption],
    }));
    setNewOption('');
  };

  const handleAddField = async () => {
    if (!canEditCurrentRole()) return;
    if (newField.questionText.trim() === '') {
      alert('Field label is required!');
      return;
    }

    if (
      ['checkbox', 'radio', 'dropdown'].includes(newField.questionType) &&
      newField.options.length === 0
    ) {
      alert('You must add at least one option for this field!');
      return;
    }

    const fieldToAdd = normalizeQuestionForApi(newField);

    if (isDuplicateQuestion(fieldToAdd, formFields)) {
      const confirmAdd = window.confirm('You already have a similar question. Add Anyway?');
      if (!confirmAdd) return;
    }
    if (!startMutation()) return;
    const updatedFields = [...formFields, fieldToAdd];
    setFormFields(updatedFields);

    // Sync with backend if form exists
    if (currentFormId) {
      try {
        await axios.post(ENDPOINTS.ADD_QUESTION(currentFormId), {
          question: fieldToAdd,
          position: formFields.length,
          requestor: getRequestor(),
        });
        markQuestionChangeSaved(updatedFields);
      } catch (error) {
        console.error('Error adding question to server:', error);
      } finally {
        finishMutation();
      }
    }

    setNewField({
      questionText: '',
      questionType: 'textbox',
      options: [],
      visible: true,
      isRequired: false,
      required: false,
    });
  };

  const changeVisiblity = (event, field) => {
    if (!canEditCurrentRole()) return;
    const updatedFields = formFields.map(item =>
      item.questionText === field.questionText && item.questionType === field.questionType
        ? { ...item, visible: event.target.checked }
        : item,
    );
    setFormFields(updatedFields);
  };

  const handleSubmit = async e => {
    e.preventDefault();

    if (!canEditCurrentRole()) {
      alert('No form loaded to save. Please refresh or select a job position.');
      return;
    }
    if (
      !window.confirm(
        `Replace the active questionnaire for ${jobTitle} with these ${formFields.length} questions?`,
      )
    )
      return;
    if (!startMutation()) return;

    try {
      await axios.put(ENDPOINTS.UPDATE_JOB_FORM, {
        formId: currentFormId,
        title: jobTitle,
        questions: formFields.map(normalizeQuestionForApi),
        requestor: getRequestor(),
      });

      markAsSaved(formFields, jobTitle);
      console.log('Form updated successfully');
      alert('Form saved successfully!');
    } catch (error) {
      console.error('Error updating form:', error);
      const message =
        error.response?.data?.message ||
        error.response?.data?.error?.message ||
        'Failed to save form. Please try again.';
      alert(message);
    } finally {
      finishMutation();
    }
  };

  let roleStatusText = 'Select a role to load its saved questionnaire.';
  if (canEdit) roleStatusText = `Editing questionnaire for: ${jobTitle}`;
  else if (selection.status === 'loading') {
    const target = selection.selectedTitle ? ` for: ${selection.selectedTitle}` : ' roles';
    roleStatusText = `Loading questionnaire${target}…`;
  } else if (selection.selectedTitle) {
    roleStatusText = selection.selectedFormId
      ? `Questionnaire unavailable for: ${selection.selectedTitle}`
      : `Choose a saved questionnaire for: ${selection.selectedTitle}`;
  }

  return (
    <div className={`${styles.pageWrapper} ${darkMode ? styles.darkMode : ''}`}>
      <Prompt
        when={hasUnsavedChanges}
        message="You have unsaved changes. Are you sure you want to leave this page?"
      />
      <div className={styles.formBuilderContainer}>
        <img
          src={OneCommunityImage}
          alt="One Community Logo"
          id="onecommunity-image"
          className={styles.oneCommunityGlobalImg}
        />
        <div className={styles.jobformNavbar}>
          <form onSubmit={searchRole} className={styles.roleSearch} aria-label="Find a job role">
            <input
              placeholder="Enter Job Title"
              aria-label="Search job roles"
              value={searchTitle}
              onChange={event => setSearchTitle(event.target.value)}
              className={styles.jobformInput}
              disabled={selection.catalogLoading || isSaving || !canManageJobForms}
            />
            <button
              type="submit"
              className={styles.goButton}
              disabled={selection.catalogLoading || isSaving || !canManageJobForms}
            >
              Go
            </button>
          </form>
          <div>
            <select
              value={selection.selectedTitle}
              onChange={event => selectRole(event.target.value)}
              aria-label="Job role"
              disabled={selection.catalogLoading || isSaving || !canManageJobForms}
              className={styles.jobformSelect}
            >
              <option value="" disabled>
                Please Choose an Option
              </option>
              {selection.options.map(e => (
                <option key={e} value={e}>
                  {e}
                </option>
              ))}
            </select>
          </div>
        </div>
        {canManageJobForms && (
          <>
            <output className={styles.roleContext}>{roleStatusText}</output>
            {(selection.error || searchError) && (
              <p className={styles.roleError} role="alert">
                {selection.error || searchError}
              </p>
            )}
            {selection.matchingForms.length > 1 && (
              <div className={styles.roleContext}>
                <label htmlFor="saved-questionnaire">
                  Several saved forms have this role name. Choose the questionnaire to edit.
                </label>
                <select
                  id="saved-questionnaire"
                  aria-label="Saved questionnaire"
                  className={styles.jobformSelect}
                  value={selection.selectedFormId}
                  disabled={isSaving || selection.status === 'loading'}
                  onChange={event => selectRole(selection.selectedTitle, event.target.value)}
                >
                  <option value="" disabled>
                    Choose a saved questionnaire
                  </option>
                  {selection.matchingForms.map(form => (
                    <option key={form._id || form.id} value={form._id || form.id}>
                      {questionnaireLabel(form, selection.matchingForms)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {selection.status === 'error' && selection.selectedFormId && (
              <button type="button" className={styles.retryButton} onClick={selection.retryForm}>
                Retry questionnaire
              </button>
            )}
            {selection.error && !selection.selectedTitle && (
              <button type="button" className={styles.retryButton} onClick={selection.retryCatalog}>
                Retry loading roles
              </button>
            )}
            {canEdit && (
              <p className={styles.overwriteWarning}>
                Question actions update this role immediately. Save Form replaces the active
                questionnaire for {jobTitle} and requires confirmation.
              </p>
            )}
          </>
        )}
        <h1 className={styles.jobformTitle}>Job Question Set Builder</h1>
        {canManageJobForms ? (
          <fieldset
            className={`${styles.customForm} ${styles.editorFields}`}
            disabled={!canEdit || isSaving}
            aria-label="Questionnaire editor"
          >
            <p className={styles.jobformDesc}>
              Select a job role to edit its saved questionnaire. You can customize that role&apos;s
              questions by adding, removing, or rearranging fields.
            </p>
            <QuestionSetManager
              key={version}
              formFields={formFields}
              setFormFields={setFormFields}
              onImportQuestions={fields => {
                importQuestions(fields);
              }}
              onTemplateSaved={() => {
                if (!canEditCurrentRole()) return;
                markAsSaved(formFields);
                resetBuilderState();
              }}
              darkMode={darkMode}
              templateName={templateName}
              setTemplateName={setTemplateName}
              selectedTemplate={selectedTemplate}
              setSelectedTemplate={setSelectedTemplate}
            />
            <div className={styles.standardApplicantSection}>
              <p className={styles.standardApplicantNote}>
                These profile fields always appear on the application form (including required
                email).
              </p>
              <div className={styles.standardApplicantGrid}>
                {STANDARD_APPLICANT_FIELDS.map(field => (
                  <div key={field.label} className={styles.standardApplicantField}>
                    <label className={`${styles.fieldLabel} ${styles.jbformLabel}`}>
                      {field.label}
                      {field.required && (
                        <span className={styles.requiredMark} aria-hidden="true">
                          {' '}
                          *
                        </span>
                      )}
                    </label>
                    <input
                      type={field.inputType}
                      readOnly
                      tabIndex={-1}
                      placeholder={
                        field.inputType === 'email'
                          ? 'Applicant enters email here'
                          : `Applicant enters ${field.label.toLowerCase()}`
                      }
                      className={`${styles.jobformInput} ${styles.standardApplicantInput}`}
                      aria-label={`${field.label} preview`}
                    />
                  </div>
                ))}
              </div>
            </div>
            <form>
              {formFields.map((field, index) => {
                const questionType = normalizeQuestionType(field);

                return (
                  <div className={styles.formDiv} key={`${index}-${field.questionText}`}>
                    <QuestionFieldActions
                      field={field}
                      index={index}
                      totalFields={formFields.length}
                      onMove={moveField}
                      onDelete={setPendingDeleteIndex}
                      onEdit={editField}
                      visible={field.visible}
                      onVisibilityChange={event => changeVisiblity(event, field)}
                      darkMode={darkMode}
                    />
                    <div className={styles.formField}>
                      <label className={`${styles.fieldLabel} ${styles.jbformLabel}`}>
                        {numberedQuestionLabel(field.questionText, index)}
                        {isFieldRequired(field) && (
                          <span className={styles.requiredMark} aria-hidden="true">
                            {' '}
                            *
                          </span>
                        )}
                      </label>
                      <div className={styles.fieldOptions}>
                        {questionType === 'textbox' && (
                          <input
                            type={resolveInputType(field)}
                            placeholder={
                              resolveInputType(field) === 'email'
                                ? 'Enter email address'
                                : 'Enter text here'
                            }
                            className={styles.jobformInput}
                          />
                        )}
                        {questionType === 'date' && (
                          <input
                            type="date"
                            placeholder="Enter date"
                            className={styles.jobformInput}
                          />
                        )}
                        {questionType === 'textarea' && (
                          <textarea
                            className={styles.jobformTextarea}
                            placeholder="Enter long-form response here"
                            rows={4}
                          />
                        )}
                        {questionType === 'file' && (
                          <input type="file" disabled className={styles.jobformInput} />
                        )}
                        {['checkbox', 'radio'].includes(questionType) &&
                          field.options.map(option => (
                            <div key={`${index}-${option}`} className={styles.optionItem}>
                              <input
                                type={questionType}
                                name={`field-${index}`}
                                className={styles.jobformInput}
                              />
                              <label className={styles.jbformLabel}>{option}</label>
                            </div>
                          ))}
                        {questionType === 'dropdown' && (
                          <select className={styles.jobformSelect}>
                            {field.options.map(option => (
                              <option key={`${index}-${option}`} value={option}>
                                {option}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </form>

            <div className={styles.newFieldSection}>
              <div>
                <label className={styles.jbformLabel}>
                  Field Label:
                  <input
                    type="text"
                    value={newField.questionText}
                    onChange={e => {
                      e.persist();
                      setNewField(prev => ({ ...prev, questionText: e.target.value }));
                    }}
                    placeholder="Enter Field Label"
                    className={styles.jobformInput}
                  />
                </label>
              </div>
              <div>
                <label className={styles.jbformLabel}>
                  Input Type:
                  <select
                    value={newField.questionType}
                    className={styles.jobformSelect}
                    onChange={e => {
                      e.persist();
                      setNewField(prev => ({
                        ...prev,
                        questionType: e.target.value,
                        options: [],
                      }));
                    }}
                  >
                    <option value="textbox">Text Box</option>
                    <option value="email">Email</option>
                    <option value="textarea">Text Area</option>
                    <option value="checkbox">Check Box</option>
                    <option value="radio">Radio</option>
                    <option value="dropdown">Dropdown</option>
                    <option value="date">Date</option>
                  </select>
                </label>
              </div>

              {/* Options Section */}
              {['checkbox', 'radio', 'dropdown'].includes(newField.questionType) && (
                <div className={styles.optionsSection}>
                  <label className={styles.jbformLabel}>
                    Add Option:
                    <input
                      type="text"
                      value={newOption}
                      onChange={e => setNewOption(e.target.value)}
                      className={styles.jobformInput}
                      placeholder="Enter an option"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleAddOption}
                    className={styles.addOptionButton}
                  >
                    Add Option
                  </button>
                  <div className={styles.optionsList}>
                    <h4>Options:</h4>
                    {newField.options.map(option => (
                      <div key={uuidv4()} className={styles.optionItem}>
                        {option}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className={styles.jbformLabel}>
                  <input
                    type="checkbox"
                    checked={Boolean(newField.isRequired || newField.required)}
                    onChange={e =>
                      setNewField(prev => ({
                        ...prev,
                        isRequired: e.target.checked,
                        required: e.target.checked,
                      }))
                    }
                  />{' '}
                  Required field
                </label>
              </div>

              <button type="button" onClick={handleAddField} className={styles.addFieldButton}>
                Add Field
              </button>
            </div>

            <div className={styles.previewSection}>
              <button
                type="button"
                className={styles.previewTextButton}
                onClick={() => setShowPreviewModal(true)}
              >
                Preview Form
              </button>
            </div>

            <div className={styles.saveSection}>
              <button
                type="button"
                className={styles.jobSubmitButton}
                onClick={handleSubmit}
                disabled={!canEdit || isSaving}
              >
                Save Form
              </button>
            </div>

            {editModalOpen && editingQuestion && (
              <QuestionEditModal
                question={editingQuestion}
                onSave={handleSaveEditedQuestion}
                onCancel={handleCancelEdit}
                darkMode={darkMode}
              />
            )}
          </fieldset>
        ) : (
          <div className={styles.customForm}>
            <div className="alert alert-warning" role="alert">
              <h4 className="alert-heading">Access restricted</h4>
              <p>
                You do not have permission to manage job application forms. An Owner can grant
                &quot;Manage Job Forms&quot; or related job form permissions in Permissions
                Management.
              </p>
            </div>
          </div>
        )}
        <Modal
          isOpen={pendingDeleteIndex !== null}
          toggle={() => setPendingDeleteIndex(null)}
          labelledBy="delete-question-title"
          contentClassName={darkMode ? 'bg-dark text-light' : ''}
          returnFocusAfterClose
        >
          <ModalHeader id="delete-question-title" toggle={() => setPendingDeleteIndex(null)}>
            Delete question?
          </ModalHeader>
          <ModalBody>
            <p>Are you sure you want to delete this question?</p>
            <p className="font-weight-bold">
              {pendingDeleteIndex !== null &&
                stripLeadingQuestionNumber(formFields[pendingDeleteIndex]?.questionText || '')}
            </p>
            <p>
              This will remove it from the active form and delete all of its choices.
              {currentFormId && ' This change is saved immediately.'}
            </p>
          </ModalBody>
          <ModalFooter>
            <Button color="secondary" onClick={() => setPendingDeleteIndex(null)}>
              Cancel
            </Button>
            <Button color="danger" onClick={() => deleteField(pendingDeleteIndex)}>
              Delete question
            </Button>
          </ModalFooter>
        </Modal>
        <FormPreviewModal
          isOpen={showPreviewModal}
          onClose={() => setShowPreviewModal(false)}
          formFields={formFields}
          jobTitle={jobTitle}
          darkMode={darkMode}
        />
      </div>
    </div>
  );
}

export default JobFormBuilder;
