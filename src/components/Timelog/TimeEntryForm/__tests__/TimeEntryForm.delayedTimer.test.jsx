import React from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import thunk from 'redux-thunk';
import configureMockStore from 'redux-mock-store';
import {
  authMock,
  userProfileMock,
  timeEntryMock,
  userProjectMock,
  rolesMock,
} from '../../../../__tests__/mockStates';
import { renderWithProvider } from '../../../../__tests__/utils';
import TimeEntryForm from '../TimeEntryForm';

vi.mock('../../../../actions/timeEntries', async () => {
  const actual = await vi.importActual('../../../../actions/timeEntries');
  return {
    __esModule: true,
    ...actual,
    postTimeEntry: vi.fn(() => () => Promise.resolve({ status: 200 })),
  };
});

const { postTimeEntry } = await import('../../../../actions/timeEntries');

vi.mock('axios', async () => {
  const actual = await vi.importActual('axios');
  return {
    __esModule: true,
    ...actual,
    get: vi.fn(url => {
      if (url.includes('/userProjects')) return Promise.resolve({ data: userProjectMock.projects });
      if (url.includes('/tasks')) return Promise.resolve({ data: [] });
      if (url.includes('/userProfile')) return Promise.resolve({ data: userProfileMock });
      return Promise.resolve({ data: [] });
    }),
  };
});

const mockStore = configureMockStore([thunk]);

describe('<TimeEntryForm from="Timer"> delayed elapsed time', () => {
  const baseData = { ...timeEntryMock.weeks[0][0], hours: 1, minutes: 43 };
  let store;
  let sendStop;
  let sendGetTimerAndConfirm;

  beforeEach(() => {
    vi.clearAllMocks();
    sendStop = vi.fn(async () => true);
    sendGetTimerAndConfirm = vi.fn(async () => ({
      started: true,
      paused: true,
      time: 0,
      goal: 5 * 60 * 60 * 1000,
      startAt: null,
    }));
    store = mockStore({
      auth: authMock,
      userProjects: {
        ...userProjectMock,
        projects: Array.isArray(userProjectMock.projects) ? userProjectMock.projects : [],
      },
      userProfile: userProfileMock,
      role: rolesMock,
      theme: { darkMode: false },
    });
    store.dispatch = vi.fn(action =>
      typeof action === 'function' ? action(store.dispatch, store.getState) : action,
    );
  });

  const renderForm = (overrides = {}) =>
    renderWithProvider(
      <TimeEntryForm
        from="Timer"
        edit={false}
        data={baseData}
        toggle={vi.fn()}
        isOpen
        timerConnected
        sendStop={sendStop}
        sendGetTimerAndConfirm={sendGetTimerAndConfirm}
        sessionId="session-1"
        {...overrides}
      />,
      { store },
    );

  it('saves the full five hours after the completed timer sat idle before logging', async () => {
    renderForm();
    await userEvent.click(await screen.findByRole('button', { name: /^submit$/i }));

    await waitFor(() => expect(postTimeEntry).toHaveBeenCalled());
    const [savedPayload] = postTimeEntry.mock.calls[0];
    expect(savedPayload.hours).toBe(5);
    expect(savedPayload.minutes).toBe(0);
    expect(sendGetTimerAndConfirm).toHaveBeenCalledTimes(1);
  });

  it('uses server elapsed time instead of stale local values', async () => {
    sendGetTimerAndConfirm.mockResolvedValue({
      started: true,
      paused: true,
      time: 0,
      goal: 2.5 * 60 * 60 * 1000,
      startAt: null,
    });
    renderForm();
    await userEvent.click(await screen.findByRole('button', { name: /^submit$/i }));

    await waitFor(() => expect(postTimeEntry).toHaveBeenCalled());
    const [savedPayload] = postTimeEntry.mock.calls[0];
    expect(savedPayload.hours).toBe(2);
    expect(savedPayload.minutes).toBe(30);
  });

  it('does not save when another tab already stopped the session', async () => {
    sendGetTimerAndConfirm.mockResolvedValue({ started: false });
    renderForm();
    await userEvent.click(await screen.findByRole('button', { name: /^submit$/i }));

    await waitFor(() => expect(sendGetTimerAndConfirm).toHaveBeenCalled());
    expect(postTimeEntry).not.toHaveBeenCalled();
    expect(sendStop).not.toHaveBeenCalled();
  });
});
