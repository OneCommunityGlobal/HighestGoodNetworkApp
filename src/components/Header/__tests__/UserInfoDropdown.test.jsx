import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { VIEW_PROFILE, UPDATE_PASSWORD, LOGOUT } from '~/languages/en/ui';
import UserInfoDropdown from '../UserInfoDropdown';

vi.mock('../DarkModeButton', () => ({
  __esModule: true,
  default: () => <div data-testid="mock-dark-mode-button" />,
}));

describe('UserInfoDropdown', () => {
  const baseProps = {
    firstName: 'Ada',
    displayUserId: 'user-1',
    profileRoute: '/communityportal/profile',
    userEmail: 'ada@example.com',
    darkMode: false,
    onLogout: vi.fn(),
    dropdownMenuClass: 'menu-cls',
    dropdownItemClass: 'item-cls',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders user greeting, profile/password links, dark mode toggle, and handles logout', () => {
    render(
      <MemoryRouter>
        <UserInfoDropdown {...baseProps} />
      </MemoryRouter>,
    );

    const toggle = screen.getByText(/Welcome, Ada/);
    expect(toggle).toBeInTheDocument();
    fireEvent.click(toggle);

    expect(screen.getByText('Hello Ada')).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: VIEW_PROFILE })).toHaveAttribute(
      'href',
      '/communityportal/profile/user-1',
    );
    expect(screen.getByRole('menuitem', { name: UPDATE_PASSWORD })).toHaveAttribute(
      'href',
      '/updatepassword/user-1',
    );
    expect(screen.getByTestId('mock-dark-mode-button')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('menuitem', { name: LOGOUT }));
    expect(baseProps.onLogout).toHaveBeenCalledTimes(1);
  });

  it('retains the full long username in the greeting and working user menu', () => {
    const firstName = 'AmaanWithAnUnusuallyLongUnbrokenUsernameForHeaderTesting';
    render(
      <MemoryRouter>
        <UserInfoDropdown {...baseProps} firstName={firstName} />
      </MemoryRouter>,
    );
    const greeting = screen.getByText(`Welcome, ${firstName}`);
    fireEvent.click(greeting);
    expect(screen.getByText(`Hello ${firstName}`)).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: VIEW_PROFILE })).toHaveAttribute(
      'href',
      '/communityportal/profile/user-1',
    );
    fireEvent.click(screen.getByRole('menuitem', { name: LOGOUT }));
    expect(baseProps.onLogout).toHaveBeenCalledTimes(1);
  });

  it('applies dark mode header styling when darkMode is enabled', () => {
    render(
      <MemoryRouter>
        <UserInfoDropdown {...baseProps} darkMode />
      </MemoryRouter>,
    );

    expect(screen.getByText('Hello Ada')).toHaveClass('text-custom-grey');
  });
});
