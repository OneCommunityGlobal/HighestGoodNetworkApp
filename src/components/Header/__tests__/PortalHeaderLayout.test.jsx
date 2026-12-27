import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import { vi } from 'vitest';
import PortalHeaderLayout, {
  connectPortalHeader,
  getHeaderDropdownClasses,
} from '../PortalHeaderLayout';

vi.mock('../BellNotification', () => ({
  default: ({ userId }) => <div data-testid="bell-notification">{userId}</div>,
}));

vi.mock('../../Timer/Timer', () => ({
  default: () => <div data-testid="timer">Timer</div>,
}));

vi.mock('../../OwnerMessage/OwnerMessage', () => ({
  default: () => <div data-testid="owner-message">OwnerMessage</div>,
}));

vi.mock('../../Logout/Logout', () => ({
  default: ({ open }) => (open ? <div data-testid="logout-modal">Logout</div> : null),
}));

vi.mock('../DarkModeButton', () => ({
  default: () => <button type="button">DarkMode</button>,
}));

const mockStore = configureMockStore([]);

const createController = (overrides = {}) => ({
  isOpen: false,
  setIsOpen: vi.fn(),
  logoutPopup: false,
  setLogoutPopup: vi.fn(),
  firstName: 'Linlin',
  profilePic: '',
  displayUserId: 'user-1',
  collapseRef: { current: null },
  toggleRef: { current: null },
  openModal: vi.fn(),
  toggle: vi.fn(),
  ...overrides,
});

describe('PortalHeaderLayout', () => {
  it('computes light and dark dropdown classes', () => {
    const light = getHeaderDropdownClasses(false);
    const dark = getHeaderDropdownClasses(true);

    expect(light.fontColor).toBeTruthy();
    expect(dark.fontColor).toBeTruthy();
    expect(light.dropdownMenuClass).not.toBe(dark.dropdownMenuClass);
  });

  it('renders authenticated shell, task suggestions link, logout modal, and closes on Escape', () => {
    const controller = createController({ isOpen: true, logoutPopup: true });

    render(
      <MemoryRouter>
        <PortalHeaderLayout
          isAuthenticated
          darkMode
          controller={controller}
          profileRoute="/userprofile"
          profileVariant="circle"
          userEmail="linlin@example.com"
          navClassName="ml-auto"
          canUpdateTask
          taskEditSuggestionCount={4}
        >
          <li>Custom Nav Item</li>
        </PortalHeaderLayout>
      </MemoryRouter>,
    );

    expect(screen.getByTestId('timer')).toBeInTheDocument();
    expect(screen.getByTestId('owner-message')).toBeInTheDocument();
    expect(screen.getByTestId('logout-modal')).toBeInTheDocument();
    expect(screen.getByTestId('bell-notification')).toHaveTextContent('user-1');
    expect(screen.getByText('Custom Nav Item')).toBeInTheDocument();
    expect(screen.getByText('Task Edit Suggestion (4)')).toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(controller.setIsOpen).toHaveBeenCalledWith(false);
  });

  it('connectPortalHeader maps redux state to props', () => {
    const store = mockStore({
      auth: { isAuthenticated: true, user: { userid: 'u1' } },
      userProfile: { email: 'a@b.com' },
      taskEditSuggestions: { count: 2 },
      role: { roles: [] },
      notification: { unreadNotifications: [] },
      theme: { darkMode: true },
    });

    function Dummy({ auth, taskEditSuggestionCount, darkMode }) {
      return (
        <div>
          {auth.user.userid}-{taskEditSuggestionCount}-{String(darkMode)}
        </div>
      );
    }

    const Connected = connectPortalHeader(Dummy);
    render(
      <Provider store={store}>
        <Connected />
      </Provider>,
    );

    expect(screen.getByText('u1-2-true')).toBeInTheDocument();
  });
});
