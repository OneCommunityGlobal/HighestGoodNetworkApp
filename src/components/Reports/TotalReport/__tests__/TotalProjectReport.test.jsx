import { act, fireEvent, screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import TotalProjectReport from '../TotalProjectReport';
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

const barn = { _id: 'barn-id', projectName: 'Barn' };
const garden = { _id: 'garden-id', projectName: 'Garden' };
const kitchen = { _id: 'kitchen-id', projectName: 'Kitchen' };
// The server sends empty text when an entry has no project
const noProject = { _id: '', projectName: '' };

const may = { startDate: localDate(2024, 5, 1), endDate: localDate(2024, 5, 31) };
const june = { startDate: localDate(2024, 6, 1), endDate: localDate(2024, 6, 30) };

const loadingText = /report is being generated/i;
const graphNote = 'Graphs are shown only if the selected date range is greater than one month.';

const worked = ({ _id, projectName }, dateOfWork, hours, minutes = 0, isTangible = true) =>
  timeEntry({ projectId: _id, projectName, dateOfWork, hours, minutes, isTangible });

// One hour each for Project A, Project B and so on, last one first
const projectsWithOneHour = (count, dateOfWork) =>
  [...'ABCDEFGHIJKLMNOPQRSTU']
    .slice(0, count)
    .reverse()
    .map(name => worked({ _id: `${name}-id`, projectName: `Project ${name}` }, dateOfWork, 1));

// Answers both requests like the server, with entries of the chosen period only
const answerWith = (loggedTime, lostTime = []) =>
  axios.post.mockImplementation(async (url, { fromDate, toDate }) => ({
    data: (url === ENDPOINTS.TIME_ENTRIES_REPORTS ? loggedTime : lostTime).filter(
      ({ dateOfWork }) => dateOfWork >= fromDate && dateOfWork <= toDate,
    ),
  }));

// A request that waits until the test sends the answer
const waitingRequest = () => {
  let sendEntries;
  const promise = new Promise(resolve => {
    sendEntries = (...entries) => resolve({ data: entries });
  });
  return { promise, sendEntries };
};

// Like axios, a cancelled request fails at once
const cancellableRequest = (url, body, { signal }) =>
  new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(new Error('canceled')));
  });

const renderProjectReport = props =>
  renderReport(TotalProjectReport, {
    ...may,
    userProfiles: [{ _id: 'amy-id' }, { _id: 'ben-id' }],
    projects: [kitchen, garden, barn],
    darkMode: false,
    ...props,
  });

const waitForProjectReport = () => waitForReport('Total Project Report');

const openReport = async props => {
  const view = renderProjectReport(props);
  await waitForProjectReport();
  return view;
};

const clickButton = name => fireEvent.click(screen.getByRole('button', { name }));

// Row texts without the headings: number, name and hours, such as "3Kitchen1.50"
const getRows = () => {
  const [, ...rows] = screen.getAllByRole('row');
  return rows.map(row => row.textContent);
};

const expectTotals = (projects, tangibleHours) => {
  expect(getLine(`${projects}projects have been worked on more than 1 hours.`)).toBeInTheDocument();
  expect(getLine(`${tangibleHours}hours of tangible time have been logged.`)).toBeInTheDocument();
};

const expectGraphs = ({ month = null, year = null, note = false }) => {
  expect(getBars('month')).toEqual(month);
  expect(getBars('year')).toEqual(year);
  expect(screen.queryAllByText(graphNote)).toHaveLength(note ? 1 : 0);
};

describe('TotalProjectReport', () => {
  setUpReportTests();

  describe('loading the time entries', () => {
    it('shows the loading message until both answers arrive', async () => {
      const lostTimeRequest = waitingRequest();
      axios.post
        .mockResolvedValueOnce({ data: [worked(garden, '2024-05-02', 3)] })
        .mockReturnValueOnce(lostTimeRequest.promise);
      renderProjectReport();
      await settle();

      expect(axios.post).toHaveBeenCalledTimes(2);
      expect(screen.getByText(loadingText)).toBeInTheDocument();
      expect(screen.queryByText('Total Project Report')).not.toBeInTheDocument();

      lostTimeRequest.sendEntries(worked(barn, '2024-05-03', 2));
      await waitForProjectReport();

      expectTotals(2, '5.00');
      expect(screen.queryByText(loadingText)).not.toBeInTheDocument();
    });

    it('asks for the logged time of all people and the lost time of all projects', async () => {
      answerWith([]);
      // The page sends the end date with the time of day
      await openReport({ endDate: localDate(2024, 5, 31, 23) });

      const period = { fromDate: '2024-05-01', toDate: '2024-05-31' };
      const options = { signal: expect.any(AbortSignal) };
      expect(axios.post.mock.calls).toEqual([
        [ENDPOINTS.TIME_ENTRIES_REPORTS, { users: ['amy-id', 'ben-id'], ...period }, options],
        [
          ENDPOINTS.TIME_ENTRIES_LOST_PROJ_LIST,
          { projects: ['kitchen-id', 'garden-id', 'barn-id'], ...period },
          options,
        ],
      ]);
    });

    it.each([
      ['missing', undefined],
      ['empty', []],
    ])('waits while the list of people is %s', async (_, userProfiles) => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      const { changeProps } = renderProjectReport({ userProfiles });
      await settle();

      expect(axios.post).not.toHaveBeenCalled();
      expect(screen.getByText(loadingText)).toBeInTheDocument();

      changeProps({ userProfiles: [{ _id: 'amy-id' }] });
      await waitForProjectReport();
      expectTotals(1, '3.00');
    });

    it('asks again when the list of projects arrives later', async () => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      const { changeProps } = await openReport({ projects: undefined });
      expect(axios.post.mock.calls[1][1]).toMatchObject({ projects: [] });

      changeProps({ projects: [barn] });
      await waitForProjectReport();

      expect(axios.post).toHaveBeenCalledTimes(4);
      expect(axios.post.mock.calls[3][1]).toMatchObject({ projects: ['barn-id'] });
    });

    it('asks again when the list of people changes', async () => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      const { changeProps } = await openReport();

      changeProps({ userProfiles: [{ _id: 'zoe-id' }] });
      await waitForProjectReport();

      expect(axios.post).toHaveBeenCalledTimes(4);
      expect(axios.post.mock.calls[2][1]).toMatchObject({ users: ['zoe-id'] });
    });

    it('does not ask again when only the colors change', async () => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      const { changeProps } = await openReport();

      changeProps({ darkMode: true });

      expect(screen.getByText('Total Project Report')).toHaveClass('text-azure');
      expect(axios.post).toHaveBeenCalledTimes(2);
    });

    it.each([
      ['start', { startDate: localDate(2024, 5, 2) }, '3.00'],
      ['end', { endDate: localDate(2024, 5, 30) }, '2.00'],
    ])('asks again when only the %s date changes', async (_, newDate, tangibleHours) => {
      answerWith([worked(garden, '2024-05-01', 2), worked(garden, '2024-05-31', 3)]);
      const { changeProps } = await openReport();
      expectTotals(1, '5.00');

      changeProps(newDate);
      expect(screen.getByText(loadingText)).toBeInTheDocument();
      await waitForProjectReport();

      expectTotals(1, tangibleHours);
    });

    it('asks again when the same period is opened again', async () => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      const { unmount } = await openReport();
      expectTotals(1, '3.00');
      unmount();

      answerWith([worked(garden, '2024-05-02', 3), worked(barn, '2024-05-03', 2)]);
      await openReport();

      expectTotals(2, '5.00');
    });

    it('keeps the loading message when the period changes before the answer arrives', async () => {
      const newRequest = waitingRequest();
      // The logged time for May, then the logged time and the lost time for June
      axios.post
        .mockImplementationOnce(cancellableRequest)
        .mockReturnValueOnce(newRequest.promise)
        .mockResolvedValueOnce({ data: [] });
      const { changeProps } = renderProjectReport();
      changeProps(june);
      muteNextError();
      await settle();

      expect(axios.post.mock.calls[0][2].signal.aborted).toBe(true);
      expect(screen.getByText(loadingText)).toBeInTheDocument();

      newRequest.sendEntries(worked(garden, '2024-06-04', 4));
      await waitForProjectReport();
      expectTotals(1, '4.00');
    });

    it('ignores an answer for the old period', async () => {
      const oldRequest = waitingRequest();
      // The lost time for May ignores the cancel, so its answer still arrives
      axios.post.mockResolvedValueOnce({ data: [] }).mockReturnValueOnce(oldRequest.promise);
      const { changeProps } = renderProjectReport();
      await settle();
      answerWith([worked(garden, '2024-06-04', 4)]);
      changeProps(june);
      expect(axios.post.mock.calls[1][2].signal.aborted).toBe(true);
      await waitForProjectReport();

      // act also runs the effect that works out the totals
      await act(async () => oldRequest.sendEntries(worked(barn, '2024-05-02', 9)));

      expectTotals(1, '4.00');
    });

    it('cancels the request when the report is closed', () => {
      axios.post.mockReturnValue(waitingRequest().promise);
      const { unmount } = renderProjectReport();
      const { signal } = axios.post.mock.calls[0][2];
      expect(signal.aborted).toBe(false);

      unmount();

      expect(signal.aborted).toBe(true);
    });

    it('still shows the report when the browser cannot save the entries', async () => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      localStorage.setItem.mockImplementationOnce(() => {
        throw new Error('Storage is full');
      });
      renderProjectReport();
      muteNextError();
      await waitForProjectReport();

      expect(localStorage.setItem).toHaveBeenCalledTimes(1);
      expectTotals(1, '3.00');
    });

    it.each([
      ['logged time', ENDPOINTS.TIME_ENTRIES_REPORTS],
      ['lost time', ENDPOINTS.TIME_ENTRIES_LOST_PROJ_LIST],
    ])('logs a failed request for the %s and closes the loading message', async (_, failingUrl) => {
      const error = new Error('Network Error');
      axios.post.mockImplementation(async url => {
        if (url === failingUrl) throw error;
        return { data: [] };
      });
      renderProjectReport();
      const logError = muteNextError();
      await waitForElementToBeRemoved(() => screen.queryByText(loadingText));

      expect(logError).toHaveBeenCalledWith('TotalProjectReport API Error:', error);
    });
  });

  describe('totals', () => {
    it('shows the chosen period', async () => {
      answerWith([]);
      await openReport({ startDate: localDate(2024, 6, 1), endDate: localDate(2024, 6, 9, 23) });

      expect(screen.getByText('In the period from 06/01/2024 to 06/09/2024:')).toBeInTheDocument();
    });

    it('adds the lost time to the logged time and counts projects from 1 hour', async () => {
      // Garden has exactly 1 hour, Barn only 59 minutes
      answerWith(
        [
          worked(garden, '2024-05-02', 0, 45),
          worked(barn, '2024-05-03', 0, 30),
          worked(barn, '2024-05-04', 0, 29),
          worked(kitchen, '2024-05-04', 1, 50),
        ],
        [worked(garden, '2024-05-05', 0, 15), worked(kitchen, '2024-05-06', 0, 50)],
      );
      await openReport();

      expectTotals(2, '3.67');
    });

    it('counts intangible time toward the hour but not as tangible time', async () => {
      answerWith(
        [worked(garden, '2024-05-02', 0, 20), worked(garden, '2024-05-03', 0, 45, false)],
        [worked(barn, '2024-05-04', 2, 0, false)],
      );
      await openReport();

      expectTotals(2, '0.33');
    });

    it('shows zeros and no details button when no project reached 1 hour', async () => {
      answerWith([worked(garden, '2024-05-02', 0, 59)]);
      await openReport();

      expectTotals(0, '0.00');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('shows zeros when the new period has no entries', async () => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      const { changeProps } = await openReport();
      expectTotals(1, '3.00');

      changeProps(june);
      await waitForProjectReport();

      expect(screen.getByText('In the period from 06/01/2024 to 06/30/2024:')).toBeInTheDocument();
      expectTotals(0, '0.00');
    });
  });

  describe('details table', () => {
    it('opens and closes with the details button', async () => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      await openReport();
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
      expect(screen.getByText(/^Click this button to show or hide the list/)).toBeInTheDocument();

      clickButton('Show Details');
      expect(screen.getByRole('table')).toBeInTheDocument();

      clickButton('Hide Details');
      expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });

    it('lists projects with tangible time by name and links to them', async () => {
      answerWith(
        [
          worked(kitchen, '2024-05-02', 1, 30),
          worked(kitchen, '2024-05-03', 2, 0, false),
          worked(garden, '2024-05-03', 5, 0, false),
          worked(noProject, '2024-05-04', 1),
        ],
        [worked({ ...barn, projectName: 'barn' }, '2024-05-05', 2)],
      );
      await openReport();
      clickButton('Show Details');

      const headings = screen.getAllByRole('columnheader').map(heading => heading.textContent);
      expect(headings).toEqual(['#', 'Project Name', 'Total Tangible Logged Time (Hrs)']);
      // An empty name comes first, and small letters do not change the order
      expect(getRows()).toEqual(['1Unrecorded Project1.00', '2barn2.00', '3Kitchen1.50']);
      const links = screen.getAllByRole('link').map(link => link.getAttribute('href'));
      expect(links).toEqual(['/projectReport/barn-id', '/projectReport/kitchen-id']);
    });

    it('shows ten projects per page and moves between the pages', async () => {
      answerWith(projectsWithOneHour(12, '2024-05-02'));
      await openReport();
      clickButton('Show Details');

      expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
      expect(getRows()).toHaveLength(10);
      expect(getRows()[9]).toBe('10Project J1.00');
      expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();

      clickButton('Next');
      expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
      expect(getRows()).toEqual(['11Project K1.00', '12Project L1.00']);
      expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

      clickButton('Previous');
      expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
      expect(getRows()[0]).toBe('1Project A1.00');
    });

    it('needs only one page for ten projects with tangible time', async () => {
      answerWith([
        ...projectsWithOneHour(10, '2024-05-02'),
        worked(garden, '2024-05-02', 1, 0, false),
      ]);
      await openReport();
      clickButton('Show Details');

      expect(getRows()).toHaveLength(10);
      expect(screen.queryByText(/^Page/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
    });

    it('moves to a page that exists when a new period has fewer projects', async () => {
      const july = { startDate: localDate(2024, 7, 1), endDate: localDate(2024, 7, 31) };
      answerWith([
        ...projectsWithOneHour(21, '2024-05-02'),
        ...projectsWithOneHour(12, '2024-06-04'),
        ...projectsWithOneHour(10, '2024-07-02'),
        worked(garden, '2024-07-02', 1, 0, false),
      ]);
      const { changeProps } = await openReport(may);
      clickButton('Show Details');
      clickButton('Next');
      clickButton('Next');
      expect(getRows()).toEqual(['21Project U1.00']);

      changeProps(june);
      await waitForProjectReport();
      expect(getRows()).toEqual(['11Project K1.00', '12Project L1.00']);

      changeProps(july);
      await waitForProjectReport();
      expect(getRows()).toHaveLength(10);
    });
  });

  describe('graphs', () => {
    // Kitchen reaches 1 hour in 2024 as a whole, but in no single month
    const loggedTime = [
      worked(kitchen, '2024-02-05', 0, 40),
      worked(kitchen, '2022-12-30', 0, 30),
      worked(garden, '2023-01-10', 2),
      worked(garden, '2023-12-27', 0, 40),
      worked(garden, '2023-12-28', 0, 40),
      worked(garden, '2024-01-01', 3),
      worked(kitchen, '2024-01-05', 0, 40),
    ];
    // Intangible time counts in the graphs too
    const lostTime = [worked(barn, '2024-01-08', 2, 0, false)];

    // The app counts a month as 31 days and twelve months as 372 days
    // arrayContaining is for periods that have months without entries
    it.each([
      ['31 days', localDate(2024, 1, 1), localDate(2024, 2, 1), { note: true }],
      [
        '32 days',
        localDate(2024, 1, 1),
        localDate(2024, 2, 2),
        { month: expect.arrayContaining(['2024-01: 2']) },
      ],
      [
        'three weeks around New Year',
        localDate(2023, 12, 20),
        localDate(2024, 1, 10),
        { note: true },
      ],
      [
        'two months around New Year',
        localDate(2023, 12, 5),
        localDate(2024, 2, 5),
        { month: ['2023-12: 1', '2024-01: 2', '2024-02: 0'], year: ['2023: 1', '2024: 3'] },
      ],
      [
        '372 days',
        localDate(2023, 1, 1),
        localDate(2024, 1, 8),
        {
          month: expect.arrayContaining(['2023-01: 1', '2023-12: 1', '2024-01: 2']),
          year: ['2023: 1', '2024: 2'],
        },
      ],
      ['373 days', localDate(2023, 1, 1), localDate(2024, 1, 9), { year: ['2023: 1', '2024: 2'] }],
      [
        'a first year without a full hour',
        localDate(2022, 12, 30),
        localDate(2023, 1, 31),
        { month: ['2022-12: 0', '2023-01: 1'], year: ['2023: 1'] },
      ],
      ['four months without entries (neither)', localDate(2020, 12, 1), localDate(2021, 3, 31), {}],
    ])('shows the right graphs or note for %s', async (_, startDate, endDate, graphs) => {
      answerWith(loggedTime, lostTime);
      await openReport({ startDate, endDate });

      expectGraphs(graphs);
    });

    it('updates the graphs and the note when the period changes', async () => {
      const oneMonth = { startDate: localDate(2024, 1, 1), endDate: localDate(2024, 1, 31) };
      const twoMonths = { startDate: localDate(2024, 1, 1), endDate: localDate(2024, 2, 29) };
      const twoYears = { startDate: localDate(2023, 1, 1), endDate: localDate(2024, 12, 31) };
      const monthGraph = { month: ['2024-01: 2', '2024-02: 0'] };
      const yearGraph = { year: ['2023: 1', '2024: 3'] };
      answerWith(loggedTime, lostTime);
      const { changeProps } = await openReport(oneMonth);
      expectGraphs({ note: true });

      changeProps(twoYears);
      await waitForProjectReport();
      expectGraphs(yearGraph);

      changeProps(oneMonth);
      await waitForProjectReport();
      expectGraphs({ note: true });

      changeProps(twoMonths);
      await waitForProjectReport();
      expectGraphs(monthGraph);

      changeProps(twoYears);
      await waitForProjectReport();
      expectGraphs(yearGraph);
    });
  });

  describe('dark mode', () => {
    it('uses the dark colors when dark mode is on', async () => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      renderProjectReport({ darkMode: true });
      expect(screen.getByTestId('loading-spinner')).toHaveClass('text-azure');

      const title = await waitForProjectReport();
      expect(title).toHaveClass('text-azure');
      // eslint-disable-next-line testing-library/no-node-access
      expect(title.parentElement).toHaveClass('bg-yinmn-blue', 'text-light');

      clickButton('Show Details');
      const [, projectRow] = screen.getAllByRole('row');
      const [head, body] = screen.getAllByRole('rowgroup');
      expect(head).toHaveClass('bg-space-cadet', 'text-light');
      expect(body).toHaveClass('bg-yinmn-blue', 'text-light');
      expect(projectRow).toHaveClass('hover-effect-reports-page-dark-mode', 'text-light');
      expect(within(projectRow).getByRole('link')).toHaveClass('text-light');
    });

    it('uses no dark colors when dark mode is off', async () => {
      answerWith([worked(garden, '2024-05-02', 3)]);
      const { container } = renderProjectReport();
      expect(screen.getByTestId('loading-spinner')).not.toHaveClass('text-azure');
      await waitForProjectReport();
      clickButton('Show Details');

      expect(container.innerHTML).not.toMatch(
        /text-azure|text-light|bg-yinmn-blue|bg-space-cadet|dark-mode/,
      );
    });
  });
});
