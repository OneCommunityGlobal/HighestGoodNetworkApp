import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import styles from './UserManagement.module.css';
import { ENDPOINTS } from '../../../utils/URL';

function UserManagement({ darkMode }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    const fetchUsers = async () => {
      try {
        const token = localStorage.getItem('token');

        const response = await fetch(ENDPOINTS.LB_ADMIN_USERS, {
          headers: {
            Authorization: token,
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error('Failed to fetch registered users');
        }

        const result = await response.json();

        if (!Array.isArray(result.data)) {
          throw new Error('Invalid users response');
        }

        setUsers(result.data);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError('Unable to load registered users.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchUsers();

    return () => controller.abort();
  }, []);

  if (loading) {
    return (
      <div className={`${styles.emptyState} ${darkMode ? styles.darkText : ''}`}>
        Loading registered users...
      </div>
    );
  }

  if (error) {
    return <div className={`${styles.emptyState} ${darkMode ? styles.darkText : ''}`}>{error}</div>;
  }

  if (users.length === 0) {
    return (
      <div className={`${styles.emptyState} ${darkMode ? styles.darkText : ''}`}>
        No registered users found.
      </div>
    );
  }

  return (
    <div className={styles.tableWrapper}>
      <table className={`${styles.table} ${darkMode ? styles.darkTable : ''}`}>
        <thead>
          <tr className={`${styles.tableHead} ${darkMode ? styles.darkTableHead : ''}`}>
            <th>First Name</th>
            <th>Last Name</th>
            <th>Email</th>
            <th>Phone Number</th>
            <th>Registration Date</th>
          </tr>
        </thead>
        <tbody>
          {users.map(user => (
            <tr key={user._id} className={darkMode ? styles.darkRow : ''}>
              <td className={darkMode ? styles.darkCell : ''}>{user.firstName}</td>
              <td className={darkMode ? styles.darkCell : ''}>{user.lastName}</td>
              <td className={darkMode ? styles.darkCell : ''}>{user.email}</td>
              <td className={darkMode ? styles.darkCell : ''}>{user.phone}</td>
              <td className={darkMode ? styles.darkCell : ''}>
                {user.createdAt
                  ? new Date(user.createdAt).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'N/A'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

UserManagement.propTypes = {
  darkMode: PropTypes.bool,
};

export default UserManagement;
