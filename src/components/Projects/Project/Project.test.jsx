import React from 'react';
import { render, fireEvent, waitFor, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { BrowserRouter } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import Project from './Project';
import thunk from 'redux-thunk';
import { authMock, rolesMock, userProfileMock } from '../../../__tests__/mockStates';
import { DELETE_PROJECT } from '../../../constants/projects';
import { ENDPOINTS } from '~/utils/URL';
import { boxStyleDark } from '~/styles';

const middlewares = [thunk];
const mockStore = configureMockStore(middlewares);

const renderProject = (props, auth = authMock) => {
  const store = mockStore({
    auth,
    userProfile: userProfileMock,
    role: rolesMock.role,
  });

  const utils = render(
    <Provider store={store}>
      <BrowserRouter>
        <Project {...props} />
      </BrowserRouter>
    </Provider>
  );
  return { ...utils, store };
};

describe('Project Component', () => {
  const sampleProjectData = {
    _id: '1',
    projectName: 'Sample Project',
    category: 'Unspecified',
    isActive: true,
    isArchived: false,
  };

  const sampleProps = {
    projectData: sampleProjectData,
    index: 0,
    darkMode: false,
    hasPermission: vi.fn((permission) => true),
    onUpdateProject: vi.fn(),
    onClickArchiveBtn: vi.fn(),
    onClickProjectStatusBtn: vi.fn(),
  };

  it('renders correctly with props', () => {
    const { getByDisplayValue, getByText } = renderProject(sampleProps);

    // Check if the input element is present
    // eslint-disable-next-line testing-library/prefer-screen-queries
    expect(getByDisplayValue('Sample Project')).toBeInTheDocument();

    // Verify the category value
    // eslint-disable-next-line testing-library/prefer-screen-queries
    expect(getByText('Unspecified')).toBeInTheDocument();
  });

  it('updates project name on input change', async () => {
    const { getByDisplayValue } = renderProject(sampleProps);

    // Find the input element using getByDisplayValue
    // eslint-disable-next-line testing-library/prefer-screen-queries
    const inputElement = getByDisplayValue('Sample Project');

    // Simulate a user changing the input value
    fireEvent.change(inputElement, { target: { value: 'New Project Name' } });

    await waitFor(() => {
      // Check if the input value has been updated
      // eslint-disable-next-line testing-library/prefer-screen-queries
      expect(getByDisplayValue('New Project Name')).toBeInTheDocument();
    });
  });

  it('toggles project active status on button click', async () => {
    const { getByTestId } = renderProject(sampleProps);

    // Find the active status button and click it
    // eslint-disable-next-line testing-library/prefer-screen-queries
    const activeButton = getByTestId('project-active');
    fireEvent.click(activeButton);

    await waitFor(() => {
      // check if the active status is active after clicking
      // eslint-disable-next-line testing-library/prefer-screen-queries, testing-library/no-node-access
      const activeStatus = getByTestId('project-active').querySelector('i');
      expect(activeStatus).toHaveClass('fa-circle');
    });
  });
  // test which was failing
  // it('triggers delete action on button click', () => {
  //   const mockOnClickArchiveBtn = vi.fn();
  //   const { getByTestId } = renderProject({
  //     ...sampleProps,
  //     onClickArchiveBtn: mockOnClickArchiveBtn,
  //   });
  
  //   // eslint-disable-next-line testing-library/prefer-screen-queries
  //   const deleteButton = getByTestId('delete-button');
  //   fireEvent.click(deleteButton);
  
  //   expect(mockOnClickArchiveBtn).toHaveBeenCalledWith(expect.objectContaining({
  //     _id: sampleProjectData._id,
  //   }));
  // });
  it('calls archive handler when delete button is clicked', () => {
    const mockOnClickArchiveBtn = vi.fn();
    const { getByTestId } = renderProject({
      ...sampleProps,
      onClickArchiveBtn: mockOnClickArchiveBtn,
    });

    // eslint-disable-next-line testing-library/prefer-screen-queries
    const deleteButton = getByTestId('delete-button');
    fireEvent.click(deleteButton);

    expect(mockOnClickArchiveBtn).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: sampleProjectData._id,
      }),
    );
  });

  it('calls archive handler for archived projects as well', () => {
    const archivedProjectData = {
      ...sampleProjectData,
      isArchived: true,
    };
    const mockOnClickArchiveBtn = vi.fn();

    const { getByTestId } = renderProject({
      ...sampleProps,
      projectData: archivedProjectData,
      onClickArchiveBtn: mockOnClickArchiveBtn,
    });

    // eslint-disable-next-line testing-library/prefer-screen-queries
    const deleteButton = getByTestId('delete-button');
    fireEvent.click(deleteButton);

    expect(mockOnClickArchiveBtn).toHaveBeenCalledWith(
      expect.objectContaining({
        _id: sampleProjectData._id,
        isArchived: true,
      }),
    );
  });

  describe('Delete on archived projects', () => {
    const bothKeys = ['deleteProject', 'deleteArchivedProject'];
    const archivedProject = {
      ...sampleProjectData,
      projectName: '<i>Old</i> & "Co"',
      isArchived: true,
    };

    // Volunteer has no project permissions in rolesMock, so only these keys count
    const authWith = frontPermissions => ({
      ...authMock,
      user: { ...authMock.user, role: 'Volunteer', permissions: { frontPermissions } },
    });

    const renderWith = (frontPermissions, extraProps) =>
      renderProject(
        { ...sampleProps, projectData: archivedProject, ...extraProps },
        authWith(frontPermissions),
      );

    const openDeleteModal = extraProps => {
      const utils = renderWith(bothKeys, extraProps);
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      return { ...utils, dialog: screen.getByRole('dialog') };
    };

    const confirmDelete = dialog =>
      fireEvent.click(within(dialog).getByRole('button', { name: 'Yes, delete it' }));

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('is hidden without the Delete Archived Project permission', () => {
      renderWith(['deleteProject']);
      expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    });

    it('is hidden on projects that are not archived', () => {
      renderWith(bothKeys, { projectData: sampleProjectData });
      expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Archive' })).toBeInTheDocument();
    });

    it('shows Delete before Unarchive on an archived project', () => {
      renderWith(bothKeys);
      const buttonNames = screen.getAllByRole('button').map(button => button.textContent);
      expect(buttonNames.slice(-2)).toEqual(['Delete', 'Unarchive']);
    });

    it('shows Delete without the Archive button when the user cannot archive', () => {
      renderWith(['deleteArchivedProject']);
      expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Unarchive' })).not.toBeInTheDocument();
    });

    it('asks to confirm and shows the project name as plain text', () => {
      const { dialog } = openDeleteModal();
      expect(within(dialog).getByText('Confirm Deletion')).toBeInTheDocument();
      expect(within(dialog).getByText(archivedProject.projectName)).toBeInTheDocument();
      expect(within(dialog).getByText(/cannot be undone/)).toBeInTheDocument();
    });

    it('shows a solid red Delete and a dark confirm modal in dark mode', () => {
      const { dialog } = openDeleteModal({ darkMode: true });
      const deleteButton = screen.getByRole('button', { name: 'Delete' });
      expect(deleteButton).toHaveClass('btn-danger');
      expect(deleteButton).toHaveStyle(boxStyleDark);
      expect(within(dialog).getByRole('document')).toHaveClass('dark-mode');
      expect(within(dialog).getByText(/cannot be undone/)).toHaveStyle('color: rgb(255, 255, 255)');
    });

    it('deletes the project when confirmed', async () => {
      let finishDelete;
      vi.spyOn(axios, 'delete').mockReturnValue(
        new Promise(resolve => {
          finishDelete = resolve;
        }),
      );
      const showToast = vi.spyOn(toast, 'error').mockImplementation(() => {});
      const { store, dialog } = openDeleteModal();
      confirmDelete(dialog);
      expect(within(dialog).getByRole('button', { name: 'Deleting...' })).toBeDisabled();
      // Cancel does nothing while deleting (wait past the 300 ms fade)
      fireEvent.click(within(dialog).getByRole('button', { name: 'Nope, changed my mind' }));
      await new Promise(resolve => setTimeout(resolve, 400));
      expect(screen.getByRole('dialog')).toBeInTheDocument();

      finishDelete({ status: 200, data: {} });
      await waitFor(() =>
        expect(store.getActions()).toContainEqual({
          type: DELETE_PROJECT,
          projectId: '1',
          status: 200,
        }),
      );
      expect(axios.delete).toHaveBeenCalledWith(`${ENDPOINTS.PROJECT}1`);
      expect(showToast).not.toHaveBeenCalled();
    });

    it('shows a refusal as a toast and reloads both project lists', async () => {
      const refusal = 'This project has associated time entries and cannot be deleted.';
      vi.spyOn(axios, 'delete').mockRejectedValue({
        response: { status: 400, data: { error: refusal } },
      });
      vi.spyOn(axios, 'get').mockResolvedValue({ status: 200, data: [] });
      const showToast = vi.spyOn(toast, 'error').mockImplementation(() => {});
      const { store, dialog } = openDeleteModal();
      confirmDelete(dialog);

      await waitFor(() => expect(showToast).toHaveBeenCalledWith(refusal));
      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.PROJECTS);
      expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.ARCHIVEDPROJECTS);
      // The refusal is not stored, since a stored error opens the page's ERROR modal
      expect(store.getActions().map(action => action.type)).not.toContain(DELETE_PROJECT);
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(screen.getByRole('button', { name: 'Yes, delete it' })).toBeEnabled();
    });

    it('does nothing when the delete is cancelled', async () => {
      const deleteRequest = vi.spyOn(axios, 'delete');
      const { store, dialog } = openDeleteModal();
      fireEvent.click(within(dialog).getByRole('button', { name: 'Nope, changed my mind' }));

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(deleteRequest).not.toHaveBeenCalled();
      expect(store.getActions()).toEqual([]);
    });
  });
});
