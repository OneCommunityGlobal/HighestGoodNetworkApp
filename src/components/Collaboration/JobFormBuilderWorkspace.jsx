import PropTypes from 'prop-types';
import styles from './JobFormBuilder.module.css';
import QuestionSetManager from './QuestionSetManager';
import QuestionEditModal from './QuestionEditModal';
import JobFormBuilderQuestionRow from './JobFormBuilderQuestionRow';
import JobFormBuilderNewFieldSection from './JobFormBuilderNewFieldSection';
import JobFormStandardFieldsSection from './JobFormStandardFieldsSection';

/**
 * Manage-job-forms workspace for the Job Form Builder (keeps parent CC low).
 */
function JobFormBuilderWorkspace({
  jobForms,
  currentFormId,
  onLoadJobForm,
  onCreateNewForm,
  formFields,
  setFormFields,
  darkMode,
  showAlert,
  showConfirm,
  fixedFields,
  visibleStandardFields,
  onFixedFieldToggle,
  onMoveField,
  onDeleteField,
  onEditField,
  onVisibilityChange,
  newField,
  setNewField,
  newFieldErrors,
  setNewFieldErrors,
  newOption,
  setNewOption,
  onAddOption,
  onAddField,
  onImportQuestions,
  onOpenPreview,
  onSubmit,
  saveDisabled,
  editModalOpen,
  editingQuestion,
  onSaveEditedQuestion,
  onCancelEdit,
  hasUnsavedChanges,
  onDirtyChange,
}) {
  return (
    <div className={styles.customForm}>
      <p className={styles.jobformDesc}>
        Load or create a job application form. Toggle which profile sections appear on Apply, add
        custom questions below, then click Save Form.
      </p>
      <QuestionSetManager
        hasUnsavedChanges={hasUnsavedChanges}
        jobForms={jobForms}
        selectedFormId={currentFormId ? String(currentFormId) : ''}
        onLoadJobForm={onLoadJobForm}
        onCreateNewForm={onCreateNewForm}
        formFields={formFields}
        setFormFields={setFormFields}
        darkMode={darkMode}
        showAlert={showAlert}
        showConfirm={showConfirm}
        onImportQuestions={onImportQuestions}
      />
      <JobFormStandardFieldsSection
        fixedFields={fixedFields}
        visibleStandardFields={visibleStandardFields}
        onFixedFieldToggle={onFixedFieldToggle}
      />
      <form>
        {formFields.map((field, index) => (
          <JobFormBuilderQuestionRow
            key={`${index}-${field.questionText}`}
            field={field}
            index={index}
            totalFields={formFields.length}
            onMove={onMoveField}
            onDelete={onDeleteField}
            onEdit={onEditField}
            onVisibilityChange={event => onVisibilityChange(event, field)}
            darkMode={darkMode}
          />
        ))}
      </form>
      <JobFormBuilderNewFieldSection
        newField={newField}
        setNewField={setNewField}
        newFieldErrors={newFieldErrors}
        setNewFieldErrors={setNewFieldErrors}
        newOption={newOption}
        setNewOption={setNewOption}
        onAddOption={onAddOption}
        onAddField={onAddField}
      />
      <div className={styles.previewSection}>
        <button type="button" className={styles.previewTextButton} onClick={onOpenPreview}>
          Preview Form
        </button>
      </div>
      <div className={styles.saveSection}>
        <button
          type="button"
          className={styles.jobSubmitButton}
          onClick={onSubmit}
          disabled={saveDisabled}
        >
          Save Form
        </button>
      </div>
      {editModalOpen && editingQuestion ? (
        <QuestionEditModal
          question={editingQuestion}
          onSave={onSaveEditedQuestion}
          onDirtyChange={onDirtyChange}
          onCancel={onCancelEdit}
          darkMode={darkMode}
        />
      ) : null}
    </div>
  );
}

JobFormBuilderWorkspace.propTypes = {
  jobForms: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  currentFormId: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
  onLoadJobForm: PropTypes.func.isRequired,
  onCreateNewForm: PropTypes.func.isRequired,
  formFields: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  setFormFields: PropTypes.func.isRequired,
  darkMode: PropTypes.bool,
  showAlert: PropTypes.func,
  showConfirm: PropTypes.func,
  fixedFields: PropTypes.shape({}).isRequired,
  visibleStandardFields: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  onFixedFieldToggle: PropTypes.func.isRequired,
  onMoveField: PropTypes.func.isRequired,
  onDeleteField: PropTypes.func.isRequired,
  onEditField: PropTypes.func.isRequired,
  onVisibilityChange: PropTypes.func.isRequired,
  newField: PropTypes.shape({}).isRequired,
  setNewField: PropTypes.func.isRequired,
  newFieldErrors: PropTypes.shape({}).isRequired,
  setNewFieldErrors: PropTypes.func.isRequired,
  newOption: PropTypes.string.isRequired,
  setNewOption: PropTypes.func.isRequired,
  onAddOption: PropTypes.func.isRequired,
  onAddField: PropTypes.func.isRequired,
  onImportQuestions: PropTypes.func,
  onOpenPreview: PropTypes.func.isRequired,
  onSubmit: PropTypes.func.isRequired,
  saveDisabled: PropTypes.bool,
  editModalOpen: PropTypes.bool.isRequired,
  editingQuestion: PropTypes.shape({}),
  onSaveEditedQuestion: PropTypes.func.isRequired,
  hasUnsavedChanges: PropTypes.bool.isRequired,
  onDirtyChange: PropTypes.func.isRequired,
  onCancelEdit: PropTypes.func.isRequired,
};

JobFormBuilderWorkspace.defaultProps = {
  currentFormId: null,
  darkMode: false,
  showAlert: undefined,
  showConfirm: undefined,
  onImportQuestions: undefined,
  saveDisabled: false,
  editingQuestion: null,
};

export default JobFormBuilderWorkspace;
