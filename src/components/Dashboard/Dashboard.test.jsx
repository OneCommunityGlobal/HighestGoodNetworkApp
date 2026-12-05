import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import axios from 'axios';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '~/utils/URL';

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
  },
}));

vi.mock('../HGNForm/HGNQuestionnarieRemainder/services/questionnaireService', () => ({
  getQuestionnaireStatus: vi.fn(),
}));

import { getQuestionnaireStatus } from '../HGNForm/HGNQuestionnarieRemainder/services/questionnaireService';

vi.mock('../LeaderBoard', () => ({
  default: () => <div data-testid="leaderboard" />,
}));

vi.mock('../WeeklySummary/WeeklySummary', () => ({
  default: () => <div data-testid="weeklysummary" />,
}));

vi.mock('../Timelog/Timelog', () => ({
  default: () => <div data-testid="timelog" />,
}));

vi.mock('../SummaryBar/SummaryBar', () => ({
  default: props => <div data-testid="summarybar" data-displayuserid={props.displayUserId} />,
}));

vi.mock('./TimeOffRequestDetailModal', () => ({
  default: () => <div data-testid="timeoff" />,
}));

vi.mock('../HGNForm/HGNQuestionnarieRemainder/components/QuestionnaireReminder', () => ({
  default: () => <div data-testid="questionnaire-reminder" />,
}));

vi.mock('react-toastify', () => ({
  toast: {
    error: vi.fn(),
    warn: vi.fn(),
  },
}));

import ConnectedDashboard from './Dashboard';

const mockStore = configureMockStore();

describe('Dashboard', () => {
  let store;

  const otherUserMatch = {
    params: {
      userId: 'user2',
    },
  };

  const ownDashboardMatch = {
    params: {
      userId: 'user1',
    },
  };

  const renderDashboard = (match = ownDashboardMatch, role = 'Admin', props = {}) => {
    store = mockStore({
      auth: {
        user: {
          userid: 'user1',
          role,
          email: 'admin@example.com',
        },
      },
      theme: {
        darkMode: false,
      },
    });

    return render(
      <Provider store={store}>
        <ConnectedDashboard match={match} {...props} />
      </Provider>,
    );
  };

  beforeEach(() => {
    sessionStorage.clear();
    vi.clearAllMocks();

    axios.get.mockResolvedValue({
      data: {
        eligible: true,
      },
    });

    getQuestionnaireStatus.mockResolvedValue({
      completed: true,
    });
  });

  it.each(['Admin', 'Owner'])(
    '%s viewing another user dashboard skips questionnaire checks and loads Dashboard normally',
    async role => {
      renderDashboard(otherUserMatch, role);

      expect(await screen.findByTestId('summarybar')).toBeInTheDocument();

      expect(screen.getByTestId('summarybar')).toHaveAttribute('data-displayuserid', 'user2');

      expect(screen.getByTestId('leaderboard')).toBeInTheDocument();
      expect(screen.getByTestId('weeklysummary')).toBeInTheDocument();
      expect(screen.getByTestId('timelog')).toBeInTheDocument();
      expect(screen.getByTestId('timeoff')).toBeInTheDocument();

      // Verify that the Dropbox eligibility check was skipped.
      expect(axios.get).not.toHaveBeenCalledWith(ENDPOINTS.DROPBOX_CHECK_ACCESS, expect.anything());

      // Verify that the questionnaire completion check was skipped.
      expect(getQuestionnaireStatus).not.toHaveBeenCalled();

      // Verify that the questionnaire reminder is not displayed.
      expect(screen.queryByTestId('questionnaire-reminder')).not.toBeInTheDocument();
    },
  );

  it('renders all Dashboard child components for the logged-in user', async () => {
    renderDashboard();

    const summaryBar = await screen.findByTestId('summarybar');

    expect(summaryBar).toBeInTheDocument();
    expect(summaryBar).toHaveAttribute('data-displayuserid', 'user1');

    expect(screen.getByTestId('leaderboard')).toBeInTheDocument();
    expect(screen.getByTestId('weeklysummary')).toBeInTheDocument();
    expect(screen.getByTestId('timelog')).toBeInTheDocument();
    expect(screen.getByTestId('timeoff')).toBeInTheDocument();

    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.DROPBOX_CHECK_ACCESS, {
      params: {
        userId: 'user1',
      },
    });

    expect(getQuestionnaireStatus).toHaveBeenCalledWith('user1');

    expect(screen.queryByTestId('questionnaire-reminder')).not.toBeInTheDocument();
  });

  it('shows questionnaire reminder when logged-in user is eligible but has not completed the questionnaire', async () => {
    getQuestionnaireStatus.mockResolvedValue({
      completed: false,
    });

    renderDashboard();

    expect(await screen.findByTestId('questionnaire-reminder')).toBeInTheDocument();

    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.DROPBOX_CHECK_ACCESS, {
      params: {
        userId: 'user1',
      },
    });

    expect(getQuestionnaireStatus).toHaveBeenCalledWith('user1');

    expect(screen.queryByTestId('summarybar')).not.toBeInTheDocument();
    expect(screen.queryByTestId('leaderboard')).not.toBeInTheDocument();
    expect(screen.queryByTestId('timelog')).not.toBeInTheDocument();
  });

  it('allows Dashboard access when logged-in user is not Dropbox eligible', async () => {
    axios.get.mockResolvedValue({
      data: {
        eligible: false,
      },
    });

    renderDashboard();

    expect(await screen.findByTestId('summarybar')).toBeInTheDocument();

    expect(axios.get).toHaveBeenCalled();
    expect(getQuestionnaireStatus).not.toHaveBeenCalled();

    expect(screen.queryByTestId('questionnaire-reminder')).not.toBeInTheDocument();
  });

  it('allows Dashboard access when Dropbox eligibility API fails', async () => {
    axios.get.mockRejectedValue(new Error('Network error'));

    renderDashboard();

    expect(await screen.findByTestId('summarybar')).toBeInTheDocument();

    expect(screen.queryByTestId('questionnaire-reminder')).not.toBeInTheDocument();

    expect(getQuestionnaireStatus).not.toHaveBeenCalled();
  });

  it('toggles the Weekly Summary with mouse, Enter, and Space', () => {
    render(
      <Provider store={store}>
        <ConnectedDashboard match={match} />
      </Provider>,
    );

    const toggleControl = screen.getByRole('button');
    expect(screen.getAllByTestId('weeklysummary')).toHaveLength(1);

    fireEvent.click(toggleControl);
    expect(screen.getAllByTestId('weeklysummary')).toHaveLength(2);

    fireEvent.keyDown(toggleControl, { key: 'Enter' });
    expect(screen.getAllByTestId('weeklysummary')).toHaveLength(1);

    fireEvent.keyDown(toggleControl, { key: ' ' });
    expect(screen.getAllByTestId('weeklysummary')).toHaveLength(2);
  });

  it.each([
    ['Meta+Shift+4', { key: '4', metaKey: true, shiftKey: true }],
    ['Control+Shift+4', { key: '4', ctrlKey: true, shiftKey: true }],
    ['ArrowDown', { key: 'ArrowDown' }],
  ])('does not toggle the Weekly Summary for %s', (_, keyboardEvent) => {
    render(
      <Provider store={store}>
        <ConnectedDashboard match={match} />
      </Provider>,
    );

    fireEvent.keyDown(screen.getByRole('button'), keyboardEvent);

    expect(screen.getAllByTestId('weeklysummary')).toHaveLength(1);
  });

  it('shows and clears the PM Resource Dashboard permission denied toast state', async () => {
    const location = {
      pathname: '/dashboard',
      state: {
        from: {
          pathname: '/pm/dashboard/resources',
        },
        permissionDeniedMessage: 'You do not have access to the Resource Dashboard.',
      },
    };

    const history = {
      replace: vi.fn(),
    };

    renderDashboard(ownDashboardMatch, 'Admin', { location, history });

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(
        'Permission Denied: You do not have access to the Resource Dashboard.',
      );
    });

    expect(history.replace).toHaveBeenCalledWith({
      ...location,
      state: {
        from: {
          pathname: '/pm/dashboard/resources',
        },
      },
    });
  });

  it('does not show a permission denied toast during normal dashboard navigation', async () => {
    renderDashboard(ownDashboardMatch, 'Admin', {
      location: {
        pathname: '/dashboard',
        state: undefined,
      },
      history: {
        replace: vi.fn(),
      },
    });

    await waitFor(() => {
      expect(getQuestionnaireStatus).toHaveBeenCalledWith('user1');
    });

    expect(toast.error).not.toHaveBeenCalled();
  });
});
