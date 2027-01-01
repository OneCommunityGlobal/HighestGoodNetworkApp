import * as types from '../constants/projects';

const allProjectsInital = {
  fetching: false,
  fetched: false,
  projects: [],
  // Archived projects are held separately so that `projects` always means
  // "not archived". The Projects page needs both counts at once to show a
  // total that does not change when the archived view is toggled.
  archivedProjects: [],
  status: 200,
  error: null,
};

// eslint-disable-next-line default-param-last
export const allProjectsReducer = (allProjects = allProjectsInital, action) => {
  const updateState = updatedProperties => ({
    ...allProjects,
    ...updatedProperties,
  });

  const { status, error = null } = action;

  switch (action.type) {
    case types.FETCH_PROJECTS_START: {
      return updateState({ fetching: true });
    }

    case types.FETCH_PROJECTS_ERROR: {
      return updateState({ fetching: false, status, error });
    }

    case types.FETCH_PROJECTS_SUCCESS: {
      return updateState({
        fetching: false,
        fetched: true,
        projects: action.projects,
        status,
      });
    }

    case types.FETCH_ARCHIVED_PROJECTS_SUCCESS: {
      return updateState({
        fetching: false,
        fetched: true,
        archivedProjects: action.projects,
        status,
      });
    }

    case types.ADD_NEW_PROJECT: {
      if (status !== 201) return updateState({ status, error });
      const { newProject } = action;
      return updateState({
        projects: [...allProjects.projects, newProject],
        status,
      });
    }

    case types.UPDATE_PROJECT: {
      if (status !== 200) return updateState({ status, error });

      const { updatedProject } = action;
      const index = allProjects.projects.findIndex(project => project._id === updatedProject._id);

      if (index !== -1) {
        const updatedProjects = [
          ...allProjects.projects.slice(0, index),
          updatedProject,
          ...allProjects.projects.slice(index + 1),
        ];
        return updateState({ projects: updatedProjects, status });
      } else {
        return updateState({ status: 404, error: 'Project not found.' });
      }
    }

    case types.DELETE_PROJECT: {
      if (status !== 200) return updateState({ status, error });
      const { projectId } = action;
      const withoutProject = list => list.filter(project => project._id !== projectId);
      return updateState({
        projects: withoutProject(allProjects.projects),
        archivedProjects: withoutProject(allProjects.archivedProjects),
        status,
      });
    }

    case types.CLEAR_ERROR: {
      return updateState({ status: 200, error: null });
    }

    default: {
      return allProjects;
    }
  }
};

export default allProjectsReducer;
