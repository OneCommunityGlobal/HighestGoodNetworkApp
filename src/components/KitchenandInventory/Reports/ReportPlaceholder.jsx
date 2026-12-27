import PropTypes from 'prop-types';
import ReportsLayout from './ReportsLayout';
import styles from './PreservationEfficiency.module.css';

export default function ReportPlaceholder({ title }) {
  return (
    <ReportsLayout isDemo={false}>
      <section className={styles.impactCard}>
        <h2 className={styles.placeholderTitle}>{title}</h2>
        <p className={styles.description}>This report is coming soon.</p>
      </section>
    </ReportsLayout>
  );
}

ReportPlaceholder.propTypes = {
  title: PropTypes.string.isRequired,
};
