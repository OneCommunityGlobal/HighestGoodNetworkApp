import React from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { UncontrolledTooltip } from 'reactstrap';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faClipboardList, faCheck } from '@fortawesome/free-solid-svg-icons';
import styles from './CompleteQuestionnaireIndicator.module.css';

export const COMPLETE_QUESTIONNAIRE_LABEL =
  'Questionnaire completed. Click to view skills profile.';

function CompleteQuestionnaireIndicator({ id, className = '' }) {
  const targetId = `complete-questionnaire-${id}`;
  return (
    <>
      <Link
        id={targetId}
        to={`/hgn/profile/skills/${id}`}
        className={`${styles.indicator} ${className}`}
        aria-label={COMPLETE_QUESTIONNAIRE_LABEL}
        data-testid="complete-questionnaire-indicator"
      >
        <FontAwesomeIcon icon={faClipboardList} />
        <span className={styles.badge}>
          <FontAwesomeIcon icon={faCheck} />
        </span>
      </Link>
      <UncontrolledTooltip placement="top" target={targetId}>
        {COMPLETE_QUESTIONNAIRE_LABEL}
      </UncontrolledTooltip>
    </>
  );
}

CompleteQuestionnaireIndicator.propTypes = {
  id: PropTypes.string.isRequired,
  className: PropTypes.string,
};

export default CompleteQuestionnaireIndicator;
