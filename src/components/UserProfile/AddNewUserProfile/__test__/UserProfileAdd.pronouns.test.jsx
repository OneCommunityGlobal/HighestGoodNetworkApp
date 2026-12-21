import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { vi } from 'vitest';
import configureMockStore from 'redux-mock-store';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import thunk from 'redux-thunk';
import axios from 'axios';
import UserProfileAdd from '../UserProfileAdd';
import {
  authMock,
  rolesMock,
  userProfileMock,
  allProjectsMock,
} from '../../../../__tests__/mockStates.js';

vi.mock('axios');
vi.mock('react-toastify', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warn: vi.fn() },
}));

const store = configureMockStore([thunk])({
  auth: authMock,
  userProfile: userProfileMock,
  role: rolesMock.role,
  allProjects: allProjectsMock,
  userProjects: { projects: [] },
  theme: { darkMode: false },
});

const renderForm = () =>
  render(
    <Provider store={store}>
      <MemoryRouter>
        <UserProfileAdd />
      </MemoryRouter>
    </Provider>,
  );

describe('Create User pronouns field', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: [] });
  });

  it('marks Pronouns as required and has no empty choice', () => {
    renderForm();

    expect(screen.getByText('Pronouns')).toHaveTextContent('Pronouns *');
    expect(screen.getByRole('option', { name: 'Select pronouns' })).toBeDisabled();
  });

  it('shows an error after submitting without pronouns and clears it once one is chosen', () => {
    renderForm();

    fireEvent.click(screen.getByRole('button', { name: /create/i }));
    expect(screen.getByText('Pronouns are required')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Pronouns/), { target: { value: 'They/Them' } });
    expect(screen.queryByText('Pronouns are required')).not.toBeInTheDocument();
  });
});
