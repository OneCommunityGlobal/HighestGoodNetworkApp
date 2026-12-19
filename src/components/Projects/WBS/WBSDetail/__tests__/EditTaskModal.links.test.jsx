import React from 'react';
import { render, fireEvent, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import '@testing-library/jest-dom/extend-expect';
import axios from 'axios';
import EditTaskModal from '../EditTask/EditTaskModal';
import { updateTask } from '~/actions/task';

vi.mock('axios');

vi.mock('~/actions/task', () => ({
  updateTask: vi.fn(),
}));

vi.mock('~/utils/permissions', () => ({
  default: vi.fn(() => () => true),
}));

vi.mock('@tinymce/tinymce-react', () => ({
  Editor: ({ value, onEditorChange }) => (
    <textarea
      aria-label="Mock Editor"
      value={value || ''}
      onChange={e => onEditorChange(e.target.value)}
    />
  ),
}));

// Child pickers are not under test here.
vi.mock('../components/TagsSearch', () => ({ default: () => <div /> }));
vi.mock('../EditTask/UserSearch', () => ({ default: () => <div /> }));

vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const mockStore = configureMockStore([thunk]);

const baseTask = {
  _id: 'task-1',
  taskName: 'Existing task',
  priority: 'Primary',
  resources: [],
  isAssigned: false,
  status: 'Started',
  hoursBest: 1,
  hoursWorst: 1,
  hoursMost: 1,
  estimatedHours: 1,
  startedDatetime: '2026-12-01T00:00:00.000Z',
  dueDatetime: '2026-12-05T00:00:00.000Z',
  category: 'Unspecified',
};

const renderModal = async task => {
  axios.get.mockResolvedValue({ data: task });
  const store = mockStore({ tasks: { error: 'none' }, theme: { darkMode: false } });
  render(
    <Provider store={store}>
      <EditTaskModal taskId="task-1" load={vi.fn()} setTask={vi.fn()} />
    </Provider>,
  );
  fireEvent.click(screen.getByText('Edit'));
  expect(await screen.findByDisplayValue('Existing task')).toBeInTheDocument();
};

describe('EditTaskModal links', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updateTask.mockImplementation(() => () => Promise.resolve());
  });

  test('removing a middle link keeps the other links', async () => {
    await renderModal({ ...baseTask, links: ['https://a.com', 'https://b.com', 'https://c.com'] });

    fireEvent.click(screen.getByLabelText('Delete link https://b.com'));

    expect(screen.getByText('https://a.com')).toBeInTheDocument();
    expect(screen.queryByText('https://b.com')).not.toBeInTheDocument();
    expect(screen.getByText('https://c.com')).toBeInTheDocument();
  });

  test('adding a link works on a task that has no links', async () => {
    await renderModal({ ...baseTask });

    fireEvent.change(screen.getByLabelText('Link Input'), {
      target: { value: 'https://new.com' },
    });
    fireEvent.click(screen.getByLabelText('Add Link'));

    expect(screen.getByText('https://new.com')).toBeInTheDocument();
    expect(screen.getByLabelText('Link Input').value).toBe('');
  });

  test('saves a typed link even if "+" was not clicked', async () => {
    await renderModal({ ...baseTask, links: ['https://a.com'] });

    fireEvent.change(screen.getByLabelText('Link Input'), {
      target: { value: '  https://typed.com  ' },
    });
    fireEvent.click(screen.getByText('Update'));

    await waitFor(() => expect(updateTask).toHaveBeenCalled());
    expect(updateTask.mock.calls[0][1].links).toEqual(['https://a.com', 'https://typed.com']);
  });

  test('Enter adds a link and duplicates are ignored', async () => {
    await renderModal({ ...baseTask, links: ['https://a.com'] });
    const input = screen.getByLabelText('Link Input');

    fireEvent.change(input, { target: { value: 'https://a.com' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    fireEvent.change(input, { target: { value: 'https://b.com' } });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(screen.getAllByText('https://a.com')).toHaveLength(1);
    expect(screen.getByText('https://b.com')).toBeInTheDocument();
    expect(input.value).toBe('');
  });

  test('clears the typed link when the modal is reopened', async () => {
    await renderModal({ ...baseTask, links: [] });

    fireEvent.change(screen.getByLabelText('Link Input'), {
      target: { value: 'https://stale.com' },
    });
    fireEvent.click(screen.getByText('Cancel'));
    // The modal header also shows the mode text "Edit"; target the button.
    fireEvent.click(screen.getByRole('button', { name: 'Edit' }));

    expect(screen.getByLabelText('Link Input').value).toBe('');
  });
});
