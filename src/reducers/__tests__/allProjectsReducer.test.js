import { allProjectsReducer } from '../allProjectsReducer';
import * as types from '../../constants/projects';

describe('allProjectsReducer', () => {
  const initialState = {
    fetching: false,
    fetched: false,
    projects: [],
    archivedProjects: [],
    status: 200,
    error: null,
  };

  it('should return the initial state when an unknown action is passed', () => {
    const newState = allProjectsReducer(undefined, {});
    expect(newState).toEqual(initialState);
  });

  it('should handle FETCH_PROJECTS_START', () => {
    const action = { type: types.FETCH_PROJECTS_START };
    const expectedState = { ...initialState, fetching: true };
    const newState = allProjectsReducer(initialState, action);
    expect(newState).toEqual(expectedState);
  });

  it('should handle FETCH_PROJECTS_ERROR', () => {
    const action = {
      type: types.FETCH_PROJECTS_ERROR,
      status: 404,
      error: 'Not Found',
    };
    const expectedState = {
      ...initialState,
      fetching: false,
      status: 404,
      error: 'Not Found',
    };
    const newState = allProjectsReducer(initialState, action);
    expect(newState).toEqual(expectedState);
  });

  it('should handle FETCH_PROJECTS_SUCCESS', () => {
    const projects = [
      { _id: 1, name: 'Project 1' },
      { _id: 2, name: 'Project 2' },
    ];
    const action = {
      type: types.FETCH_PROJECTS_SUCCESS,
      projects,
      status: 200,
    };
    const expectedState = {
      ...initialState,
      fetching: false,
      fetched: true,
      projects,
      status: 200,
    };
    const newState = allProjectsReducer(initialState, action);
    expect(newState).toEqual(expectedState);
  });

  it('should handle FETCH_ARCHIVED_PROJECTS_SUCCESS without touching projects', () => {
    const stateWithProjects = {
      ...initialState,
      projects: [{ _id: '1', isActive: true }],
    };
    const archived = [{ _id: '2' }, { _id: '3' }];
    const action = {
      type: types.FETCH_ARCHIVED_PROJECTS_SUCCESS,
      projects: archived,
      status: 200,
    };
    const newState = allProjectsReducer(stateWithProjects, action);

    expect(newState.archivedProjects).toEqual(archived);
    // The archived list must not overwrite `projects` — several other
    // components read that key.
    expect(newState.projects).toEqual(stateWithProjects.projects);
    expect(newState.fetched).toBe(true);
    expect(newState.fetching).toBe(false);
  });

  it('should keep archivedProjects when FETCH_PROJECTS_SUCCESS arrives', () => {
    const stateWithArchived = { ...initialState, archivedProjects: [{ _id: '9' }] };
    const action = {
      type: types.FETCH_PROJECTS_SUCCESS,
      projects: [{ _id: '1' }],
      status: 200,
    };
    const newState = allProjectsReducer(stateWithArchived, action);

    expect(newState.projects).toEqual([{ _id: '1' }]);
    expect(newState.archivedProjects).toEqual([{ _id: '9' }]);
  });

  it('should handle ADD_NEW_PROJECT with successful status', () => {
    const newProject = { _id: 3, name: 'Project 3' };
    const action = {
      type: types.ADD_NEW_PROJECT,
      newProject,
      status: 201,
    };
    const expectedState = {
      ...initialState,
      projects: [...initialState.projects, newProject],
      status: 201,
    };
    const newState = allProjectsReducer(initialState, action);
    expect(newState).toEqual(expectedState);
  });

  it('should handle ADD_NEW_PROJECT with unsuccessful status', () => {
    const action = {
      type: types.ADD_NEW_PROJECT,
      newProject: { _id: 3, name: 'Project 3' },
      status: 400,
      error: 'Bad Request',
    };
    const expectedState = {
      ...initialState,
      status: 400,
      error: 'Bad Request',
    };
    const newState = allProjectsReducer(initialState, action);
    expect(newState).toEqual(expectedState);
  });

  it('should handle UPDATE_PROJECT with successful status', () => {
    const initialStateWithProjects = {
      ...initialState,
      projects: [
        { _id: 1, name: 'Project 1' },
        { _id: 2, name: 'Project 2' },
      ],
    };
    const updatedProject = { _id: 2, name: 'Updated Project 2' };
    const action = {
      type: types.UPDATE_PROJECT,
      projectId: 2,
      updatedProject,
      status: 200,
    };
    const expectedState = {
      ...initialStateWithProjects,
      projects: [{ _id: 1, name: 'Project 1' }, updatedProject],
      status: 200,
    };
    const newState = allProjectsReducer(initialStateWithProjects, action);
    expect(newState).toEqual(expectedState);
  });

  it('should handle DELETE_PROJECT with successful status', () => {
    const initialStateWithProjects = {
      ...initialState,
      projects: [
        { _id: 1, name: 'Project 1' },
        { _id: 2, name: 'Project 2' },
      ],
    };
    const action = {
      type: types.DELETE_PROJECT,
      projectId: 1,
      status: 200,
    };
    const expectedState = {
      ...initialStateWithProjects,
      projects: [{ _id: 2, name: 'Project 2' }],
      status: 200,
    };
    const newState = allProjectsReducer(initialStateWithProjects, action);
    expect(newState).toEqual(expectedState);
  });

  it('should remove a deleted project from archivedProjects', () => {
    const stateWithArchived = {
      ...initialState,
      projects: [{ _id: '1' }],
      archivedProjects: [{ _id: '2' }, { _id: '3' }],
    };
    const action = { type: types.DELETE_PROJECT, projectId: '2', status: 200 };
    const newState = allProjectsReducer(stateWithArchived, action);

    expect(newState.archivedProjects).toEqual([{ _id: '3' }]);
    expect(newState.projects).toEqual([{ _id: '1' }]);
    expect(newState.status).toBe(200);
  });

  it('should handle CLEAR_ERROR', () => {
    const action = { type: types.CLEAR_ERROR };
    const currentState = { ...initialState, error: 'Some error', status: 500 };
    const expectedState = { ...currentState, error: null, status: 200 };
    const newState = allProjectsReducer(currentState, action);
    expect(newState).toEqual(expectedState);
  });
});
