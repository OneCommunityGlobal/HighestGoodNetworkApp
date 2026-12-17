import { useEffect } from 'react';
import { fetchTaskEditSuggestions } from '~/components/TaskEditSuggestions/thunks';
import { useHeaderState } from './useHeaderState';

/**
 * Custom hook to manage shared header useEffect logic.
 * Eliminates code duplication across Header.jsx, CPHeader.jsx, KIHeader.jsx, BMHeader.jsx
 *
 * @param {Object} params - Hook parameters
 * @param {Object} params.auth - Redux auth state
 * @param {Object} params.role - Redux role state
 * @param {Object} params.collapseRef - Ref to collapse element
 * @param {Object} params.toggleRef - Ref to toggle button
 * @param {boolean} params.isOpen - Current open state
 * @param {Function} params.setIsOpen - Setter for isOpen
 * @param {Object} params.stateSetters - Object with setFirstName, setProfilePic, setDisplayUserId, setIsAuthUser
 * @param {Function} params.getHeaderData - Redux action to fetch header data
 * @param {Function} params.getAllRoles - Redux action to fetch all roles
 * @param {Function} params.dispatch - Redux dispatch function
 * @param {boolean} params.includeTaskEditSuggestions - Whether to fetch task edit suggestions (default: true)
 */
export const useViewingUserStorageSync = (auth, stateSetters) => {
  const { setFirstName, setProfilePic, setDisplayUserId, setIsAuthUser } = stateSetters;
  const { user } = auth;

  // Handle storage event for viewingUser changes (cross-tab communication)
  useEffect(() => {
    const handleStorageEvent = () => {
      const sessionStorageData = JSON.parse(window.sessionStorage.getItem('viewingUser'));
      if (sessionStorageData) {
        setDisplayUserId(sessionStorageData.userId);
        setFirstName(sessionStorageData.firstName);
        setProfilePic(sessionStorageData.profilePic);
        setIsAuthUser(false);
      } else {
        setDisplayUserId(user.userid);
        setFirstName(auth.firstName);
        setProfilePic(auth.profilePic);
        setIsAuthUser(true);
      }
    };

    handleStorageEvent();
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, [
    user.userid,
    auth.firstName,
    setDisplayUserId,
    setFirstName,
    setProfilePic,
    setIsAuthUser,
    auth,
  ]);
};

export const useHeaderEffects = ({
  auth,
  role,
  collapseRef,
  toggleRef,
  isOpen,
  setIsOpen,
  stateSetters,
  getHeaderData,
  getAllRoles,
  dispatch,
  includeTaskEditSuggestions = true,
}) => {
  const { isAuthenticated, user } = auth;
  const roles = role?.roles;

  useViewingUserStorageSync(auth, stateSetters);

  // Fetch header data and task edit suggestions
  useEffect(() => {
    if (isAuthenticated) {
      getHeaderData(user.userid);
      if (
        includeTaskEditSuggestions &&
        (auth.user.role === 'Administrator' || auth.user.role === 'Owner')
      ) {
        dispatch(fetchTaskEditSuggestions());
      }
    }
  }, [
    isAuthenticated,
    includeTaskEditSuggestions,
    user.userid,
    auth.user.role,
    getHeaderData,
    dispatch,
  ]);

  // Fetch all roles on component mount
  useEffect(() => {
    if (roles?.length === 0) {
      getAllRoles();
    }
  }, [roles, getAllRoles]);

  // Handle click outside to close collapse menu
  useEffect(() => {
    const handleClickOutside = event => {
      if (!collapseRef.current) return;
      if (
        !collapseRef.current.contains(event.target) &&
        !toggleRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, setIsOpen]);
};

export const useHeaderController = (
  props,
  dispatch,
  { includeTaskEditSuggestions = true } = {},
) => {
  const { auth, role, getHeaderData, getAllRoles } = props;
  const headerState = useHeaderState(auth);

  useHeaderEffects({
    auth,
    role,
    collapseRef: headerState.collapseRef,
    toggleRef: headerState.toggleRef,
    isOpen: headerState.isOpen,
    setIsOpen: headerState.setIsOpen,
    stateSetters: {
      setFirstName: headerState.setFirstName,
      setProfilePic: headerState.setProfilePic,
      setDisplayUserId: headerState.setDisplayUserId,
      setIsAuthUser: headerState.setIsAuthUser,
    },
    getHeaderData,
    getAllRoles,
    dispatch,
    includeTaskEditSuggestions,
  });

  return headerState;
};
