import { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { escape as escapeHtml } from 'lodash';
import { UNARCHIVE, ARCHIVE, DELETE } from './../../../languages/en/ui';
import { CONFIRM_DELETION } from './../../../languages/en/messages';
import styles from './../projects.module.css';
import { Link } from 'react-router-dom';
import { NavItem } from 'reactstrap';
import { connect } from 'react-redux';
import hasPermission from '~/utils/permissions';
import { boxStyle, boxStyleDark } from '~/styles';
import { toast } from 'react-toastify';
import {
  modifyProject,
  deleteProject,
  fetchAllProjects,
  fetchAllArchivedProjects,
} from '../../../actions/projects';
import { OverlayTrigger, Tooltip } from 'react-bootstrap';
import ModalTemplate from '../../common/Modal';

import { permissions } from '../../../utils/constants';
const Project = props => {
  const { darkMode, index } = props;
  const [projectData, setProjectData] = useState(props.projectData);
  const { projectName = '', isActive = false, _id: projectId } = projectData || {};
  const [displayName, setDisplayName] = useState(projectName);
  const [category, setCategory] = useState(
    props.projectData?.category || props.category || 'Unspecified',
  );
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const canPutProject = props.hasPermission(permissions.putProject);
  const canDeleteProject = props.hasPermission(permissions.deleteProject);
  const canDeleteArchivedProject = props.hasPermission(permissions.deleteArchivedProject);

  const canSeeProjectManagementFullFunctionality = props.hasPermission(permissions.seeProjectManagement);
  const canEditCategoryAndStatus = props.hasPermission(permissions.editProject);

  const persistProjectUpdate = async (field, value) => {
    if (!projectData) return;

    const previousProject = projectData;
    const updatedProject = {
      ...projectData,
      [field]: value,
    };
    setProjectData(updatedProject);

    try {
      if (props.onUpdateProject) {
        await props.onUpdateProject(updatedProject);
      } else if (props.modifyProject) {
        await props.modifyProject(updatedProject);
      }
    } catch (err) {
      setProjectData(previousProject);

      if (field === 'category') {
        setCategory(previousProject?.category || 'Unspecified');
      }

      if (field === 'projectName') {
        setDisplayName(previousProject?.projectName || '');
      }

      const errorMessage =
        err?.response?.data?.message || 'An error occurred while updating the project';
      toast.error(errorMessage);
    }
  };

  const onDisplayNameChange = e => {
    setDisplayName(e.target.value);
  };

  const onUpdateProjectName = async () => {
    if (displayName.length < 3) {
      toast.error('Project name must be at least 3 characters long');
      setDisplayName(displayName);
    } else if (displayName !== projectName) {
      await persistProjectUpdate('projectName', displayName);
    }
  };

  const onProjectStatusChange = () => {
    // Trigger the modal from Projects component via props
    props.onClickProjectStatusBtn(projectData); // This will open the modal
  };

  const onUpdateProjectCategory = e => {
    const newCategory = e.target.value;
    setCategory(newCategory);
    persistProjectUpdate('category', newCategory);
  };

  const onArchiveProject = () => {
    props.onClickArchiveBtn(projectData);
  };

  const onConfirmDelete = async () => {
    setIsDeleting(true);
    const error = await props.deleteProject(projectId);
    setIsDeleting(false);
    setShowDeleteModal(false);
    if (error) {
      toast.error(error);
      // The project may have changed since the lists loaded, so both are reloaded
      props.fetchAllProjects();
      props.fetchAllArchivedProjects();
    }
  };

  // A sent delete cannot be stopped, so the modal stays open until it finishes
  const onCloseDeleteModal = () => {
    if (!isDeleting) setShowDeleteModal(false);
  };

  useEffect(() => {
    setProjectData(props.projectData);
    setDisplayName(props.projectData?.projectName || '');
    setCategory(props.projectData?.category || props.category || 'Unspecified');
  }, [props.projectData, props.category]);

  // The modal reads its message as HTML, so the name is escaped
  const deleteMessage =
    `<p style="${darkMode ? 'color: white' : 'color: black'}">Are you sure you want to delete ` +
    `<b>${escapeHtml(projectName)}</b>? This action cannot be undone. Its WBSs and tasks are ` +
    'deleted too, and the tasks are removed from the task lists of everyone assigned to them.</p>';

  // Delete and its confirm modal, on archived projects only
  const deleteArchivedProjectButton =
    canDeleteArchivedProject && projectData?.isArchived ? (
      <>
        <button
          type="button"
          className="btn btn-danger mr-1 mb-1"
          style={darkMode ? boxStyleDark : boxStyle}
          onClick={() => setShowDeleteModal(true)}
        >
          {DELETE}
        </button>
        <ModalTemplate
          isOpen={showDeleteModal}
          closeModal={onCloseDeleteModal}
          confirmModal={onConfirmDelete}
          modalTitle={CONFIRM_DELETION}
          modalMessage={deleteMessage}
          darkMode={darkMode}
          confirmButtonText={isDeleting ? 'Deleting...' : 'Yes, delete it'}
          isConfirmDisabled={isDeleting}
        />
      </>
    ) : null;

  return (
    <tr
      className={styles['projects__tr']}
      id={`tr_${props.projectId}`}
    >
        <th className={styles['projects__order--input']} scope="row">
          <div className={darkMode ? 'text-light' : ''}>{index + 1}</div>
        </th>

        <td
          data-testid="projects__name--input"
          className={`${styles['projects__name--input']} text-break`}
        >
          {canPutProject || canSeeProjectManagementFullFunctionality ? (
            <input
              type="text"
              className={`form-control ${
                darkMode ? 'bg-yinmn-blue border-0 text-light' : ''
              }`}
              value={displayName}
              onChange={onDisplayNameChange}
              onBlur={onUpdateProjectName}
            />
          ) : (
            <span className="d-block text-break">{projectName}</span>
          )}
        </td>

        <td className="projects__category--input text-break">
          {canEditCategoryAndStatus || canPutProject ? (
            <select
              data-testid="projects__category--input" // added for unit test
              value={category}
              onChange={onUpdateProjectCategory}
              className={`form-control ${darkMode ? 'bg-yinmn-blue border-0 text-light' : ''}`}
            >
              <option value="Unspecified">Unspecified</option>
              <option value="Food">Food</option>
              <option value="Energy">Energy</option>
              <option value="Housing">Housing</option>
              <option value="Education">Education</option>
              <option value="Society">Society</option>
              <option value="Economics">Economics</option>
              <option value="Stewardship">Stewardship</option>
              <option value="Other">Other</option>
            </select>
          ) : (
            <span className="d-block text-break">{category}</span>
          )}
        </td>

        <td
          className={styles['projects__active--input']}
          data-testid="project-active"
          onClick={
            canEditCategoryAndStatus || canPutProject ? onProjectStatusChange : null
          }
        >
          {isActive ? (
            <div className={styles.isActive}>
              <i className="fa fa-circle" aria-hidden="true" />
            </div>
          ) : (
            <div className={styles.isNotActive}>
              <i className="fa fa-circle" aria-hidden="true" color="#dee2e6" />
            </div>
          )}
        </td>

        <td>
          <NavItem tag={Link} to={`/inventory/${projectId}`}>
            <button
              type="button"
              className="btn btn-outline-info"
              style={darkMode ? boxStyleDark : boxStyle}
            >
              <i className="fa fa-archive" aria-hidden="true" />
            </button>
          </NavItem>
        </td>

        <td>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <NavItem tag={Link} to={`/project/members/${projectId}`} className="d-flex align-items-center">
              <button
                type="button"
                className="btn btn-outline-info d-flex align-items-center project-member-btn"
                style={darkMode ? boxStyleDark : boxStyle}
              >
                <i className="fa fa-users" aria-hidden="true" />
              </button>
            </NavItem>
            <OverlayTrigger
              placement="top"
              overlay={<Tooltip>Active members</Tooltip>}
            >
             {/*
                Applied the dedicated modular CSS class 'badgeTextBlack' to permanently
                lock the active member count text color to black, ensuring high contrast
                and satisfying requirement 1.3 across both light and dark modes.
              */}
              <span className={`${styles['project-member-badge']} ${styles.badgeTextBlack}`}>
                {props.activeMemberCounts}
              </span>
            </OverlayTrigger>
          </div>
        </td>

        <td>
          <NavItem tag={Link} to={{
            pathname: `/project/wbs/${projectId}`,
            state: props.taskSelectionMode
              ? { taskSelectionMode: true, returnPath: props.taskSelectionReturnPath }
              : undefined,
          }}>
            <button
              type="button"
              className="btn btn-outline-info"
              style={darkMode ? boxStyleDark : boxStyle}
            >
              <i className="fa fa-tasks" aria-hidden="true" />
            </button>
          </NavItem>
        </td>

        {canDeleteProject ? (
          <td>
            {deleteArchivedProjectButton}
            <button
              data-testid="delete-button"
              type="button"
              className="btn btn-outline-danger"
              style={{ ...(darkMode ? boxStyleDark : boxStyle), whiteSpace: 'nowrap' }}
              onClick={onArchiveProject}
            >
              {projectData?.isArchived ? UNARCHIVE : ARCHIVE}
            </button>
          </td>
        ) : null}
        {/* Same last cell for users who can delete but not archive */}
        {!canDeleteProject && canDeleteArchivedProject ? (
          <td>{deleteArchivedProjectButton}</td>
        ) : null}
    </tr>
  );
};

// PropTypes validation
Project.propTypes = {
  darkMode: PropTypes.bool,
  index: PropTypes.number.isRequired,
  projectData: PropTypes.shape({
    projectName: PropTypes.string,
    isActive: PropTypes.bool,
    isArchived: PropTypes.bool,
    _id: PropTypes.string,
    category: PropTypes.string,
  }),
  category: PropTypes.string,
  onUpdateProject: PropTypes.func,
  modifyProject: PropTypes.func,
  deleteProject: PropTypes.func.isRequired,
  fetchAllProjects: PropTypes.func.isRequired,
  fetchAllArchivedProjects: PropTypes.func.isRequired,
  hasPermission: PropTypes.func.isRequired,
  onClickProjectStatusBtn: PropTypes.func,
  onClickArchiveBtn: PropTypes.func,
  projectId: PropTypes.string,
  activeMemberCounts: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  taskSelectionMode: PropTypes.bool,
  taskSelectionReturnPath: PropTypes.string,
};

// Default props
Project.defaultProps = {
  darkMode: false,
  projectData: null,
  category: 'Unspecified',
  onUpdateProject: null,
  modifyProject: null,
  onClickProjectStatusBtn: () => {},
  onClickArchiveBtn: () => {},
  projectId: '',
  activeMemberCounts: '',
  taskSelectionMode: false,
  taskSelectionReturnPath: '',
};

const mapStateToProps = state => state;
export default connect(mapStateToProps, {
  hasPermission,
  modifyProject,
  deleteProject,
  fetchAllProjects,
  fetchAllArchivedProjects,
})(Project);
