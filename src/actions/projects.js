import axios from 'axios';
import * as types from '../constants/projects';
import { ENDPOINTS } from '~/utils/URL';
/** *****************************************
 * PLAIN OBJECT ACTIONS
 ****************************************** */

/**
 * Set a flag that fetching projects
 */
const setProjectsStart = () => ({
  type: types.FETCH_PROJECTS_START,
});

/**
 * set Projects in store
 * @param projects: projects
 * @param status: status code
 */
const setProjectsSuccess = ({ projects, status }) => ({
  type: types.FETCH_PROJECTS_SUCCESS,
  projects,
  status,
});

/**
 * Error when setting project
 * @param payload: error status code
 */
const setProjectsError = ({ status, error }) => ({
  type: types.FETCH_PROJECTS_ERROR,
  status,
  error,
});

/**
 * set archived projects in store, under their own key
 * @param projects: archived projects
 * @param status: status code
 */
const setArchivedProjectsSuccess = ({ projects, status }) => ({
  type: types.FETCH_ARCHIVED_PROJECTS_SUCCESS,
  projects,
  status,
});

/**
 * Add new project to store
 * @param payload : new project
 * @param status: status code
 * @param error: error message
 */
const addNewProject = ({ newProject, status, error }) => ({
  type: types.ADD_NEW_PROJECT,
  newProject,
  status,
  error,
});

/**
 * Update project in store
 * @param updatedProject: updated project
 * @param status: status code
 * @param error: error message
 */
// const updateProject = (projectId, projectName, category, isActive, status, error) => {
const updateProject = ({ projectId, updatedProject, status, error }) => ({
  type: types.UPDATE_PROJECT,
  projectId: projectId ?? updatedProject?._id,
  updatedProject,
  status,
  error,
});

/**
 * Remove project from store
 * @param projectId: id of project to remove
 * @param status: status code
 */
const removeProject = ({ projectId, status, error }) => ({
  type: types.DELETE_PROJECT,
  projectId,
  status,
  error,
});

/**
 * Clear error in store
 */
export const clearError = () => ({
  type: types.CLEAR_ERROR,
});

/** *****************************************
 * ACTION CREATORS
 ****************************************** */

/**
 * Call API to get all projects
 */
export const fetchAllProjects = () => {
  return async dispatch => {
    const url = ENDPOINTS.PROJECTS;
    let status;
    let error;
    dispatch(setProjectsStart());
    try {
      const res = await axios.get(url);
      status = res.status;
      const projects = res.data;
      dispatch(setProjectsSuccess({ projects, status }));
    } catch (err) {
      status = err.response.status;
      error = err.response.data;
      dispatch(setProjectsError({ status, error }));
    }
  };
};

export const fetchAllArchivedProjects = () => {
  return async dispatch => {
    const url = ENDPOINTS.ARCHIVEDPROJECTS;
    let status, error;
    dispatch(setProjectsStart());
    try {
      const res = await axios.get(url);
      status = res.status;
      const projects = res.data;
      dispatch(setArchivedProjectsSuccess({ projects, status }));
    } catch (err) {
      status = err.response.status;
      error = err.response.data;
      dispatch(setProjectsError({ status, error }));
    }
  };
};

/**
 * Post new project to DB
 * @param {projectName}: name of new project
 * @param {projectCategory}: category of new project
 */
export const postNewProject = (projectName, projectCategory) => {
  return async dispatch => {
    const url = ENDPOINTS.PROJECTS;
    let status;
    let error;
    dispatch(setProjectsStart());
    try {
      const res = await axios.post(url, { projectName, projectCategory });
      const { _id } = res.data;
      status = res.status;
      const newProject = {
        _id,
        projectName,
        category: projectCategory,
        isActive: true,
      };
      dispatch(addNewProject({ newProject, status }));
      await dispatch(fetchAllProjects());
      return _id;
    } catch (err) {
      const errorInfo = {
        status: err.response ? err.response.status : 500,
        error: err.response ? err.response.data : 'Network error',
      };
      dispatch(setProjectsError(errorInfo));
      throw error;
    }
  };
};

export const modifyProject = updatedProject => {
  return async (dispatch, getState) => {
    const url = ENDPOINTS.PROJECT + updatedProject._id;
    let status;
    let error;
    
    // Get the previous project state to check if category changed
    const previousProject = getState().allProjects.projects.find(p => p._id === updatedProject._id);
    const categoryChanged = previousProject && previousProject.category !== updatedProject.category;
    
    try {
      const res = await axios.put(url, updatedProject);
      status = res.status;
      dispatch(updateProject({ updatedProject, status }));
    } catch (err) {
      status = err.response.status;
      error = err.response.data;
      dispatch(updateProject({ status, error }));
    }
  };
};

/**
 * Permanently delete an archived project from DB
 * @param {projectId}: Id of the project to delete
 * @returns the error text if the delete is refused, otherwise null
 */
export const deleteProject = projectId => {
  return async dispatch => {
    const url = ENDPOINTS.PROJECT + projectId;
    try {
      const res = await axios.delete(url);
      dispatch(removeProject({ projectId, status: res.status }));
      return null;
    } catch (err) {
      // Not dispatched, since a stored error opens the Projects page ERROR modal
      return err.response?.data?.error || 'Error deleting project. Please try again.';
    }
  };
};
