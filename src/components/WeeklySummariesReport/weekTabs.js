import moment from 'moment';
import 'moment-timezone';

// Week tabs shared by the full report and the bio view
export const navItems = ['This Week', 'Last Week', 'Week Before Last', 'Three Weeks Ago'];

export const getWeekDates = () => {
  return Array.from({ length: 4 }).map((_, index) => ({
    fromDate: moment()
      .tz('America/Los_Angeles')
      .startOf('week')
      .subtract(index, 'week')
      .format('MMM-DD-YY'),
    toDate: moment()
      .tz('America/Los_Angeles')
      .endOf('week')
      .subtract(index, 'week')
      .format('MMM-DD-YY'),
  }));
};
