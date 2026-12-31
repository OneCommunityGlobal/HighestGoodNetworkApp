import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { useHeaderState } from '../useHeaderState';

function HookProbe({ auth }) {
  const {
    isOpen,
    logoutPopup,
    firstName,
    profilePic,
    isAuthUser,
    displayUserId,
    canInteractWithViewingUser,
    openModal,
    toggle,
  } = useHeaderState(auth);

  return (
    <div>
      <span data-testid="state">
        {JSON.stringify({
          isOpen,
          logoutPopup,
          firstName,
          profilePic,
          isAuthUser,
          displayUserId,
          canInteractWithViewingUser,
        })}
      </span>
      <button type="button" onClick={openModal}>
        Open Modal
      </button>
      <button type="button" onClick={toggle}>
        Toggle
      </button>
    </div>
  );
}

describe('useHeaderState', () => {
  it('initializes state from auth and updates open/logout handlers', () => {
    const auth = {
      user: { userid: 'u-10', role: 'Administrator' },
      firstName: 'Ada',
      profilePic: '/ada.png',
    };

    render(<HookProbe auth={auth} />);

    expect(JSON.parse(screen.getByTestId('state').textContent)).toEqual({
      isOpen: false,
      logoutPopup: false,
      firstName: 'Ada',
      profilePic: '/ada.png',
      isAuthUser: true,
      displayUserId: 'u-10',
      canInteractWithViewingUser: true,
    });

    fireEvent.click(screen.getByText('Open Modal'));
    expect(JSON.parse(screen.getByTestId('state').textContent).logoutPopup).toBe(true);

    fireEvent.click(screen.getByText('Toggle'));
    expect(JSON.parse(screen.getByTestId('state').textContent).isOpen).toBe(true);

    fireEvent.click(screen.getByText('Toggle'));
    expect(JSON.parse(screen.getByTestId('state').textContent).isOpen).toBe(false);
  });

  it('disables viewingUser interaction for non-privileged roles', () => {
    const auth = {
      user: { userid: 'u-11', role: 'Volunteer' },
      firstName: 'Bob',
      profilePic: '',
    };

    render(<HookProbe auth={auth} />);

    expect(JSON.parse(screen.getByTestId('state').textContent).canInteractWithViewingUser).toBe(
      false,
    );
  });
});
