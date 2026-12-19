/*********************************************************************************
 * Component: FOUND USER
 * Author: Henry Ng - 02/08/20
 * Display users which were found
 ********************************************************************************/
import React from 'react';
import { connect } from 'react-redux';
import { assignProject } from './../../../../actions/projectMembers';
import { boxStyle } from '~/styles';

const FoundUser = props => {
  const {darkMode} = props;
  // Preserve the profile status in local membership updates; assignment does not activate users.
  return (
    <React.Fragment>
      <tr className={`members__tr ${darkMode ? 'bg-yinmn-blue' : ''}`}>
        <th scope="row">
          <div>{props.index + 1}</div>
        </th>
        <td className="foundUsers__order">
          <a href={`/userprofile/${props.uid}`}>
            {props.fullName}
          </a>
        </td>
        <td className="foundUsers__email">
          {props.email}
        </td>
        <td className="foundUsers__assign">
          {props.assigned ? (
            <button
              className="btn btn-outline-danger btn-sm"
              type="button"
              aria-label="Remove project member"
              style={darkMode ? {} : boxStyle}
              onClick={() => props.assignProject(props.projectId, props.uid, 'unAssign', props.firstName, props.lastName)}
            >
              <i className="fa fa-minus" aria-hidden="true"></i>
            </button>
          ) : (
            <button
              className="btn btn-outline-primary btn-sm"
              aria-label="Assign project member"
              type="button"
              style={darkMode ? {} : boxStyle}
              onClick={() => props.assignProject(props.projectId, props.uid, 'Assign', props.firstName, props.lastName, props.isActive)}
            >
              <i className="fa fa-plus" aria-hidden="true"></i>
            </button>
          )}
        </td>
      </tr>
    </React.Fragment>
  );
};
const mapStateToProps = state => {
  return { state };
};
export default connect(mapStateToProps, { assignProject })(FoundUser);
