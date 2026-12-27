import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { vi } from 'vitest';
import thunk from 'redux-thunk';
import configureMockStore from 'redux-mock-store';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import httpService from '~/services/httpService';
import TeamMemberTask from '~/components/TeamMemberTasks/TeamMemberTask';
import { authMock, rolesMock, userProfileMock, themeMock } from '../../../__tests__/mockStates.js';

vi.mock('~/services/httpService', () => ({
  default: { patch: vi.fn() },
}));
vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const ownRow = {
  name: 'Dev Admin',
  personId: authMock.user.userid,
  role: 'Administrator',
  pronouns: 'He/Him',
  tasks: [],
  totaltangibletime_hrs: 10,
  totaltime_hrs: 0,
  weeklycommittedHours: 10,
};

const store = configureMockStore([thunk])({
  auth: authMock,
  userProfile: userProfileMock,
  role: rolesMock.role,
  theme: themeMock,
});

const renderRow = onPronounsSaved =>
  render(
    <Provider store={store}>
      <MemoryRouter>
        <table>
          <tbody>
            <TeamMemberTask
              user={ownRow}
              handleMarkAsDoneModal={vi.fn()}
              handleRemoveFromTaskModal={vi.fn()}
              handleOpenTaskNotificationModal={vi.fn()}
              handleTaskModalOption={vi.fn()}
              userRole={ownRow.role}
              userId={ownRow.personId}
              updateTaskStatus={vi.fn()}
              onPronounsSaved={onPronounsSaved}
            />
          </tbody>
        </table>
      </MemoryRouter>
    </Provider>,
  );

describe('TeamMemberTask pronouns', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('passes saved pronouns up so the task list store stays current', async () => {
    httpService.patch.mockResolvedValue({ data: { pronouns: 'They/Them' } });
    const onPronounsSaved = vi.fn();
    renderRow(onPronounsSaved);

    fireEvent.click(screen.getByRole('button', { name: 'Edit pronouns' }));
    fireEvent.change(screen.getByLabelText('Pronouns'), { target: { value: 'They/Them' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onPronounsSaved).toHaveBeenCalledWith(ownRow.personId, 'They/Them'));
    expect(screen.getByText('(They/Them)')).toBeInTheDocument();
  });
});
