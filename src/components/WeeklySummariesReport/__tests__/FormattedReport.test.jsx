import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore, applyMiddleware } from 'redux';
import thunk from 'redux-thunk';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import moment from 'moment';
import axios from 'axios';
import momentTz from 'moment-timezone';
import FormattedReport, { isSubmittedAfterDeadline } from '../FormattedReport';
import '@testing-library/jest-dom/extend-expect';

vi.mock('../../../utils/permissions', () => ({
  __esModule: true,
  default: () => () => true,
  cantUpdateDevAdminDetails: () => false,
}));

vi.mock('~/actions/weeklySummariesReport', () => ({
  updateOneSummaryReport: () => () => Promise.resolve({ status: 200 }),
}));

vi.mock('components/UserProfile/EditableModal/RoleInfoModal', () => {
  function RoleInfoModalMock() {
    return <div data-testid="role-info-modal">RoleInfoModal</div>;
  }
  RoleInfoModalMock.displayName = 'RoleInfoModalMock';
  return RoleInfoModalMock;
});

vi.mock('axios', () => {
  const mAxios = {
    defaults: { headers: { post: {} } },
    patch: vi.fn(() => Promise.resolve({ status: 200 })),
  };
  return {
    __esModule: true,
    default: mAxios,
  };
});

vi.mock('react-toastify', () => ({
  toast: {
    success: vi.fn(),
  },
}));

const initialState = { theme: { darkMode: false } };
const store = createStore(state => state, initialState, applyMiddleware(thunk));

const dummySummary = {
  _id: '1',
  firstName: 'John',
  lastName: 'Doe',
  email: 'john@example.com',
  totalSeconds: [3600],
  promisedHoursByWeek: [2],
  weeklySummaries: [
    {
      summary: '<p>Test summary</p>',
      uploadDate: moment().toISOString(),
    },
  ],
  weeklySummariesCount: 10,
  teamCode: 'ABC123',
  mediaUrl: 'http://example.com/media',
  adminLinks: [{ Name: 'Media Folder', Link: 'http://example.com/folder' }],
  badgeCollection: [],
  timeOffFrom: moment()
    .subtract(1, 'days')
    .format(),
  timeOffTill: moment()
    .add(1, 'days')
    .format(),
  totalTangibleHrs: 100,
  bioPosted: 'default',
  weeklySummaryOption: 'Default',
};

const dummyAuthAdmin = {
  user: {
    email: 'admin@example.com',
    role: 'Administrator',
  },
};

const defaultProps = {
  summaries: [dummySummary],
  weekIndex: 0,
  bioCanEdit: true,
  allRoleInfo: [],
  badges: [],
  loadBadges: false,
  canEditTeamCode: true,
  auth: dummyAuthAdmin,
  canSeeBioHighlight: true,
  handleTeamCodeChange: vi.fn(),
  handleSpecialColorDotClick: vi.fn(),
};

describe('FormattedReport minimal test', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders without crashing', () => {
    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            summaries={defaultProps.summaries}
            weekIndex={defaultProps.weekIndex}
            bioCanEdit={defaultProps.bioCanEdit}
            allRoleInfo={defaultProps.allRoleInfo}
            badges={defaultProps.badges}
            loadBadges={defaultProps.loadBadges}
            canEditTeamCode={defaultProps.canEditTeamCode}
            auth={defaultProps.auth}
            canSeeBioHighlight={defaultProps.canSeeBioHighlight}
            handleTeamCodeChange={defaultProps.handleTeamCodeChange}
            handleSpecialColorDotClick={defaultProps.handleSpecialColorDotClick}
          />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText(/John Doe/)).toBeInTheDocument();
    expect(screen.getByText('Test summary')).toBeInTheDocument();
  });

  it('does not render the Emails section for non-admin users', () => {
    const nonAdminAuth = { user: { email: 'user@example.com', role: 'Volunteer' } };
    const props = { ...defaultProps, auth: nonAdminAuth };
    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            summaries={props.summaries}
            weekIndex={props.weekIndex}
            bioCanEdit={props.bioCanEdit}
            allRoleInfo={props.allRoleInfo}
            badges={props.badges}
            loadBadges={props.loadBadges}
            canEditTeamCode={props.canEditTeamCode}
            auth={props.auth}
            canSeeBioHighlight={props.canSeeBioHighlight}
            handleTeamCodeChange={props.handleTeamCodeChange}
            handleSpecialColorDotClick={props.handleSpecialColorDotClick}
          />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.queryByText('Emails')).toBeNull();
  });

  it('only suggests team codes currently in use on the visible weekly summaries page', () => {
    const activeSummaryOne = {
      ...dummySummary,
      _id: 'active-1',
      email: 'active1@example.com',
      teamCode: 'ACT01',
      endDate: null,
    };

    const activeSummaryTwo = {
      ...dummySummary,
      _id: 'active-2',
      email: 'active2@example.com',
      teamCode: 'ACT02',
      endDate: null,
    };

    const expiredSummary = {
      ...dummySummary,
      _id: 'expired-1',
      email: 'expired@example.com',
      teamCode: 'OLD01',
      isActive: false,
      endDate: moment()
        .subtract(6, 'weeks')
        .toISOString(),
      finalWeekIndex: 6,
    };

    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            {...defaultProps}
            summaries={[activeSummaryOne, activeSummaryTwo, expiredSummary]}
          />
        </MemoryRouter>
      </Provider>,
    );

    const inputs = screen.getAllByPlaceholderText('X-XXX');
    fireEvent.focus(inputs[0]);
    fireEvent.change(inputs[0], {
      target: { value: '' },
    });

    expect(screen.getByText('ACT01')).toBeInTheDocument();
    expect(screen.getByText('ACT02')).toBeInTheDocument();
    expect(screen.queryByText('OLD01')).not.toBeInTheDocument();
  });

  it('includes an active user with a scheduled end date in team code suggestions', () => {
    const activeScheduledEndSummary = {
      ...dummySummary,
      _id: 'future-end-user',
      email: 'future@example.com',
      teamCode: 'FUT01',
      isActive: true,
      endDate: moment()
        .add(2, 'weeks')
        .toISOString(),
    };

    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport {...defaultProps} summaries={[activeScheduledEndSummary]} />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByText(/John Doe/)).toBeInTheDocument();

    const input = screen.getByPlaceholderText('X-XXX');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '' } });

    expect(screen.getByText('FUT01')).toBeInTheDocument();
  });

  it('does not suggest the team code of an inactive user hidden from the current tab', () => {
    const visibleSummary = {
      ...dummySummary,
      _id: 'visible-user',
      email: 'visible@example.com',
      teamCode: 'ACT01',
      isActive: true,
      endDate: null,
    };

    const hiddenInactiveSummary = {
      ...dummySummary,
      _id: 'inactive-user',
      email: 'inactive@example.com',
      teamCode: 'OLD01',
      isActive: false,
      endDate: null,
      finalWeekIndex: 1,
    };

    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            {...defaultProps}
            summaries={[visibleSummary, hiddenInactiveSummary]}
            weekIndex={0}
          />
        </MemoryRouter>
      </Provider>,
    );

    const input = screen.getByPlaceholderText('X-XXX');
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '' } });

    expect(screen.getByText('ACT01')).toBeInTheDocument();
    expect(screen.queryByText('OLD01')).not.toBeInTheDocument();
  });

  it('updates active team code suggestions after a successful save', async () => {
    function StatefulReport() {
      const [summaries, setSummaries] = React.useState([dummySummary]);

      const handleTeamCodeChange = (userId, newTeamCode) => {
        setSummaries(prevSummaries =>
          prevSummaries.map(summary =>
            summary._id === userId ? { ...summary, teamCode: newTeamCode } : summary,
          ),
        );
      };

      return (
        <FormattedReport
          {...defaultProps}
          summaries={summaries}
          handleTeamCodeChange={handleTeamCodeChange}
        />
      );
    }

    render(
      <Provider store={store}>
        <MemoryRouter>
          <StatefulReport />
        </MemoryRouter>
      </Provider>,
    );

    const input = screen.getByPlaceholderText('X-XXX');

    fireEvent.focus(input);
    expect(screen.getByText('ABC123')).toBeInTheDocument();

    fireEvent.change(input, {
      target: { value: 'NEW01' },
    });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(expect.any(String), {
        userIds: ['1'],
        replaceCode: 'NEW01',
      });
    });

    fireEvent.focus(input);
    fireEvent.change(input, {
      target: { value: '' },
    });

    expect(screen.getByText('NEW01')).toBeInTheDocument();
    expect(screen.queryByText('ABC123')).not.toBeInTheDocument();
  });

  it('renders fallback text when weekly summary text is missing', () => {
    const summaryNoText = {
      ...dummySummary,
      weeklySummaries: [{}], // Missing the 'summary' property.
      weeklySummaryOption: 'Default',
    };
    const props = { ...defaultProps, summaries: [summaryNoText] };
    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            summaries={props.summaries}
            weekIndex={props.weekIndex}
            bioCanEdit={props.bioCanEdit}
            allRoleInfo={props.allRoleInfo}
            badges={props.badges}
            loadBadges={props.loadBadges}
            canEditTeamCode={props.canEditTeamCode}
            auth={props.auth}
            canSeeBioHighlight={props.canSeeBioHighlight}
            handleTeamCodeChange={props.handleTeamCodeChange}
            handleSpecialColorDotClick={props.handleSpecialColorDotClick}
          />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.getByText(/Not provided!/)).toBeInTheDocument();
  });

  it('renders media URL link using adminLinks when mediaUrl is not provided', () => {
    const summaryNoMedia = {
      ...dummySummary,
      mediaUrl: null,
    };
    const props = { ...defaultProps, summaries: [summaryNoMedia] };
    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            summaries={props.summaries}
            weekIndex={props.weekIndex}
            bioCanEdit={props.bioCanEdit}
            allRoleInfo={props.allRoleInfo}
            badges={props.badges}
            loadBadges={props.loadBadges}
            canEditTeamCode={props.canEditTeamCode}
            auth={props.auth}
            canSeeBioHighlight={props.canSeeBioHighlight}
            handleTeamCodeChange={props.handleTeamCodeChange}
            handleSpecialColorDotClick={props.handleSpecialColorDotClick}
          />
        </MemoryRouter>
      </Provider>,
    );
    const mediaLink = screen.getByText(/Open link to media files/);
    expect(mediaLink).toBeInTheDocument();
    expect(mediaLink).toHaveAttribute('href', 'http://example.com/folder');
  });

  it('displays team code as text when editing is disabled', () => {
    const props = { ...defaultProps, canEditTeamCode: false };
    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            summaries={props.summaries}
            weekIndex={props.weekIndex}
            bioCanEdit={props.bioCanEdit}
            allRoleInfo={props.allRoleInfo}
            badges={props.badges}
            loadBadges={props.loadBadges}
            canEditTeamCode={props.canEditTeamCode}
            auth={props.auth}
            canSeeBioHighlight={props.canSeeBioHighlight}
            handleTeamCodeChange={props.handleTeamCodeChange}
            handleSpecialColorDotClick={props.handleSpecialColorDotClick}
          />
        </MemoryRouter>
      </Provider>,
    );
    expect(screen.queryByPlaceholderText('X-XXX')).toBeNull();
    expect(screen.getByText('ABC123', { selector: 'div' })).toBeInTheDocument();
  });
});

describe('FormattedReport final week banner', () => {
  const FINAL_WEEK_TEXT = /FINAL WEEK REPORTING: This team member is no longer active/;

  const renderOnTab = (summary, weekIndex) =>
    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport {...defaultProps} summaries={[summary]} weekIndex={weekIndex} />
        </MemoryRouter>
      </Provider>,
    );

  const fourWeeks = {
    totalSeconds: [3600, 3600, 3600, 3600],
    promisedHoursByWeek: [2, 2, 2, 2],
  };

  it('shows the banner for a user deactivated last week on the Last Week tab', () => {
    renderOnTab(
      {
        ...dummySummary,
        ...fourWeeks,
        isActive: false,
        endDate: '2026-09-17T06:59:59.999Z',
        finalWeekIndex: 1,
      },
      1,
    );
    expect(screen.getByText(/John Doe/)).toBeInTheDocument();
    expect(screen.getByText(FINAL_WEEK_TEXT)).toBeInTheDocument();
  });

  it('does not render a deactivated user on a tab other than their final week', () => {
    renderOnTab({ ...dummySummary, ...fourWeeks, isActive: false, finalWeekIndex: 1 }, 0);
    expect(screen.queryByText(/John Doe/)).toBeNull();
  });

  it('renders an active user with a scheduled end date without the banner', () => {
    renderOnTab(
      {
        ...dummySummary,
        ...fourWeeks,
        isActive: true,
        endDate: '2026-10-11T06:59:59.999Z',
        finalWeekIndex: null,
      },
      0,
    );
    expect(screen.getByText(/John Doe/)).toBeInTheDocument();
    expect(screen.queryByText(FINAL_WEEK_TEXT)).toBeNull();
  });
});

describe('FormattedReport requested week off notice', () => {
  // A request covering the current week, keyed by user id like the reducer state.
  // Dates are built in Pacific time, like the report, so the test does not depend
  // on the machine's timezone (CI runs in UTC).
  const timeOffRequests = {
    [dummySummary._id]: [
      {
        _id: 'req1',
        reason: 'Family trip',
        startingDate: momentTz
          .tz('America/Los_Angeles')
          .startOf('week')
          .toISOString(),
        endingDate: momentTz
          .tz('America/Los_Angeles')
          .endOf('week')
          .toISOString(),
      },
    ],
  };

  const renderReport = (weekIndex = 0) =>
    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            summaries={defaultProps.summaries}
            weekIndex={weekIndex}
            bioCanEdit={defaultProps.bioCanEdit}
            allRoleInfo={defaultProps.allRoleInfo}
            badges={defaultProps.badges}
            loadBadges={defaultProps.loadBadges}
            canEditTeamCode={defaultProps.canEditTeamCode}
            auth={defaultProps.auth}
            canSeeBioHighlight={defaultProps.canSeeBioHighlight}
            handleTeamCodeChange={defaultProps.handleTeamCodeChange}
            handleSpecialColorDotClick={defaultProps.handleSpecialColorDotClick}
            timeOffRequests={timeOffRequests}
          />
        </MemoryRouter>
      </Provider>,
    );

  it('shows the notice on the week the request covers, with the reason hidden', () => {
    renderReport(0);
    expect(screen.getByText('Requested Week Off')).toBeInTheDocument();
    expect(screen.queryByText('Family trip')).toBeNull();
  });

  it('does not show the notice on a week the request does not cover', () => {
    renderReport(1);
    expect(screen.queryByText('Requested Week Off')).toBeNull();
  });

  it('toggles the reason when the info button is clicked', () => {
    renderReport(0);
    const button = screen.getByRole('button', { name: 'Show time off reason' });
    expect(button).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(button);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Family trip');
    expect(button).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(button);
    expect(screen.queryByText('Family trip')).toBeNull();
  });

  it('closes the reason on Escape', () => {
    renderReport(0);
    const button = screen.getByRole('button', { name: 'Show time off reason' });
    fireEvent.click(button);
    fireEvent.keyDown(button, { key: 'Escape' });
    expect(screen.queryByText('Family trip')).toBeNull();
  });

  it('updates the correct report user and applies the warning returned by the API', async () => {
    const handleTeamCodeChange = vi.fn();
    axios.patch.mockResolvedValueOnce({
      data: { updatedUsers: [{ userId: '1', teamCodeWarning: true }] },
    });

    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport {...defaultProps} handleTeamCodeChange={handleTeamCodeChange} />
        </MemoryRouter>
      </Provider>,
    );

    const codeInput = screen.getByPlaceholderText('X-XXX');
    fireEvent.change(codeInput, { target: { value: 'HaHUS' } });
    fireEvent.blur(codeInput);

    await waitFor(() => expect(handleTeamCodeChange).toHaveBeenCalledWith('1', 'HaHUS', true));
  });

  it('notifies parent and shows the yellow bio highlight banner immediately when weeklySummariesCount reaches 8', async () => {
    function StatefulBioCountReport() {
      const [summaries, setSummaries] = React.useState([
        {
          ...dummySummary,
          weeklySummariesCount: 3,
          totalTangibleHrs: 100,
          bioPosted: 'default',
        },
      ]);

      const handleWeeklySummariesCountChange = (userId, newCount) => {
        setSummaries(prev =>
          prev.map(s => (s._id === userId ? { ...s, weeklySummariesCount: newCount } : s)),
        );
      };

      return (
        <FormattedReport
          {...defaultProps}
          summaries={summaries}
          handleWeeklySummariesCountChange={handleWeeklySummariesCountChange}
        />
      );
    }

    render(
      <Provider store={store}>
        <MemoryRouter>
          <StatefulBioCountReport />
        </MemoryRouter>
      </Provider>,
    );

    const bioHighlightContainer = screen.getByTestId('bio-highlight-banner');
    expect(bioHighlightContainer.style.backgroundColor).toBe('transparent');

    const countInput = screen.getByRole('spinbutton');
    fireEvent.change(countInput, { target: { value: '8' } });

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(expect.any(String), {
        key: 'weeklySummariesCount',
        value: '8',
      });
      expect(bioHighlightContainer).toHaveStyle({ backgroundColor: '#FFF200' });
    });
  });

  it('forces yellow bio highlight when bioPosted is requested even below thresholds, and re-applies criteria when switched back to default', () => {
    const unqualifiedSummary = {
      ...dummySummary,
      totalTangibleHrs: 40,
      weeklySummariesCount: 3,
      bioPosted: 'default',
    };

    const { rerender } = render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport {...defaultProps} summaries={[unqualifiedSummary]} />
        </MemoryRouter>
      </Provider>,
    );

    const bioHighlightContainer = screen.getByTestId('bio-highlight-banner');
    expect(bioHighlightContainer.style.backgroundColor).toBe('transparent');

    rerender(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            {...defaultProps}
            summaries={[{ ...unqualifiedSummary, bioPosted: 'requested' }]}
          />
        </MemoryRouter>
      </Provider>,
    );
    expect(bioHighlightContainer).toHaveStyle({ backgroundColor: '#FFF200' });

    rerender(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            {...defaultProps}
            summaries={[{ ...unqualifiedSummary, bioPosted: 'default' }]}
          />
        </MemoryRouter>
      </Provider>,
    );
    expect(bioHighlightContainer.style.backgroundColor).toBe('transparent');
  });

  describe.each([false, true])('historical badges (darkMode=%s)', darkMode => {
    const historicalBadgeId = '67919bab07b2a31a54e59265';
    const badgeData = [
      {
        _id: historicalBadgeId,
        badgeName: '90 FOR 6 WEEK streak',
        imageUrl: 'https://example.com/test-badge.png',
      },
    ];

    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-09-19T12:00:00-07:00'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it.each([
      ['earlier entry in a multi-week history', ['Sep-12-26', 'Sep-19-26'], 1, true],
      ['unpadded writer output', ['Sep-6-26', 'Sep-19-26'], 1, true],
      ['padded single-digit day', ['Sep-06-26'], 1, true],
      ['ISO calendar date', ['2026-09-06'], 1, true],
      ['stored ISO timestamp', ['2026-09-05T20:49:24.113Z'], 2, true],
      ['stored timestamp outside the selected week', ['2026-09-05T20:49:24.113Z'], 1, false],
      ['inclusive week start', ['2026-09-06T07:00:00.000Z'], 1, true],
      ['just before week start', ['2026-09-06T06:59:59.999Z'], 1, false],
      ['inclusive week end', ['2026-09-13T06:59:59.999Z'], 1, true],
      ['just after week end', ['2026-09-13T07:00:00.000Z'], 1, false],
      ['timestamp with an explicit offset', ['2026-09-12T23:30:00-07:00'], 1, true],
      ['next-week calendar date', ['2026-09-13'], 1, false],
      ['previous-week calendar date', ['Sep-5-26'], 1, false],
      ['invalid dates', ['garbage', 'Sep-31-26', '2026-09-10Tgarbage'], 1, false],
      ['multiple matching entries render once', ['Sep-6-26', 'Sep-12-26'], 1, true],
      ['empty history uses lastModified', [], 1, true],
      ['missing history uses lastModified', undefined, 1, true],
    ])('%s', (_label, earnedDate, weekIndex, visible) => {
      const themeStore = createStore(
        state => state,
        { theme: { darkMode } },
        applyMiddleware(thunk),
      );
      const summaryWithHistoricalBadge = {
        ...dummySummary,
        badgeCollection: [
          {
            count: 1,
            earnedDate,
            badge: historicalBadgeId,
            // A populated history must take precedence over this fallback.
            lastModified: '2026-09-10T12:00:00.000Z',
          },
        ],
      };

      render(
        <Provider store={themeStore}>
          <MemoryRouter>
            <FormattedReport
              {...defaultProps}
              summaries={[summaryWithHistoricalBadge]}
              weekIndex={weekIndex}
              badges={badgeData}
              darkMode={darkMode}
              loadBadges
            />
          </MemoryRouter>
        </Provider>,
      );

      expect(
        screen.queryAllByAltText('', {
          selector: 'img[src="https://example.com/test-badge.png"]',
        }),
      ).toHaveLength(visible ? 1 : 0);
    });
  });
});

describe('FormattedReport incomplete questionnaire indicator', () => {
  const INDICATOR = 'incomplete-questionnaire-indicator';
  const renderReport = completedQuestionnaireUserIds =>
    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport
            {...defaultProps}
            completedQuestionnaireUserIds={completedQuestionnaireUserIds}
          />
        </MemoryRouter>
      </Provider>,
    );

  it('shows the indicator right after the name when the person has not completed it', async () => {
    renderReport(new Set(['someone-else']));
    const indicator = screen.getByTestId(INDICATOR);
    // eslint-disable-next-line testing-library/no-node-access
    expect(screen.getByText(/John Doe/).nextElementSibling).toBe(indicator);

    fireEvent.mouseOver(indicator);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(
      'This person has not completed their questionnaire yet.',
    );
  });

  it('hides the indicator when the person has completed it', () => {
    renderReport(new Set(['1']));
    expect(screen.queryByTestId(INDICATOR)).toBeNull();
  });

  it('hides the indicator while completion status is unknown', () => {
    renderReport(null);
    expect(screen.queryByTestId(INDICATOR)).toBeNull();
  });
});

describe('FormattedReport late submission date', () => {
  // Saturday 10/17/2026 end of day Pacific is the deadline for that week.
  const dueDate = momentTz.tz('2026-10-17', 'America/Los_Angeles').endOf('day');

  it('treats a save after Saturday midnight Pacific as late', () => {
    expect(isSubmittedAfterDeadline(dueDate.clone().add(1, 'minute'), dueDate)).toBe(true);
    expect(isSubmittedAfterDeadline(dueDate.clone().subtract(1, 'minute'), dueDate)).toBe(false);
  });

  const renderLastWeek = uploadDate => {
    const lastWeekDue = momentTz
      .tz('America/Los_Angeles')
      .endOf('week')
      .subtract(1, 'week');
    const summary = {
      ...dummySummary,
      weeklySummaries: [
        { summary: '<p>This week</p>' },
        {
          summary: '<p>Last week</p>',
          dueDate: lastWeekDue.toISOString(),
          uploadDate: uploadDate(lastWeekDue).toISOString(),
        },
      ],
    };
    render(
      <Provider store={store}>
        <MemoryRouter>
          <FormattedReport {...defaultProps} summaries={[summary]} weekIndex={1} />
        </MemoryRouter>
      </Provider>,
    );
  };

  it('shows the submitted date in fuchsia on a past tab when it was late', () => {
    renderLastWeek(due => due.clone().add(10, 'hours'));
    expect(screen.getByText(/Summary Submitted On/)).toHaveStyle({ color: '#FF00FF' });
  });

  it('shows the submitted date in the default color when it was on time', () => {
    renderLastWeek(due => due.clone().subtract(1, 'day'));
    expect(screen.getByText(/Summary Submitted On/)).not.toHaveStyle({ color: '#FF00FF' });
  });
});
