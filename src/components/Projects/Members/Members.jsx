/*********************************************************************************
 * Component: MEMBERS
 * Author: Henry Ng - 01/25/20
 * Display members of the project
 ********************************************************************************/
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { NavItem } from 'reactstrap';
import { connect, useSelector } from 'react-redux';
import {
  fetchAllMembers,
  findProjectMembers,
  getAllUserProfiles,
  assignProject,
 foundUsers } from '~/actions/projectMembers';
 
import Member from './Member';
import FoundUser from './FoundUser';
import styles from './members.module.css';
import hasPermission from '~/utils/permissions';
import { boxStyle, boxStyleDark } from '~/styles';
import ToggleSwitch from '~/components/UserProfile/UserProfileEdit/ToggleSwitch';
import Loading from '~/components/common/Loading';
import { getProjectDetail } from '~/actions/project';
import { toast } from 'react-toastify';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import PropTypes from 'prop-types';

import { permissions } from '../../../utils/constants';
const Members = props => {
  const darkMode = props.state.theme.darkMode;
  const projectId = props.match.params.projectId;
  const [showFindUserList, setShowFindUserList] = useState(false);
  const [membersList, setMembersList] = useState(props.state.projectMembers.members);
  // One local status filter drives both tables without clearing search state.
  const [showActiveMembersOnly, setShowActiveMembersOnly] = useState(true);
  const [filterMode, setFilterMode] = useState("find");
  const [searchText, setSearchText] = useState('');

  const [isLoading, setIsLoading] = useState(true);

  const membersScrollRef = useRef(null);
  const searchScrollRef = useRef(null);
  const [allProfiles, setAllProfiles] = useState([]);
  const [profilesLoading, setProfilesLoading] = useState(true);

  useEffect(() => {
    axios.get(ENDPOINTS.USER_PROFILES)
      .then(response => {
        setAllProfiles(response.data || []);
      })
      .catch(() => {
        setAllProfiles([]);
      })
      .finally(() => setProfilesLoading(false));
  }, []);

  // Use the full membership list so search controls stay in sync regardless of the active filter.
  const memberIds = useMemo(
    () => new Set(props.state.projectMembers.members.map(member => member._id)),
    [props.state.projectMembers.members],
  );

  const filteredUsers = filterMode === 'all' || searchText.trim()
    ? allProfiles
        .filter(user => !showActiveMembersOnly || user.isActive === true)
        .filter(user => {
          const search = searchText.trim().toLowerCase();
          return filterMode === 'all' || (
            (user.firstName && user.firstName.toLowerCase().includes(search)) ||
            (user.lastName && user.lastName.toLowerCase().includes(search)) ||
            (user.email && user.email.toLowerCase().includes(search))
          );
        })
        .map(user => ({
          fullName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          assigned: memberIds.has(user._id),
          isActive: user.isActive,
          _id: user._id,
        }))
        .filter(user => !!user.email)
    : [];

  useEffect(() => {
    // Measure the real header height, including wrapped labels, without splitting the table.
    const observers = [membersScrollRef, searchScrollRef].map(ref => {
      const container = ref.current;
      const header = container?.querySelector('thead');
      if (!header) return null;
      const updateHeaderHeight = () => {
        const { height } = header.getBoundingClientRect();
        if (height > 0) container.style.setProperty('--member-header-height', `${height}px`);
      };
      updateHeaderHeight();
      if (typeof ResizeObserver === 'undefined') return null;
      const observer = new ResizeObserver(updateHeaderHeight);
      observer.observe(header);
      return observer;
    });
    return () => observers.forEach(observer => observer?.disconnect());
  }, [isLoading, showFindUserList, filteredUsers.length]);

  const canAssignProjectToUsers = props.hasPermission(permissions.assignProjectToUsers);
  const canUnassignUserInProject = props.hasPermission(permissions.unassignUserInProject);
  const [, setAllProjectMembers] = useState([]); 
  const [isValid, setIsValid] = useState(true);

  const projectName = useSelector(state => state.projectById?.projectName || '');

  useEffect(() => {
    const fetchMembers = async () => {
      setIsLoading(true);
      setMembersList([]);
      await props.fetchAllMembers(projectId);
      props.getProjectDetail(projectId);
      setIsLoading(false);
    };
    fetchMembers();
  }, [projectId]);

  const assignAll = async () => {
    // Assign only visible results; full membership IDs still exclude hidden existing members.
    const allUsers = filteredUsers.filter(user => !memberIds.has(user._id));

    // Wait for all members to be assigned
    await Promise.all(
      allUsers.map(user =>
        props.assignProject(projectId, user._id, 'Assign', user.firstName, user.lastName, user.isActive),
      ),
    );

    props.fetchAllMembers(projectId);
  };

  useEffect(() => {
    if (!isLoading) {
      setMembersList(props.state.projectMembers.members);
    }
  }, [props.state.projectMembers.members, isLoading]);

  // avoid re-filtering the netire list on every render
  const displayedMembers = useMemo(
    () => (showActiveMembersOnly ? membersList?.filter(member => member.isActive === true) : membersList),
    [membersList, showActiveMembersOnly]
  );

  const handleToggle = () => {
    // Both lists are already loaded; toggling needs no request or search reset.
    setShowActiveMembersOnly(prevState => !prevState);
  };


  // Waits for user to finish typing before calling API
  const handleInputChange = event => {
    const currentValue = event.target.value;
    setFilterMode("find");
    setSearchText(currentValue);
    setShowFindUserList(false);
  };
  const handleFind = () => {
  const q = (searchText || '').trim();
    if (!q) {
      setShowFindUserList(false);
      return;
    }
    setIsValid(false);
    props.findProjectMembers(projectId, q);
    setTimeout(() => setIsValid(true), 0);
    setShowFindUserList(true);
    setFilterMode("find");
  };
  
useEffect(() => {
  if (props.state.projectMembers.fetching || !isValid) return;
  if (props.state.projectMembers.foundUsers.length > 0) {
    setAllProjectMembers(props.state.projectMembers.foundUsers);
  } else if (searchText.trim() !== '') {
    toast.error('No matching users found.');
  }
  setIsValid(false);
}, [
  props.state.projectMembers.foundUsers,
  props.state.projectMembers.fetching,
  isValid,
  searchText,
]);

  return (
    <React.Fragment>
      <div className={darkMode ? 'bg-oxford-blue text-light' : ''} style={{minHeight: "100%"}}>
        <div className={`${styles.pageContainer} ${darkMode ? 'bg-yinmn-blue text-light' : ''}`}>
          <nav aria-label="breadcrumb" className="w-100">
            <div
              className={`d-flex align-items-center justify-content-center breadcrumb ${darkMode ? 'bg-space-cadet' : ''}`}
              style={{
                ...darkMode ? boxStyleDark : boxStyle,
                backgroundColor: darkMode ? '' : '#E9ECEF',
                margin: '0 0 8px',
                padding: '8px 12px',
                position: 'relative',
                flexWrap: 'wrap', 
              }}
            >
            
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <NavItem tag={Link} to={`/projects/`}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={darkMode ? boxStyleDark : boxStyle}
                  >
                    <i className="fa fa-chevron-circle-left" aria-hidden="true"></i>
                  </button>
                </NavItem>
              </div>

              <div
                
                style={{
                  textAlign: 'center',
                  fontWeight: 'bold',
                  fontSize: '1.5rem',
                  wordBreak: 'break-word',
                  flexGrow: 1,
                  whiteSpace: 'normal',
                  color: darkMode ? '#ffffff' : 'inherit',
                }}
              >
                {projectName}
              </div>
            </div>

          </nav>
          {/* Keep filtering and search accessible above the bounded member list. */}
          <div className={styles.memberSection}>
            {/* Reuse the shared light palette here so labels, track and thumb match in both themes. */}
            <ToggleSwitch
              switchType="active_members"
              state={showActiveMembersOnly}
              handleUserProfile={handleToggle}
              darkMode={false}
            />
            {canAssignProjectToUsers ? (
              <div className={styles.searchControls} id="new_project">
                <div className={styles.searchLabel}>
                  {/* <span className={`input-group-text ${darkMode ? 'bg-yinmn-blue text-light' : ''}`}>Find user</span> */}
                  <span className={`input-group-text ${darkMode ? styles.searchLabelDark : ''}`}>Find user</span>
                </div>

                <input
                  // eslint-disable-next-line jsx-a11y/no-autofocus
                  autoFocus
                  type="text"
                  className={`form-control ${darkMode ? 'bg-darkmode-liblack text-light' : ''}`}
                  aria-label="Search user"
                  placeholder="Enter name to search.."
                  value={searchText}
                  onChange={handleInputChange}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleFind();
                    }
                  }}
                />
                <div className={styles.searchActions}>
                  <button
                  className={`btn ${filterMode === "find"  ? "btn-primary" : "btn-outline-primary"}`}
                  type="button"
                  disabled={!searchText.trim()}   // enabled only when there’s something to find
                  onClick={handleFind}
                  >
                    Find 
                    </button>
                    <button
                    className={`btn ${filterMode === "all"  ? "btn-primary" : "btn-outline-primary"}`}
                    type="button"
                    onClick={() => {
                      // optional “All users” button
                      props.getAllUserProfiles();
                      setShowFindUserList(true);
                      setFilterMode("all");
                    }}
                    >
                    All
                    </button>
                    <button
                    className="btn btn-outline-danger"
                    type="button"
                    onClick={() => {
                      setShowFindUserList(false);
                      props.clearFoundUsers();
                      setSearchText('');            // clear the visible input too
                    }}
                    >


                    Cancel
                  </button>
                </div>

              </div>
            ) : null}
          </div>

          <section className={styles.memberSection} aria-labelledby="existing-project-members-heading">
            <h2 id="existing-project-members-heading" className={styles.sectionHeading}>
              Existing Project Members
            </h2>
            {isLoading ? (<Loading align="center" />) : (
              <div
                className={`${styles.membersScroll} ${showFindUserList ? styles.membersScrollWithResults : ''} ${darkMode ? styles.membersScrollDark : ''}`}
                ref={membersScrollRef}
                role="region"
                aria-label="Scrollable existing project members"
              >
                <table className={`table table-bordered ${darkMode ? 'text-light' : ''}`}>
                  <thead>
                    <tr className={darkMode ? 'bg-space-cadet' : ''}>
                      <th scope="col" id="members__order">
                        #
                      </th>
                      <th scope="col" id="members__name">
                        Name
                      </th>
                      <th scope="col" id="members__delete"></th>
                      {canUnassignUserInProject ? <th scope="col" id="members__name"></th> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {displayedMembers.map((member, i) => (
                      <Member
                        index={i}
                        key={member._id ?? i}
                        projectId={projectId}
                        uid={member._id}
                        fullName={member.firstName + ' ' + member.lastName}
                        darkMode={darkMode}
                      />
                    ))}

                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Search intent controls visibility; status toggles only change the matching rows. */}
          {showFindUserList && (
            <section className={styles.memberSection} aria-labelledby="search-results-heading">
              <h2 id="search-results-heading" className={styles.sectionHeading}>
                Search Results
              </h2>
              {filteredUsers.length > 0 ? (
                <div
                  ref={searchScrollRef}
                  className={`${styles.membersScroll} ${styles.searchScroll} ${darkMode ? styles.membersScrollDark : ''}`}
                >
                  <table className={`table table-bordered ${darkMode ? 'text-light' : ''}`}>
                    <thead>
                      <tr className={darkMode ? 'bg-space-cadet' : ''}>
                        <th scope="col" id="foundUsers__order">#</th>
                        <th scope="col">Name</th>
                        <th scope="col">Email</th>
                        {canAssignProjectToUsers ? (
                          <th scope="col">
                            <span className={styles.assignAllHeader}>
                              <span>Assign</span>
                              <button
                                className="btn btn-outline-primary"
                                type="button"
                                onClick={() => assignAll()}
                                style={darkMode ? {} : boxStyle}
                              >
                                All
                              </button>
                            </span>
                          </th>
                        ) : null}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((user, i) => (
                        <FoundUser
                          index={i}
                          key={user._id}
                          projectId={projectId}
                          uid={user._id}
                          fullName={user.fullName}
                          // Assignment inserts these original fields into Redux after API success.
                          firstName={user.firstName}
                          lastName={user.lastName}
                          email={user.email}
                          assigned={user.assigned}
                          isActive={user.isActive}
                          darkMode={darkMode}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : !profilesLoading && !props.state.projectMembers.fetching ? (
                <p role="status" className="mb-0">No users found</p>
              ) : null}
            </section>
          )}
        </div>
      </div>
    </React.Fragment>
  );
};

Members.propTypes = {
  state: PropTypes.shape({
    theme: PropTypes.shape({
      darkMode: PropTypes.bool,
    }),
    projectMembers: PropTypes.shape({
      members: PropTypes.array,
      foundUsers: PropTypes.array,
    }),
  }).isRequired,
  match: PropTypes.shape({
    params: PropTypes.shape({
      projectId: PropTypes.string,
    }),
  }).isRequired,
  fetchAllMembers: PropTypes.func.isRequired,
  findProjectMembers: PropTypes.func.isRequired,
  getAllUserProfiles: PropTypes.func.isRequired,
  assignProject: PropTypes.func.isRequired,
  getProjectDetail: PropTypes.func.isRequired,
  hasPermission: PropTypes.func.isRequired,
  clearFoundUsers: PropTypes.func,
  dispatch: PropTypes.func,
};

const mapStateToProps = state => {
  return { state };
};
export default connect(mapStateToProps, {
  fetchAllMembers,
  findProjectMembers,
  getAllUserProfiles,
  assignProject,
  hasPermission,
  getProjectDetail,
  clearFoundUsers: foundUsers.bind(null, []),
})(Members);
