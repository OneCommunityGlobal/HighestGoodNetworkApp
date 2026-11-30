/*********************************************************************************
 * Component: MEMBERS
 * Author: Henry Ng - 01/25/20
 * Display members of the project
 ********************************************************************************/
import React, { useState, useEffect, useMemo } from 'react';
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
  const [query, setQuery] = useState('');
  const [searchText, setSearchText] = useState('');

  const [isLoading, setIsLoading] = useState(true);

  const [allProfiles, setAllProfiles] = useState([]);

  useEffect(() => {
    axios.get(ENDPOINTS.USER_PROFILES)
      .then(response => {
        setAllProfiles(response.data || []);
      })
      .catch(() => {
        setAllProfiles([]);
      });
  }, []);

  // Use the full membership list so search controls stay in sync regardless of the active filter.
  const memberIds = useMemo(
    () => new Set(props.state.projectMembers.members.map(member => member._id)),
    [props.state.projectMembers.members],
  );

  const filteredUsers = searchText.trim()
    ? allProfiles
        .filter(user => {
          const search = searchText.trim().toLowerCase();
          return (
            (user.firstName && user.firstName.toLowerCase().includes(search)) ||
            (user.lastName && user.lastName.toLowerCase().includes(search)) ||
            (user.email && user.email.toLowerCase().includes(search))
          );
        })
        .map(user => ({
          fullName: `${user.firstName || ''} ${user.lastName || ''}`.trim(),
          email: user.email,
          assigned: memberIds.has(user._id),
          _id: user._id,
        }))
        .filter(user => !!user.email)
    : [];

  const canAssignProjectToUsers = props.hasPermission(permissions.assignProjectToUsers);
  const canUnassignUserInProject = props.hasPermission(permissions.unassignUserInProject);
  const [, setAllProjectMembers] = useState([]); 
  const [isValid, setIsValid] = useState(true);

  const projectName = useSelector(state => state.projectById?.projectName || '');

  const [filterMode, setFilterMode] = useState("find");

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
    // Search snapshots can be stale after edits; current user IDs determine bulk eligibility.
    const allUsers = props.state.projectMembers.foundUsers.filter(user => !memberIds.has(user._id));

    // Wait for all members to be assigned
    await Promise.all(
      allUsers.map(user =>
        props.assignProject(projectId, user._id, 'Assign', user.firstName, user.lastName),
      ),
    );

    props.fetchAllMembers(projectId);
  };

  useEffect(() => {
    if (!isLoading) {
      setMembersList(props.state.projectMembers.members);
    }
  }, [props.state.projectMembers.members, isLoading]);

  // ADDED: State for toggling display of active members only
  const [showActiveMembersOnly, setShowActiveMembersOnly] = useState(false);

  // avoid re-filtering the netire list on every render
  const displayedMembers = useMemo(
    () => (showActiveMembersOnly ? membersList?.filter(member => member.isActive) : membersList),
    [membersList, showActiveMembersOnly]
  );

  const handleToggle = async () => {
    setShowActiveMembersOnly(prevState => !prevState);
    await props.fetchAllMembers(projectId);
    setMembersList(props.state.projectMembers.members);
  };


  // Waits for user to finsh typing before calling API
  const handleInputChange = event => {
    const currentValue = event.target.value;
    setQuery(currentValue);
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
        <div className={`container pt-2 ${darkMode ? 'bg-yinmn-blue text-light' : ''}`}>
          <nav aria-label="breadcrumb" className="w-100">
            <div
              className={`d-flex align-items-center justify-content-center breadcrumb ${darkMode ? 'bg-space-cadet' : ''}`}
              style={{
                ...darkMode ? boxStyleDark : boxStyle,
                backgroundColor: darkMode ? '' : '#E9ECEF',
                margin: '0 0 16px',
                padding: '12px 16px',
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
                }}
              >
                {projectName}
              </div>
            </div>

          </nav>
          {/* Keep current membership and its filter above the user search. */}
          <section className={styles.memberSection} aria-labelledby="existing-project-members-heading">
            <h2 id="existing-project-members-heading" className={styles.sectionHeading}>
              Existing Project Members
            </h2>
            <ToggleSwitch
              switchType="active_members"
              state={showActiveMembersOnly}
              handleUserProfile={handleToggle}
            />

            {isLoading ? (<Loading align="center" />) : (
              <table className={`table table-bordered table-responsive-sm ${darkMode ? 'text-light' : ''}`}>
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
            )}
          </section>

          {/* Group search controls directly above their results. */}
          <section className={styles.memberSection} aria-labelledby="search-results-heading">
            <h2 id="search-results-heading" className={styles.sectionHeading}>
              Search Results
            </h2>
            {canAssignProjectToUsers ? (
              <div className="input-group" id="new_project">
                <div className="input-group-prepend">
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
                  disabled={showActiveMembersOnly}
                />
                <div className="input-group-append">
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
                      setQuery('');
                      props.clearFoundUsers();
                      setSearchText('');            // clear the visible input too
                      // clear previous suggestions in Redux (you already imported foundUsers)
                      if (props.dispatch) props.dispatch(foundUsers([]));
                    }}
                    >


                    Cancel
                  </button>
                </div>

              </div>
            ) : null}



            {showFindUserList && filteredUsers.length > 0 && (
              <table className={`table table-bordered table-responsive-sm ${darkMode ? 'text-light' : ''}`}>
                <thead>
                  <tr className={darkMode ? 'bg-space-cadet' : ''}>
                    <th scope="col" id="foundUsers__order">#</th>
                    <th scope="col">Name</th>
                    <th scope="col">Email</th>
                    {canAssignProjectToUsers ? (
                      <th scope="col">
                        Assign
                        <button
                          className="btn btn-outline-primary"
                          type="button"
                          onClick={() => assignAll()}
                          style={darkMode ? {} : boxStyle}
                        >
                          All
                          </button>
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
                      email={user.email}
                      assigned={user.assigned}
                      darkMode={darkMode}
                    />
                  ))}
                </tbody>
              </table>
            )}
          </section>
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
})(Members);