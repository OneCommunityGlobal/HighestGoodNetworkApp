import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';

import DragAndDrop from '../DragAndDrop';

const createStore = (darkMode = false) => ({
  getState: () => ({ theme: { darkMode } }),
  subscribe: () => () => {},
  dispatch: vi.fn(),
});

const renderComponent = ({ darkMode = false, updateUploadedFiles = vi.fn() } = {}) => {
  render(
    <Provider store={createStore(darkMode)}>
      <DragAndDrop updateUploadedFiles={updateUploadedFiles} />
    </Provider>,
  );

  return updateUploadedFiles;
};

const createFiles = (...names) =>
  names.map(name => new File(['file contents'], name, { type: 'image/jpeg' }));

describe('DragAndDrop', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the upload area and accepts image files', () => {
    renderComponent();
    fireEvent.submit(screen.getByLabelText('File upload area'));

    expect(screen.getByLabelText('File upload area')).toBeInTheDocument();
    expect(screen.getByLabelText('Upload image files')).toHaveAttribute(
      'accept',
      'image/png, image/jpeg, image/jpg',
    );
    expect(screen.getByText('Drag and drop your picture here or')).toBeInTheDocument();
    expect(screen.getByText('Accepted: PNG, JPG, JPEG (max 5MB)')).toBeInTheDocument();
    expect(screen.queryByLabelText('Active drag and drop area')).not.toBeInTheDocument();
  });

  it('applies the dark-mode styling from the Redux state', () => {
    renderComponent({ darkMode: true });

    expect(screen.getByRole('button', { name: 'Browse files to upload' })).toHaveStyle({
      color: '#0dcaf0',
    });
  });

  it('opens the file picker from clicks and keyboard activation', () => {
    renderComponent();
    const input = screen.getByLabelText('Upload image files');
    const click = vi.spyOn(input, 'click');
    const uploadArea = screen.getByRole('button', {
      name: 'Upload image files by clicking or dragging',
    });
    const browseLink = screen.getByRole('button', { name: 'Browse files to upload' });

    fireEvent.click(uploadArea);
    fireEvent.click(browseLink);
    fireEvent.keyDown(uploadArea, { key: 'Enter' });
    fireEvent.keyDown(uploadArea, { key: ' ' });
    fireEvent.keyDown(browseLink, { key: 'Enter' });
    fireEvent.keyDown(browseLink, { key: ' ' });
    fireEvent.keyDown(uploadArea, { key: 'Tab' });

    expect(click).toHaveBeenCalledTimes(6);
  });

  it('passes selected files to the callback and ignores an empty selection', () => {
    const updateUploadedFiles = vi.fn();
    renderComponent({ updateUploadedFiles });
    const input = screen.getByLabelText('Upload image files');
    const files = createFiles('one.jpg', 'two.png');

    fireEvent.change(input, { target: { files } });
    fireEvent.change(input, { target: { files: [] } });

    expect(updateUploadedFiles).toHaveBeenCalledTimes(1);
    expect(updateUploadedFiles).toHaveBeenCalledWith(files);
    expect(input).toHaveValue('');
  });

  it('activates and clears the drop overlay as the pointer enters and leaves', () => {
    renderComponent();
    const uploadArea = screen.getByLabelText('File upload area');

    fireEvent.dragEnter(uploadArea);
    expect(screen.getByLabelText('Active drag and drop area')).toBeInTheDocument();

    const dropArea = screen.getByLabelText('Active drag and drop area');
    fireEvent.dragOver(dropArea);
    fireEvent.dragLeave(dropArea);
    expect(screen.getByLabelText('Active drag and drop area')).toBeInTheDocument();
    fireEvent.dragLeave(dropArea);

    expect(screen.queryByLabelText('Active drag and drop area')).not.toBeInTheDocument();
  });

  it('passes dropped files to the callback and resets the overlay', () => {
    const updateUploadedFiles = vi.fn();
    renderComponent({ updateUploadedFiles });
    const uploadArea = screen.getByLabelText('File upload area');
    const files = createFiles('dropped.jpg');

    fireEvent.dragEnter(uploadArea);
    fireEvent.drop(screen.getByLabelText('Active drag and drop area'), {
      dataTransfer: { files },
    });

    expect(updateUploadedFiles).toHaveBeenCalledWith(files);
    expect(screen.queryByLabelText('Active drag and drop area')).not.toBeInTheDocument();
  });

  it('clears the overlay without calling back when no files are dropped', () => {
    const updateUploadedFiles = vi.fn();
    renderComponent({ updateUploadedFiles });
    const uploadArea = screen.getByLabelText('File upload area');

    fireEvent.dragEnter(uploadArea);
    fireEvent.drop(screen.getByLabelText('Active drag and drop area'), {
      dataTransfer: { files: [] },
    });

    expect(updateUploadedFiles).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Active drag and drop area')).not.toBeInTheDocument();
  });
});
