import { fireEvent, screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import axios from 'axios';
import { vi } from 'vitest';
import { ENDPOINTS } from '~/utils/URL';
import TotalPeopleReport from '../TotalPeopleReport';
import {
  getBars,
  getLine,
  localDate,
  muteNextError,
  renderReport,
  settle,
  setUpReportTests,
  timeEntry,
  waitForReport,
} from './totalReportTestUtils';

const amy = { _id: 'amy-id', firstName: 'Amy', lastName: 'Young' };
const ben = { _id: 'ben-id', firstName: 'Ben', lastName: 'Clark' };
const zoe = { _id: 'zoe-id', firstName: 'Zoe', lastName: 'Adams' };
const notOnTheList = { _id: 'other-id' };

const january = { startDate: localDate(2024, 1, 1), endDate: localDate(2024, 1, 31) };
const february = { startDate: localDate(2024, 2, 1), endDate: localDate(2024, 2, 29) };
const firstQuarter = { startDate: localDate(2024, 1, 1), endDate: localDate(2024, 3, 31) };
const twoYears = { startDate: localDate(2023, 1, 1), endDate: localDate(2024, 12, 31) };

const loadingText = /report is being generated/i;
const graphNote = 'Graphs are shown only if the selected date range is greater than one month.';

const logged = (person, dateOfWork, hours, minutes = 0, isTangible = true) =>
  timeEntry({ personId: person._id, dateOfWork, hours, minutes, isTangible });

const answerWith = (...entries) => axios.post.mockResolvedValue({ data: entries });

const renderPeopleReport = props =>
  renderReport(TotalPeopleReport, {
    ...january,
    userProfiles: [zoe, ben, amy],
    darkMode: false,
    ...props,
  });

const waitForPeopleReport = () => waitForReport('Total People Report');

const expectTotals = (members, tangibleHours) => {
  expect(getLine(`${members}members have contributed more than 10 hours.`)).toBeInTheDocument();
  expect(getLine(`${tangibleHours}hours of tangible time have been logged.`)).toBeInTheDocument();
};

const openDetails = () => fireEvent.click(screen.getByRole('button', { name: 'Show Details' }));

describe('TotalPeopleReport', () => {
  setUpReportTests();

  describe('loading the time entries', () => {
    it('shows the loading message until the time entries arrive', async () => {
      let sendAnswer;
      axios.post.mockReturnValue(
        new Promise(resolve => {
          sendAnswer = resolve;
        }),
      );
      renderPeopleReport();
      await settle();

      expect(screen.getByText(loadingText)).toBeInTheDocument();
      expect(screen.queryByText('Total People Report')).not.toBeInTheDocument();

      sendAnswer({ data: [logged(amy, '2024-01-05', 12)] });
      await waitForPeopleReport();

      expectTotals(1, '12.00');
      expect(screen.queryByText(loadingText)).not.toBeInTheDocument();
    });

    it('asks for the entries of everyone on the list in the chosen period', async () => {
      answerWith(logged(amy, '2024-01-05', 12));
      // The page sends the end date with the time of day
      renderPeopleReport({ endDate: localDate(2024, 1, 31, 23) });
      await waitForPeopleReport();

      expectTotals(1, '12.00');
      expect(axios.post).toHaveBeenCalledTimes(1);
      expect(axios.post).toHaveBeenCalledWith(
        ENDPOINTS.TIME_ENTRIES_REPORTS,
        { users: ['zoe-id', 'ben-id', 'amy-id'], fromDate: '2024-01-01', toDate: '2024-01-31' },
        { signal: expect.any(AbortSignal) },
      );
    });

    it.each([
      ['missing', undefined],
      ['empty', []],
    ])('waits while the list of people is %s', async (_, userProfiles) => {
      answerWith(logged(amy, '2024-01-05', 12));
      const { changeProps } = renderPeopleReport({ userProfiles });
      await settle();

      expect(screen.getByText(loadingText)).toBeInTheDocument();
      expect(axios.post).not.toHaveBeenCalled();

      changeProps({ userProfiles: [amy] });
      await waitForPeopleReport();

      expectTotals(1, '12.00');
      expect(axios.post).toHaveBeenCalledTimes(1);
    });

    it('cancels the old request and asks again when the period changes', async () => {
      axios.post
        .mockReturnValueOnce(new Promise(() => {}))
        .mockResolvedValueOnce({ data: [logged(ben, '2024-02-05', 11)] });
      const { changeProps } = renderPeopleReport();
      const { signal } = axios.post.mock.calls[0][2];
      expect(signal.aborted).toBe(false);

      changeProps(february);

      expect(signal.aborted).toBe(true);
      expect(axios.post).toHaveBeenCalledTimes(2);
      expect(axios.post.mock.calls[1][1]).toMatchObject({
        fromDate: '2024-02-01',
        toDate: '2024-02-29',
      });
      expect(axios.post.mock.calls[1][2].signal.aborted).toBe(false);
      await waitForPeopleReport();
      expectTotals(1, '11.00');
    });

    it('cancels the request when the report is closed', () => {
      axios.post.mockReturnValue(new Promise(() => {}));
      const { unmount } = renderPeopleReport();
      const { signal } = axios.post.mock.calls[0][2];
      expect(signal.aborted).toBe(false);

      unmount();

      expect(signal.aborted).toBe(true);
    });

    it('uses the saved entries when the same period is opened again', async () => {
      answerWith(logged(amy, '2024-01-05', 12));
      const { unmount } = renderPeopleReport();
      await waitForPeopleReport();
      unmount();

      renderPeopleReport();
      await waitForPeopleReport();

      expectTotals(1, '12.00');
      expect(axios.post).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['start', { startDate: localDate(2024, 1, 2) }],
      ['end', { endDate: localDate(2024, 1, 30) }],
    ])('asks the server again when only the %s date changes', async (_, newDate) => {
      answerWith(logged(amy, '2024-01-05', 12));
      const { changeProps } = renderPeopleReport();
      await waitForPeopleReport();

      answerWith(logged(ben, '2024-01-06', 11));
      changeProps(newDate);
      expect(screen.getByText(loadingText)).toBeInTheDocument();
      await waitForPeopleReport();

      expectTotals(1, '11.00');
      expect(axios.post).toHaveBeenCalledTimes(2);
    });

    it('still shows the report when the browser cannot save the entries', async () => {
      localStorage.setItem.mockImplementationOnce(() => {
        throw new Error('Storage is full');
      });
      answerWith(logged(amy, '2024-01-05', 12));
      renderPeopleReport();
      muteNextError();
      await waitForPeopleReport();

      expect(localStorage.setItem).toHaveBeenCalledTimes(1);
      expectTotals(1, '12.00');
    });

    it('logs a failed request, closes the loading message and saves nothing', async () => {
      const error = new Error('Network Error');
      axios.post.mockRejectedValueOnce(error);
      const { unmount } = renderPeopleReport();
      const logError = muteNextError();
      await waitForElementToBeRemoved(() => screen.queryByText(loadingText));

      expect(logError).toHaveBeenCalledWith('TotalPeopleReport API Error:', error);
      unmount();

      answerWith(logged(amy, '2024-01-05', 12));
      renderPeopleReport();
      await waitForPeopleReport();

      expectTotals(1, '12.00');
    });

    it('does not ask the server when the report address is missing', async () => {
      const address = vi.spyOn(ENDPOINTS, 'TIME_ENTRIES_REPORTS', 'get').mockReturnValue('');
      renderPeopleReport();
      // The report has already read the address, so it can be put back
      address.mockRestore();
      await waitForPeopleReport();

      expect(axios.post).not.toHaveBeenCalled();
    });
  });

  describe('totals', () => {
    it('shows the chosen period', async () => {
      answerWith();
      renderPeopleReport({ startDate: localDate(2024, 1, 5), endDate: localDate(2024, 1, 9, 23) });
      await waitForPeopleReport();

      expect(screen.getByText('In the period from 01/05/2024 to 01/09/2024:')).toBeInTheDocument();
    });

    it('counts only people with 10 hours or more and adds up their hours and minutes', async () => {
      // Zoe has exactly 10 hours, Ben only 9 hours and 59 minutes
      answerWith(
        logged(zoe, '2024-01-02', 5, 50),
        logged(zoe, '2024-01-03', 3, 50),
        logged(zoe, '2024-01-04', 0, 20),
        logged(ben, '2024-01-04', 5, 40),
        logged(ben, '2024-01-05', 3, 40),
        logged(ben, '2024-01-06', 0, 39),
        logged(amy, '2024-01-05', 12, 40),
      );
      renderPeopleReport();
      await waitForPeopleReport();

      expectTotals(2, '22.67');
    });

    it('counts intangible time toward the 10 hours but not as tangible time', async () => {
      answerWith(
        logged(amy, '2024-01-05', 8, 20),
        logged(amy, '2024-01-06', 4, 0, false),
        logged(zoe, '2024-01-07', 11, 0, false),
      );
      renderPeopleReport();
      await waitForPeopleReport();

      expectTotals(2, '8.33');
    });

    it('leaves out time from people who are not on the list', async () => {
      answerWith(logged(notOnTheList, '2024-01-05', 20), logged(amy, '2024-01-05', 12));
      renderPeopleReport();
      await waitForPeopleReport();

      expectTotals(1, '12.00');
    });

    it('shows zeros and no details button when nobody reached 10 hours', async () => {
      answerWith(logged(amy, '2024-01-05', 9));
      renderPeopleReport();
      await waitForPeopleReport();

      expectTotals(0, '0.00');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('shows zeros when the new period has no entries', async () => {
      answerWith(logged(amy, '2024-01-05', 12));
      const { changeProps } = renderPeopleReport();
      await waitForPeopleReport();
      expectTotals(1, '12.00');

      answerWith();
      changeProps(february);
      await waitForPeopleReport();

      expect(screen.getByText('In the period from 02/01/2024 to 02/29/2024:')).toBeInTheDocument();
      expectTotals(0, '0.00');
    });
  });

  describe('details table', () => {
    it('opens and closes with the details button', async () => {
      answerWith(logged(amy, '2024-01-05', 12));
      renderPeopleReport();
      await waitForPeopleReport();

      expectTotals(1, '12.00');
      expect(screen.queryByRole('table')).not.toBeInTheDocument();

      expect(screen.getByText(/^Click this button to show or hide the list/)).toBeInTheDocument();
      openDetails();
      expect(screen.getByRole('table')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: 'Hide Details' }));
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Show Details' })).toBeInTheDocument();
    });

    it('lists people with tangible time by first name and links to them', async () => {
      answerWith(
        logged(zoe, '2024-01-02', 0, 30),
        logged(zoe, '2024-01-02', 10, 0, false),
        logged(ben, '2024-01-03', 15, 0, false),
        logged(amy, '2024-01-04', 12),
      );
      // Small letters do not change the order
      renderPeopleReport({ userProfiles: [zoe, ben, { ...amy, firstName: 'amy' }] });
      await waitForPeopleReport();
      openDetails();

      const headings = screen.getAllByRole('columnheader').map(heading => heading.textContent);
      expect(headings).toEqual(['#', 'Person Name', 'Total Logged Tangible Time (Hrs)']);
      const [, ...rows] = screen.getAllByRole('row');
      expect(rows.map(row => row.textContent)).toEqual(['1amy Young12.00', '2Zoe Adams0.50']);
      const links = screen.getAllByRole('link').map(link => link.getAttribute('href'));
      expect(links).toEqual(['/userProfile/amy-id', '/userProfile/zoe-id']);
    });

    it('updates the open table when the period changes', async () => {
      answerWith(logged(amy, '2024-01-05', 12));
      const { changeProps } = renderPeopleReport();
      await waitForPeopleReport();
      openDetails();

      answerWith(logged(ben, '2024-02-05', 11));
      changeProps(february);
      await waitForPeopleReport();

      const names = screen.getAllByRole('link').map(link => link.textContent);
      expect(names).toEqual(['Ben Clark']);
    });
  });

  describe('graphs', () => {
    it.each([
      ['31 days', localDate(2024, 1, 1), localDate(2024, 2, 1)],
      ['three weeks around New Year', localDate(2023, 12, 20), localDate(2024, 1, 10)],
    ])('shows a note instead of a graph for %s', async (_, startDate, endDate) => {
      answerWith(logged(amy, '2024-01-05', 12));
      renderPeopleReport({ startDate, endDate });
      await waitForPeopleReport();

      expectTotals(1, '12.00');
      expect(screen.getByText(graphNote)).toBeInTheDocument();
      expect(getBars('month')).toBeNull();
      expect(getBars('year')).toBeNull();
    });

    it('shows how many people reached 10 hours in each month', async () => {
      // Ben has 15 hours in all, but never 10 in one month
      // The entries are out of order on purpose
      answerWith(
        logged(amy, '2024-02-13', 11),
        logged(zoe, '2024-01-10', 10),
        logged(amy, '2024-01-11', 12),
        logged(ben, '2024-01-12', 6),
        logged(ben, '2024-02-12', 6),
        logged(ben, '2024-03-14', 3),
      );
      renderPeopleReport(firstQuarter);
      await waitForPeopleReport();

      expectTotals(3, '48.00');
      expect(getBars('month')).toEqual(['2024-01: 2', '2024-02: 1', '2024-03: 0']);
      expect(getBars('year')).toBeNull();
      expect(screen.queryByText(graphNote)).not.toBeInTheDocument();
    });

    it('adds the year graph when the period runs into the next year', async () => {
      // In 2023 Zoe has 11 hours, but never 10 in one month
      answerWith(
        logged(zoe, '2023-11-30', 6),
        logged(zoe, '2023-12-11', 5),
        logged(amy, '2023-12-12', 7),
        logged(amy, '2023-12-13', 5),
        logged(zoe, '2024-01-01', 10, 0, false),
        logged(notOnTheList, '2023-11-30', 20),
      );
      renderPeopleReport({ startDate: localDate(2023, 11, 30), endDate: localDate(2024, 1, 30) });
      await waitForPeopleReport();

      expect(getBars('month')).toEqual(['2023-11: 0', '2023-12: 1', '2024-01: 1']);
      expect(getBars('year')).toEqual(['2023: 2', '2024: 1']);
    });

    it('leaves a year out of the year graph when nobody reached 10 hours', async () => {
      answerWith(logged(amy, '2023-01-05', 12), logged(amy, '2024-01-05', 9));
      renderPeopleReport(twoYears);
      await waitForPeopleReport();

      expect(getBars('year')).toEqual(['2023: 1']);
    });

    // The app counts a month as 31 days and twelve months as 372 days
    it.each([
      [
        'shows',
        '372 days',
        localDate(2024, 1, 8),
        // The months without entries are not checked
        expect.arrayContaining(['2023-01: 1', '2024-01: 1']),
      ],
      ['hides', '373 days', localDate(2024, 1, 9), null],
    ])('%s the month graph for a period of %s', async (_, _days, endDate, monthBars) => {
      answerWith(logged(amy, '2023-01-05', 12), logged(amy, '2024-01-05', 12));
      renderPeopleReport({ startDate: localDate(2023, 1, 1), endDate });
      await waitForPeopleReport();

      expect(getBars('month')).toEqual(monthBars);
      expect(getBars('year')).toEqual(['2023: 1', '2024: 1']);
    });

    it('shows no graph and no note when a long period has no entries', async () => {
      answerWith();
      renderPeopleReport({ startDate: localDate(2023, 12, 1), endDate: localDate(2024, 3, 31) });
      await waitForPeopleReport();

      expectTotals(0, '0.00');
      expect(screen.queryByText(graphNote)).not.toBeInTheDocument();
      expect(getBars('month')).toBeNull();
      expect(getBars('year')).toBeNull();
    });

    it('switches between the graphs and the note when the period changes', async () => {
      answerWith(logged(amy, '2024-01-05', 12));
      const { changeProps } = renderPeopleReport(january);
      await waitForPeopleReport();
      expect(screen.getByText(graphNote)).toBeInTheDocument();

      changeProps(twoYears);
      await waitForPeopleReport();
      expect(getBars('year')).toEqual(['2024: 1']);
      expect(screen.queryByText(graphNote)).not.toBeInTheDocument();

      changeProps(firstQuarter);
      await waitForPeopleReport();
      expect(getBars('year')).toBeNull();
      expect(getBars('month')).toContain('2024-01: 1');

      changeProps(january);
      await waitForPeopleReport();
      expect(getBars('month')).toBeNull();
      expect(screen.getByText(graphNote)).toBeInTheDocument();

      changeProps({ endDate: localDate(2024, 2, 2) }); // 32 days
      await waitForPeopleReport();
      expect(getBars('month')).toContain('2024-01: 1');
      expect(screen.queryByText(graphNote)).not.toBeInTheDocument();
    });
  });

  describe('dark mode', () => {
    it('uses the dark colors when dark mode is on', async () => {
      answerWith(logged(amy, '2024-01-05', 12));
      renderPeopleReport({ darkMode: true });
      expect(screen.getByTestId('loading-spinner')).toHaveClass('text-azure');
      const title = await waitForPeopleReport();
      openDetails();

      const [head, body] = screen.getAllByRole('rowgroup');
      expect(title).toHaveClass('text-azure');
      // eslint-disable-next-line testing-library/no-node-access
      expect(title.parentElement).toHaveClass('bg-yinmn-blue', 'text-light');
      expect(head).toHaveClass('bg-space-cadet', 'text-light');
      expect(body).toHaveClass('bg-yinmn-blue', 'text-light');
      expect(within(body).getByRole('row')).toHaveClass(
        'hover-effect-reports-page-dark-mode',
        'text-light',
      );
      expect(screen.getByRole('link', { name: 'Amy Young' })).toHaveClass('text-light');
    });

    it('uses no dark colors when dark mode is off', async () => {
      answerWith(logged(amy, '2024-01-05', 12));
      const { container } = renderPeopleReport();
      expect(screen.getByTestId('loading-spinner')).not.toHaveClass('text-azure');
      await waitForPeopleReport();
      openDetails();

      expect(container.innerHTML).not.toMatch(/text-azure|text-light|bg-yinmn-blue|bg-space-cadet/);
      expect(container.innerHTML).not.toContain('dark-mode');
    });
  });
});
