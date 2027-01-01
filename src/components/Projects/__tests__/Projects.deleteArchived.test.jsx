import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import Projects from '..';
import { allProjectsReducer } from '~/reducers/allProjectsReducer';
import { ENDPOINTS } from '~/utils/URL';

vi.mock('axios');

const activeProject = {
  _id: 'active1',
  projectName: 'Garden Beds',
  category: 'Food',
  isActive: true,
};
const archivedProject = {
  _id: 'archived1',
  projectName: 'Old Barn',
  category: 'Housing',
  isActive: false,
  isArchived: true,
};

const always = value => () => value;

// The real projects reducer, so the delete changes the list and the totals on screen
const renderProjectsPage = (frontPermissions = ['deleteProject', 'deleteArchivedProject']) =>
  render(
    <Provider
      store={createStore(
        combineReducers({
          allProjects: allProjectsReducer,
          auth: always({ user: { role: 'Volunteer', permissions: { frontPermissions } } }),
          role: always({ roles: [{ roleName: 'Volunteer', permissions: [] }] }),
          theme: always({ darkMode: false }),
          userProfile: always({ role: 'Volunteer' }),
          projectMembers: always({ activeMemberCounts: {} }),
          infoCollections: always({ loading: false, infos: [] }),
        }),
        applyMiddleware(thunk),
      )}
    >
      <MemoryRouter>
        <Projects />
      </MemoryRouter>
    </Provider>,
  );

describe('Deleting an archived project on the Projects page', () => {
  beforeEach(() => {
    axios.get.mockImplementation(url => {
      const lists = {
        [ENDPOINTS.PROJECTS]: [activeProject],
        [ENDPOINTS.ARCHIVEDPROJECTS]: [archivedProject],
      };
      return Promise.resolve({ status: 200, data: lists[url] || [] });
    });
    axios.delete.mockResolvedValue({ status: 200, data: {} });
  });

  it('removes the row from the archived list and updates the totals', async () => {
    renderProjectsPage();
    fireEvent.click(screen.getByRole('button', { name: 'Show Archived' }));

    expect(await screen.findByText('Old Barn')).toBeInTheDocument();
    expect(await screen.findByText('Total Projects: 2')).toBeInTheDocument();
    expect(screen.getByText('Archived Projects: 1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes, delete it' }),
    );

    await waitFor(() => expect(screen.queryByText('Old Barn')).not.toBeInTheDocument());
    expect(axios.delete).toHaveBeenCalledWith(`${ENDPOINTS.PROJECT}archived1`);
    expect(screen.getByText('Total Projects: 1')).toBeInTheDocument();
    expect(screen.getByText('Archived Projects: 0')).toBeInTheDocument();
  });

  it('reloads both lists after a refusal, so a project unarchived elsewhere leaves Archived', async () => {
    renderProjectsPage();
    fireEvent.click(screen.getByRole('button', { name: 'Show Archived' }));
    expect(await screen.findByText('Old Barn')).toBeInTheDocument();

    // Someone else unarchived it after the lists loaded
    const unarchivedProject = { ...archivedProject, isArchived: false };
    axios.get.mockImplementation(url =>
      Promise.resolve({
        status: 200,
        data: url === ENDPOINTS.PROJECTS ? [activeProject, unarchivedProject] : [],
      }),
    );
    axios.delete.mockRejectedValue({
      response: { status: 400, data: { error: 'Only archived projects can be deleted.' } },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Yes, delete it' }),
    );

    await waitFor(() => expect(screen.queryByText('Old Barn')).not.toBeInTheDocument());
    expect(screen.getByText('Archived Projects: 0')).toBeInTheDocument();
  });

  it('keeps one header cell per row cell for a user who can delete but not archive', async () => {
    const expectColumnsLinedUp = () => {
      const [headerRow, ...projectRows] = screen.getAllByRole('row');
      projectRows.forEach(row => expect(row.cells).toHaveLength(headerRow.cells.length));
    };
    // Delete Archived Project alone opens the page; no deleteProject, so no Archive button
    renderProjectsPage(['deleteArchivedProject']);

    expect(await screen.findByText('Garden Beds')).toBeInTheDocument();
    expectColumnsLinedUp();
    fireEvent.click(screen.getByRole('button', { name: 'Show Archived' }));
    expect(await screen.findByText('Old Barn')).toBeInTheDocument();
    expectColumnsLinedUp();
  });
});
