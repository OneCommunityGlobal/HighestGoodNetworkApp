import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { FaShoppingCart } from 'react-icons/fa';
import styles from './PurchaseRequestLink.module.css';

/** Visible link to a purchase request form (the cart icon now means "purchase", not Consumables). */
function PurchaseRequestLink({ to, label }) {
  return (
    <div className={styles.row}>
      <Link to={to} className={styles.link}>
        <FaShoppingCart aria-hidden="true" className={styles.icon} />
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
