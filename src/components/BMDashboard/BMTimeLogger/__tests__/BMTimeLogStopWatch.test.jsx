import axios from 'axios';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BMTimeLogStopWatch from '../BMTimeLogStopWatch';

vi.mock('axios');

const mockStore = configureMockStore([thunk]);

const renderStopwatch = status => {
  const store = mockStore({
    bmTimeLogger: {
      bmTimeLogs: {
        member_project: status ? { _id: 'log', status } : null,
      },
    },
  });

  render(
    <Provider store={store}>
      <BMTimeLogStopWatch projectId="project" memberId="member" />
    </Provider>,
  );
};

const getStopButton = () => screen.getByRole('button', { name: /^stop$/i });

describe('BM Time Logger Stop control', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    axios.get.mockResolvedValue({ data: [] });
  });

  it('disables Stop without an active session', () => {
    renderStopwatch();
    expect(getStopButton()).toBeDisabled();
  });

  it.each(['ongoing', 'paused'])('enables Stop for a restored %s session', status => {
    renderStopwatch(status);
    expect(getStopButton()).toBeEnabled();
  });

  it('shows a failed save and lets the user retry', async () => {
    axios.post.mockRejectedValueOnce(new Error('Network error')).mockResolvedValueOnce({
      data: { timeLog: { _id: 'log', status: 'completed', totalElapsedTime: 9250 } },
    });

    renderStopwatch('paused');
    const stopButton = getStopButton();
    await userEvent.click(stopButton);

    expect(await screen.findByText('Failed to stop timer')).toBeInTheDocument();
    expect(screen.queryByText('Time logged successfully')).toBeNull();
    expect(stopButton).toBeEnabled();

    await userEvent.click(stopButton);
    expect(await screen.findByText('Time logged successfully')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '00:00:09' })).toBeInTheDocument();
    expect(axios.post).toHaveBeenCalledTimes(2);
  });
});
