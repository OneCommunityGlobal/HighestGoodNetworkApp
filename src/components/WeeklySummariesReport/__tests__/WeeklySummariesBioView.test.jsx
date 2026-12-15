import { fireEvent, render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, createStore } from 'redux';
import thunk from 'redux-thunk';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import switchStyles from '~/components/UserProfile/UserProfileEdit/ToggleSwitch/TriStateToggleSwitch.module.css';
import WeeklySummariesBioView from '../WeeklySummariesBioView';
import { getWeekDates } from '../weekTabs';

// The page 'i' loads its own texts; a stand-in keeps the checks on the bio list call
vi.mock('../../UserProfile/EditableModal/EditableInfoModal', () => ({
  default: () => <span data-testid="page-info" />,
}));

// Rows by week index, as the endpoint sends them
const peopleByWeek = {
  0: [{ _id: 'u3', firstName: 'Alan', lastName: 'Turing', bioPosted: 'default' }],
  1: [
    { _id: 'u1', firstName: 'Ada', lastName: 'Lovelace', bioPosted: 'requested' },
    { _id: 'u2', firstName: 'Grace', lastName: 'Hopper' },
  ],
};

const renderView = (darkMode = false) => {
  const state = {
    auth: { user: { role: 'Volunteer', permissions: { frontPermissions: ['requestBio'] } } },
    role: { roles: [{ roleName: 'Volunteer', permissions: [] }] },
    theme: { darkMode },
  };
  render(
    <Provider store={createStore(() => state, applyMiddleware(thunk))}>
      <WeeklySummariesBioView />
    </Provider>,
  );
};

const personRows = () =>
  screen.getAllByRole('listitem').filter(item => within(item).queryByText('Name:'));

// The switch shows the status by its knob's class
// eslint-disable-next-line testing-library/no-node-access
const knobOf = row => row.querySelector(`.${switchStyles.knob}`);

const openTab = name => fireEvent.click(screen.getByRole('link', { name }));

describe('WeeklySummariesBioView', () => {
  beforeEach(() => {
    axios.get.mockReset();
    axios.get.mockImplementation((url, { params }) =>
      Promise.resolve({ status: 200, data: peopleByWeek[params.week] || [] }),
    );
  });

  it('opens on Last Week and lists each name with its bio status only', async () => {
    renderView();

    expect(
      screen.getByRole('heading', { name: 'Weekly Summaries Reports page' }),
    ).toBeInTheDocument();
    expect(screen.getByTestId('page-info')).toBeInTheDocument();
    expect(screen.getAllByRole('link').map(tab => tab.textContent)).toEqual([
      'This Week',
      'Last Week',
      'Week Before Last',
      'Three Weeks Ago',
    ]);
    expect(screen.getByRole('link', { name: 'Last Week' })).toHaveClass('active');
    expect(screen.getByText(getWeekDates()[1].fromDate)).toBeInTheDocument();
    expect(screen.getByText(getWeekDates()[1].toDate)).toBeInTheDocument();

    await screen.findByText('Ada Lovelace');
    expect(personRows().map(row => row.textContent)).toEqual([
      'Name: Ada LovelaceBio announcement:postedrequested',
      'Name: Grace HopperBio announcement:postedrequested',
    ]);
    const [ada, grace] = personRows();
    expect(knobOf(ada)).toHaveClass(switchStyles.requested);
    expect(knobOf(grace)).toHaveClass(switchStyles.default);
  });

  it('shows the Bio Status filter on and read-only', async () => {
    renderView();
    await screen.findByText('Ada Lovelace');

    expect(screen.getByText('Filter by:')).toBeInTheDocument();
    const bioFilter = screen.getByRole('checkbox', { name: 'Bio Status' });
    expect(bioFilter).toBeChecked();
    fireEvent.click(bioFilter);
    expect(bioFilter).toBeChecked();

    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
  });

  it('asks the bio endpoint once per tab and nothing else', async () => {
    renderView();
    await screen.findByText('Ada Lovelace');

    openTab('This Week');
    expect(await screen.findByText('Alan Turing')).toBeInTheDocument();
    expect(screen.getByText(getWeekDates()[0].fromDate)).toBeInTheDocument();
    openTab('Last Week');
    expect(await screen.findByText('Grace Hopper')).toBeInTheDocument();

    expect(axios.get.mock.calls).toEqual([
      [ENDPOINTS.WEEKLY_SUMMARIES_BIO(), { params: { week: 1 } }],
      [ENDPOINTS.WEEKLY_SUMMARIES_BIO(), { params: { week: 0 } }],
    ]);
  });

  it('shows a message for an empty week and for a failed request', async () => {
    axios.get.mockImplementation((url, { params }) =>
      params.week === 2
        ? Promise.reject(new Error('Request failed'))
        : Promise.resolve({ status: 200, data: [] }),
    );
    renderView();

    expect(await screen.findByText('No data available for this tab.')).toBeInTheDocument();
    openTab('Week Before Last');
    expect(
      await screen.findByText('The bio list could not be loaded. Please refresh the page.'),
    ).toBeInTheDocument();

    // A failed tab is asked again when it is opened again
    axios.get.mockResolvedValue({ status: 200, data: peopleByWeek[0] });
    openTab('This Week');
    openTab('Week Before Last');
    expect(await screen.findByText('Alan Turing')).toBeInTheDocument();
  });

  it('saves a switch change and keeps it on every loaded week tab', async () => {
    // Ada is on This Week and Last Week; Week Before Last is empty
    axios.get.mockImplementation((url, { params }) =>
      Promise.resolve({ status: 200, data: params.week < 2 ? [peopleByWeek[1][0]] : [] }),
    );
    renderView();
    await screen.findByText('Ada Lovelace');
    openTab('This Week');
    await screen.findByText('Ada Lovelace');

    fireEvent.click(screen.getByRole('button', { name: 'posted' }));
    expect(axios.patch).toHaveBeenLastCalledWith(ENDPOINTS.TOGGLE_BIO_STATUS('u1'), {
      bioPosted: 'posted',
    });

    // An empty tab first, so Last Week builds its row again from its own list
    openTab('Week Before Last');
    await screen.findByText('No data available for this tab.');
    openTab('Last Week');
    expect(knobOf(personRows()[0])).toHaveClass(switchStyles.posted);
  });

  it.each([
    [false, 'bg--white-smoke'],
    [true, 'bg-oxford-blue'],
  ])('with dark mode %s uses the %s page', async (darkMode, pageClass) => {
    renderView(darkMode);
    await screen.findByText('Ada Lovelace');

    expect(screen.getByTestId('bio-view')).toHaveClass(pageClass);
    expect(personRows().map(row => row.className.includes('bg-yinmn-blue'))).toEqual([
      darkMode,
      darkMode,
    ]);
  });
});
