import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';

import thunk from 'redux-thunk';
import configureMockStore from 'redux-mock-store';
import * as ownerMessageActions from '../../../actions/ownerMessageAction';
import OwnerMessage from '../OwnerMessage';
import styles from '../OwnerMessage.module.css';

// Create mock for the hasPermission utility
vi.mock('utils/permissions', () => {
  return vi.fn().mockImplementation(() => () => true);
});

describe('OwnerMessage Component', () => {
  const middlewares = [thunk];
  const mockStore = configureMockStore(middlewares);
  const baseState = {
    auth: {
      user: {
        role: 'Owner',
      },
    },
    ownerMessage: {
      message: 'Sample Message',
      standardMessage: 'Sample Standard Message',
      history: {
        data: [],
        pagination: {
          page: 1,
          totalPages: 1,
        },
      },
    },
    theme: {
      darkMode: false,
    },
  };

  function renderComponent(initialState = baseState, props = {}) {
    const store = mockStore(initialState);
    store.dispatch = vi.fn();

    render(
      <Provider store={store}>
        <OwnerMessage {...props} />
      </Provider>,
    );

    return store;
  }

  it('should render without errors', () => {
    renderComponent();

    expect(screen.getByText('Sample Message')).toBeInTheDocument();
  });

  it('should display standard message when no owner message exists', () => {
    renderComponent({
      ...baseState,
      ownerMessage: {
        ...baseState.ownerMessage,
        message: null,
      },
    });

    expect(screen.getByText('Sample Standard Message')).toBeInTheDocument();
  });

  it('should show edit and delete buttons for owner role', () => {
    renderComponent();

    expect(screen.getByTitle('Edit this header')).toBeInTheDocument();
    expect(screen.getByTitle('Click to restore header to standard message')).toBeInTheDocument();
  });

  it.each([false, true])(
    'previews, replaces and removes images in dark mode %s',
    async darkMode => {
      const updateSpy = vi
        .spyOn(ownerMessageActions, 'updateOwnerMessage')
        .mockReturnValue({ type: 'MOCK_UPDATE_OWNER_MESSAGE' });
      try {
        renderComponent({ ...baseState, theme: { darkMode } });
        fireEvent.click(screen.getByLabelText('Edit header message'));
        const textarea = screen.getByRole('textbox');
        expect(textarea).toHaveValue('Sample Message');
        const chooseImage = content =>
          fireEvent.change(screen.getByLabelText('Choose owner message image'), {
            target: { files: [new File([content], 'announcement.png', { type: 'image/png' })] },
          });

        chooseImage('first');
        const preview = await screen.findByAltText('Selected announcement preview');
        expect(preview).toHaveAttribute('src', 'data:image/png;base64,Zmlyc3Q=');
        expect(screen.getByText('New image')).toBeInTheDocument();
        expect(textarea).toHaveValue('');
        expect(textarea).toBeDisabled();
        expect(screen.getByLabelText('Choose owner message image')).toBeInTheDocument();

        chooseImage('second');
        await waitFor(() =>
          expect(preview).toHaveAttribute('src', 'data:image/png;base64,c2Vjb25k'),
        );
        fireEvent.click(screen.getByRole('button', { name: 'Remove image' }));
        expect(screen.queryByAltText('Selected announcement preview')).not.toBeInTheDocument();
        expect(textarea).toBeEnabled();
        fireEvent.change(textarea, { target: { value: 'Updated text' } });
        fireEvent.click(screen.getByRole('button', { name: 'Update', exact: true }));
        expect(updateSpy).toHaveBeenCalledWith({ newMessage: 'Updated text', isStandard: false });
      } finally {
        updateSpy.mockRestore();
      }
    },
  );

  it.each([false, true])(
    'submits selected image unchanged with isStandard=%s',
    async isStandard => {
      const updateSpy = vi
        .spyOn(ownerMessageActions, 'updateOwnerMessage')
        .mockReturnValue({ type: 'MOCK_UPDATE_OWNER_MESSAGE' });
      try {
        renderComponent();
        fireEvent.click(screen.getByLabelText('Edit header message'));
        fireEvent.change(screen.getByLabelText('Choose owner message image'), {
          target: { files: [new File(['image'], 'announcement.png', { type: 'image/png' })] },
        });
        await screen.findByAltText('Selected announcement preview');
        fireEvent.click(
          screen.getByRole('button', {
            name: isStandard ? 'Update as Standard Message' : 'Update',
            exact: true,
          }),
        );
        expect(updateSpy).toHaveBeenCalledWith({
          newMessage: 'data:image/png;base64,aW1hZ2U=',
          isStandard,
        });
      } finally {
        updateSpy.mockRestore();
      }
    },
  );

  it('previews an existing image without exposing its data URL in the textarea', () => {
    renderComponent({
      ...baseState,
      ownerMessage: { ...baseState.ownerMessage, message: 'data:image/png;base64,aW1hZ2U=' },
    });
    fireEvent.click(screen.getByLabelText('Edit header message'));
    expect(screen.getByText('Current image')).toBeInTheDocument();
    expect(screen.getByAltText('Saved announcement')).toBeInTheDocument();
    expect(screen.getByRole('textbox')).toHaveValue('');
    expect(screen.getByRole('textbox')).toBeDisabled();
    expect(screen.getByLabelText('Choose owner message image')).toBeInTheDocument();
  });

  it('does not restore a removed saved-image preview when selecting a new image and closing without saving', async () => {
    const savedImage = 'data:image/png;base64,aW1hZ2U=';
    const updateSpy = vi
      .spyOn(ownerMessageActions, 'updateOwnerMessage')
      .mockReturnValue({ type: 'MOCK_UPDATE_OWNER_MESSAGE' });
    try {
      renderComponent({
        ...baseState,
        ownerMessage: { ...baseState.ownerMessage, message: savedImage },
      });
      fireEvent.click(screen.getByLabelText('Edit header message'));
      expect(screen.getByText('Current image')).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText('Choose owner message image'), {
        target: { files: [new File(['replacement'], 'replacement.png', { type: 'image/png' })] },
      });
      await screen.findByAltText('Selected announcement preview');
      expect(screen.getByText('Replacement image')).toBeInTheDocument();
      expect(screen.getByText('Current image')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Remove image' }));
      expect(screen.queryByText('Current image')).not.toBeInTheDocument();
      expect(screen.queryByAltText('Selected announcement preview')).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveProperty('tagName', 'OUTPUT');
      expect(screen.getByRole('status')).toHaveTextContent('No new file chosen');

      fireEvent.change(screen.getByLabelText('Choose owner message image'), {
        target: { files: [new File(['replacement'], 'new-image.png', { type: 'image/png' })] },
      });
      await screen.findByAltText('Selected announcement preview');
      expect(screen.getByText('New image')).toBeInTheDocument();
      expect(screen.queryByText('Current image')).not.toBeInTheDocument();
      expect(screen.queryByText('Replacement image')).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toHaveTextContent('new-image.png');

      fireEvent.click(screen.getByLabelText('Close'));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(updateSpy).not.toHaveBeenCalled();
      expect(screen.getByAltText('')).toHaveAttribute('src', savedImage);

      fireEvent.click(screen.getByLabelText('Edit header message'));
      expect(screen.getByText('Current image')).toBeInTheDocument();
      expect(screen.getByAltText('Saved announcement')).toHaveAttribute('src', savedImage);
    } finally {
      updateSpy.mockRestore();
    }
  });

  it.each([false, true])('preserves X reset confirmation in dark mode %s', async darkMode => {
    const deleteSpy = vi
      .spyOn(ownerMessageActions, 'deleteOwnerMessage')
      .mockReturnValue({ type: 'MOCK_DELETE_OWNER_MESSAGE' });
    try {
      const view = renderComponent({ ...baseState, theme: { darkMode } });
      fireEvent.click(screen.getByLabelText('Delete header message'));
      expect(screen.getByText('Do you really want to delete the message?')).toBeInTheDocument();
      expect(deleteSpy).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true }));
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      expect(deleteSpy).not.toHaveBeenCalled();
      fireEvent.click(screen.getByLabelText('Delete header message'));
      view.dispatch.mockReturnValue({ status: 200 });
      fireEvent.click(screen.getByRole('button', { name: 'Delete', exact: true }));
      await waitFor(() => expect(deleteSpy).toHaveBeenCalledTimes(1));
    } finally {
      deleteSpy.mockRestore();
    }
  });

  it('keeps history thumbnails separate from the responsive header image', async () => {
    const image = 'data:image/png;base64,aW1hZ2U=';
    renderComponent({
      ...baseState,
      ownerMessage: {
        ...baseState.ownerMessage,
        message: image,
        history: {
          data: [
            {
              createdAt: '2026-01-01T00:00:00Z',
              oldMessage: image,
              newMessage: image,
              action: 'Update',
              requestorName: 'Test',
            },
          ],
        },
      },
    });
    const banner = screen.getByAltText('');
    expect(banner).toHaveAttribute('src', image);
    fireEvent.click(screen.getByRole('button', { name: 'View owner message edit history' }));
    const historyImages = within(screen.getByRole('dialog')).getAllByAltText('');
    expect(historyImages).toHaveLength(2);
    historyImages.forEach(img => {
      expect(img).toHaveClass(styles.historyMessageImg);
      expect(img).not.toHaveClass(styles.ownerMessageImg);
    });
    fireEvent.click(within(screen.getByRole('dialog')).getByLabelText('Close'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(banner).toHaveAttribute('src', image);
  });

  it('fetches owner message and history on mount by default, but skips message fetch when skipMessageFetch is true', async () => {
    const getMessageSpy = vi
      .spyOn(ownerMessageActions, 'getOwnerMessage')
      .mockReturnValue({ type: 'MOCK_GET_OWNER_MESSAGE' });
    const getHistorySpy = vi
      .spyOn(ownerMessageActions, 'getOwnerMessageHistory')
      .mockReturnValue({ type: 'MOCK_GET_OWNER_MESSAGE_HISTORY' });

    try {
      renderComponent();

      await waitFor(() => {
        expect(getMessageSpy).toHaveBeenCalledTimes(1);
        expect(getHistorySpy).toHaveBeenCalledTimes(1);
      });

      getMessageSpy.mockClear();
      getHistorySpy.mockClear();

      renderComponent(baseState, { skipMessageFetch: true });

      await waitFor(() => {
        expect(getHistorySpy).toHaveBeenCalledTimes(1);
      });
      expect(getMessageSpy).not.toHaveBeenCalled();
    } finally {
      getMessageSpy.mockRestore();
      getHistorySpy.mockRestore();
    }
  });
});
