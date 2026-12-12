import React, { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { fetchTaskEditSuggestions } from '~/components/TaskEditSuggestions/thunks';
import { useHeaderEffects } from '../useHeaderEffects';

vi.mock('~/components/TaskEditSuggestions/thunks', () => ({
  fetchTaskEditSuggestions: vi.fn(() => ({ type: 'FETCH_TASK_EDIT_SUGGESTIONS' })),
}));

function EffectsProbe(props) {
  const collapseRef = useRef(null);
  const toggleRef = useRef(null);

  useHeaderEffects({
    ...props,
    collapseRef,
    toggleRef,
  });

  return (
    <div>
      <button type="button" ref={toggleRef} data-testid="toggle-btn">
        Toggle
      </button>
      <div ref={collapseRef} data-testid="collapse-area">
        Menu
      </div>
      <div data-testid="outside-area">Outside</div>
    </div>
  );
}

describe('useHeaderEffects', () => {
  const createProps = (overrides = {}) => ({
    auth: {
      isAuthenticated: true,
      user: { userid: 'u-1', role: 'Administrator' },
      firstName: 'Ada',
      profilePic: '/ada.png',
    },
    role: { roles: [] },
    isOpen: false,
    setIsOpen: vi.fn(),
    stateSetters: {
      setFirstName: vi.fn(),
      setProfilePic: vi.fn(),
      setDisplayUserId: vi.fn(),
      setIsAuthUser: vi.fn(),
    },
    getHeaderData: vi.fn(),
    getAllRoles: vi.fn(),
    dispatch: vi.fn(),
    includeTaskEditSuggestions: true,
    ...overrides,
  });

  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  it('hydrates auth user, fetches header data, task suggestions, and roles on mount', () => {
    const props = createProps();
    render(<EffectsProbe {...props} />);

    expect(props.stateSetters.setDisplayUserId).toHaveBeenCalledWith('u-1');
    expect(props.stateSetters.setFirstName).toHaveBeenCalledWith('Ada');
    expect(props.stateSetters.setProfilePic).toHaveBeenCalledWith('/ada.png');
    expect(props.stateSetters.setIsAuthUser).toHaveBeenCalledWith(true);
    expect(props.getHeaderData).toHaveBeenCalledWith('u-1');
    expect(fetchTaskEditSuggestions).toHaveBeenCalledTimes(1);
    expect(props.dispatch).toHaveBeenCalledWith({ type: 'FETCH_TASK_EDIT_SUGGESTIONS' });
    expect(props.getAllRoles).toHaveBeenCalledTimes(1);
  });

  it('updates header state from sessionStorage viewingUser on storage event', () => {
    const props = createProps({
      role: { roles: ['Volunteer'] },
      includeTaskEditSuggestions: false,
    });
    render(<EffectsProbe {...props} />);

    expect(props.getAllRoles).not.toHaveBeenCalled();
    expect(fetchTaskEditSuggestions).not.toHaveBeenCalled();

    window.sessionStorage.setItem(
      'viewingUser',
      JSON.stringify({
        userId: 'u-99',
        firstName: 'Grace',
        profilePic: '/grace.png',
      }),
    );
    fireEvent(window, new Event('storage'));

    expect(props.stateSetters.setDisplayUserId).toHaveBeenCalledWith('u-99');
    expect(props.stateSetters.setFirstName).toHaveBeenCalledWith('Grace');
    expect(props.stateSetters.setProfilePic).toHaveBeenCalledWith('/grace.png');
    expect(props.stateSetters.setIsAuthUser).toHaveBeenCalledWith(false);
  });

  it('closes menu only when clicking outside collapse and toggle elements while open', () => {
    const props = createProps({ isOpen: true });
    render(<EffectsProbe {...props} />);

    fireEvent.mouseDown(screen.getByTestId('collapse-area'));
    fireEvent.mouseDown(screen.getByTestId('toggle-btn'));
    expect(props.setIsOpen).not.toHaveBeenCalled();

    fireEvent.mouseDown(screen.getByTestId('outside-area'));
    expect(props.setIsOpen).toHaveBeenCalledWith(false);
  });
});
