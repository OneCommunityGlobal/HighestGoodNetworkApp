import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import styles from './PurchaseRequestLink.module.css';

/** Visible "Purchase Request" button, styled like the Materials page buttons. */
function PurchaseRequestLink({ to, label }) {
  return (
    <div className={styles.row}>
      <Link to={to} className={styles.link}>
        {label}
      </Link>
    </div>
  );
}

PurchaseRequestLink.propTypes = {
  to: PropTypes.string.isRequired,
  label: PropTypes.string,
};

PurchaseRequestLink.defaultProps = {
  label: 'Purchase Request',
};

export default PurchaseRequestLink;
