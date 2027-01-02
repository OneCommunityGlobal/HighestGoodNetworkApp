import React from 'react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter, Route } from 'react-router-dom';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import WriteTaskUpload from '../WriteTaskUpload';
import { fetchTasksFromPrimaryEndpoint } from '../../../../actions/studentTasks';
import {
  downloadLocalTaskFile,
  fetchTaskUploads,
  uploadTaskFile,
} from '../../../../services/studentTaskUploadService';

vi.mock('../../../../actions/studentTasks', () => ({ fetchTasksFromPrimaryEndpoint: vi.fn() }));
vi.mock('../../../../services/studentTaskUploadService', () => ({
  fetchTaskUploads: vi.fn(),
  downloadLocalTaskFile: vi.fn(),
  uploadTaskFile: vi.fn(),
  uploadTaskLink: vi.fn(),
}));

const store = createStore(() => ({ theme: { darkMode: false }, auth: { user: { userid: 'u1' } } }));

const writeTask = { id: 't1', task_type: 'write', status: 'in_progress', subtitle: 'Essay' };
const savedUpload = {
  id: 'up1',
  kind: 'file',
  url: 'https://blob/tasks/t1/u1/essay.pdf-1',
  name: 'essay.pdf',
  size: 2048,
  uploadedAt: '2026-12-01T10:00:00.000Z',
};

const renderPage = (path = '/educationportal/tasks/upload', pageStore = store) =>
  render(
    <Provider store={pageStore}>
      <MemoryRouter initialEntries={[path]}>
        <Route
          path={['/educationportal/tasks/upload/:taskId', '/educationportal/tasks/upload']}
          component={WriteTaskUpload}
        />
      </MemoryRouter>
    </Provider>,
  );

// Let pending promise callbacks (task list, uploads) settle and re-render.
const flush = async () => {
  for (let i = 0; i < 5; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
  }
};

beforeEach(() => {
  vi.clearAllMocks();
  fetchTasksFromPrimaryEndpoint.mockResolvedValue([
    { id: 'r1', task_type: 'read', status: 'assigned', subtitle: 'Reading' },
    writeTask,
  ]);
});

describe('WriteTaskUpload – previously uploaded documents', () => {
  it('loads saved uploads for the active write task on page load (survives refresh)', async () => {
    fetchTaskUploads.mockResolvedValue([savedUpload]);
    renderPage();

    await flush();
    expect(screen.getByText('essay.pdf')).toBeInTheDocument();
    expect(fetchTaskUploads).toHaveBeenCalledWith('t1');
    expect(screen.getByLabelText('Task')).toHaveValue('t1');
    expect(screen.queryByRole('option', { name: 'Reading' })).not.toBeInTheDocument();
  });

  it('uses the task id from the URL when given', async () => {
    fetchTaskUploads.mockResolvedValue([]);
    renderPage('/educationportal/tasks/upload/abc123');

    await waitFor(() => expect(fetchTaskUploads).toHaveBeenCalledWith('abc123'));
    expect(screen.queryByLabelText('Task')).not.toBeInTheDocument();
  });

  it('shows a loading state while fetching', async () => {
    fetchTaskUploads.mockReturnValue(new Promise(() => {}));
    renderPage();
    await flush();
    expect(screen.getByText('Loading uploaded documents…')).toBeInTheDocument();
  });

  it('shows an empty state when nothing has been uploaded', async () => {
    fetchTaskUploads.mockResolvedValue([]);
    renderPage();
    await flush();
    expect(screen.getByText('No documents uploaded for this task yet.')).toBeInTheDocument();
  });

  it('shows an error with a working retry', async () => {
    fetchTaskUploads.mockRejectedValueOnce(new Error('Failed to load uploaded documents.'));
    fetchTaskUploads.mockResolvedValueOnce([savedUpload]);
    renderPage();

    await flush();
    expect(screen.getByRole('alert')).toHaveTextContent('Failed to load uploaded documents.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await flush();
    expect(screen.getByText('essay.pdf')).toBeInTheDocument();
  });

  it('shows a message when the student has no write tasks', async () => {
    fetchTasksFromPrimaryEndpoint.mockResolvedValue([]);
    renderPage();
    await flush();
    expect(screen.getByText('You have no write tasks to upload to.')).toBeInTheDocument();
    expect(fetchTaskUploads).not.toHaveBeenCalled();
  });

  it('uploads to the backend and adds the saved record to the list', async () => {
    fetchTaskUploads.mockResolvedValue([]);
    uploadTaskFile.mockResolvedValue({ ...savedUpload, id: 'up2', name: 'new.pdf' });
    renderPage();
    await flush();
    expect(screen.getByText('No documents uploaded for this task yet.')).toBeInTheDocument();

    const file = new File(['hello'], 'new.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Choose files'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Upload' }));

    await flush();
    expect(screen.getByText('new.pdf')).toBeInTheDocument();
    expect(uploadTaskFile).toHaveBeenCalledWith('t1', file, expect.any(Function));
  });
});

it('lets a development administrator preview the picker without requesting sample uploads', async () => {
  fetchTasksFromPrimaryEndpoint.mockResolvedValue([]);
  const adminStore = createStore(() => ({
    theme: { darkMode: false },
    auth: { user: { userid: 'admin', role: 'Administrator' } },
  }));
  renderPage(undefined, adminStore);
  const picker = await screen.findByLabelText('Task');
  fireEvent.change(picker, { target: { value: 'Weekly reflection' } });
  expect(picker.value).toBe('Weekly reflection');
  expect(fetchTaskUploads).not.toHaveBeenCalled();
  const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:sample');
  try {
    const file = new File(['hello'], 'preview.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Choose files'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: 'Upload' }));
    await flush();
    expect(screen.getByText('preview.pdf')).toBeInTheDocument();
    expect(createUrl).toHaveBeenCalled();
    expect(uploadTaskFile).not.toHaveBeenCalled();
    fireEvent.change(picker, { target: { value: 'Practice essay' } });
    expect(screen.queryByText('preview.pdf')).not.toBeInTheDocument();
  } finally {
    createUrl.mockRestore();
  }
});

it('downloads a locally stored submission from the refreshed task history', async () => {
  fetchTaskUploads.mockResolvedValue([{ ...savedUpload, url: 'local-task:sample' }]);
  renderPage();
  await flush();
  fireEvent.click(screen.getByText('essay.pdf'));
  expect(downloadLocalTaskFile).toHaveBeenCalledWith('t1', 'sample', 'essay.pdf');
});
