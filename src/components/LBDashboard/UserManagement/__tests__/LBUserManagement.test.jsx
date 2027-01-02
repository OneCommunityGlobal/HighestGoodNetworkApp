import { render, screen, fireEvent, waitFor, within, act } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import { createStore, applyMiddleware, combineReducers } from 'redux';
import thunk from 'redux-thunk';
import { Router } from 'react-router-dom';
import { createMemoryHistory } from 'history';
import axios from 'axios';
import LBUserManagement, { validateEditForm } from '../LBUserManagement';
import httpService from '../../../../services/httpService';
import {
  lbUserManagementReducer,
  initialState,
} from '../../../../reducers/listBidDashboard/userManagementReducer';
import {
  getBearerToken,
  getAuthHeaders,
  parseApiError,
  normalizeUsersResponse,
  setLBUsersPage,
  setLBUsersLimit,
  setLBUsersSearch,
  clearLBUsersError,
} from '../../../../actions/lbdashboard/userManagementActions';
import {
  FETCH_LB_USERS_REQUEST,
  FETCH_LB_USERS_SUCCESS,
  FETCH_LB_USERS_FAILURE,
  UPDATE_LB_USER_REQUEST,
  UPDATE_LB_USER_SUCCESS,
  UPDATE_LB_USER_FAILURE,
  DELETE_LB_USER_REQUEST,
  DELETE_LB_USER_SUCCESS,
  DELETE_LB_USER_FAILURE,
} from '../../../../constants/lbDashboard/userManagementConstants';
import { themeReducer } from '../../../../reducers/themeReducer';
import { authReducer } from '../../../../reducers/authReducer';

vi.mock('axios');

const mockUsers = [
  {
    _id: 'user-1',
    firstName: 'Alice',
    lastName: 'Anderson',
    email: 'alice@example.com',
    phone: '5550101',
    createdAt: '2026-01-15T10:30:00.000Z',
  },
  {
    _id: 'user-2',
    firstName: 'Bob',
    lastName: 'Builder',
    email: 'bob@example.com',
    phone: '5550202',
    createdAt: '2026-02-20T14:00:00.000Z',
  },
];

const createTestStore = (preloadedState = {}) => {
  const rootReducer = combineReducers({
    auth: authReducer,
    theme: themeReducer,
    lbUserManagement: lbUserManagementReducer,
  });

  return createStore(
    rootReducer,
    {
      auth: {
        isAuthenticated: true,
        user: { role: 'Administrator', access: { canAccessLBPortal: true } },
      },
      theme: { darkMode: false },
      ...preloadedState,
    },
    applyMiddleware(thunk),
  );
};

const renderWithProviders = (
  ui,
  { store = createTestStore(), history = createMemoryHistory() } = {},
) => {
  return {
    store,
    history,
    ...render(
      <Provider store={store}>
        <Router history={history}>{ui}</Router>
      </Provider>,
    ),
  };
};

describe('LBUserManagement Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockReset();
    axios.patch.mockReset();
    axios.delete.mockReset();
    localStorage.clear();
    localStorage.setItem('token', 'admin-jwt-token-123');
  });

  it('fetches and displays users with required table columns and attaches Bearer token', async () => {
    axios.get.mockResolvedValueOnce({
      data: {
        users: mockUsers,
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
      },
    });

    renderWithProviders(<LBUserManagement />);

    expect(screen.getByText('First Name')).toBeInTheDocument();
    expect(screen.getByText('Last Name')).toBeInTheDocument();
    expect(screen.getByText('Email')).toBeInTheDocument();
    expect(screen.getByText('Phone')).toBeInTheDocument();
    expect(screen.getByText('Created At')).toBeInTheDocument();
    expect(screen.getByText('Actions')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
      expect(screen.getByText('Anderson')).toBeInTheDocument();
      expect(screen.getByText('alice@example.com')).toBeInTheDocument();
      expect(screen.getByText('5550101')).toBeInTheDocument();
      expect(screen.getByText('Bob')).toBeInTheDocument();
      expect(screen.getByText('bob@example.com')).toBeInTheDocument();
    });

    expect(axios.get).toHaveBeenCalledTimes(1);
    const [calledUrl, calledConfig] = axios.get.mock.calls[0];
    expect(calledUrl).toContain('/lbdashboard/admin/users?page=1&limit=10');
    expect(calledConfig.headers.Authorization).toBe('Bearer admin-jwt-token-123');
  });

  it('debounces rapid search keystrokes, avoids duplicate fetch on submit, and clears search cleanly', async () => {
    axios.get
      .mockResolvedValueOnce({
        data: { users: mockUsers, page: 1, limit: 10, total: 2, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        data: { users: [mockUsers[0]], page: 1, limit: 10, total: 1, totalPages: 1 },
      })
      .mockResolvedValueOnce({
        data: { users: mockUsers, page: 1, limit: 10, total: 2, totalPages: 1 },
      });

    renderWithProviders(<LBUserManagement />);

    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
    });
    expect(axios.get).toHaveBeenCalledTimes(1);

    // Rapid typing should not fire per-keystroke requests before debounce elapses
    const searchInput = screen.getByPlaceholderText(/search by name or email/i);
    fireEvent.change(searchInput, { target: { value: 'a' } });
    fireEvent.change(searchInput, { target: { value: 'al' } });
    fireEvent.change(searchInput, { target: { value: 'alice' } });
    expect(axios.get).toHaveBeenCalledTimes(1);

    // Submitting cancels pending debounce and triggers exactly one search request
    const searchBtn = screen.getByRole('button', { name: /^search$/i });
    fireEvent.click(searchBtn);

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(2);
    });
    expect(axios.get.mock.calls[1][0]).toContain(
      '/lbdashboard/admin/users?page=1&limit=10&search=alice',
    );

    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
      expect(screen.queryByText('Bob')).not.toBeInTheDocument();
    });

    // Wait past debounce window to confirm no duplicate follow-up request fired
    await act(async () => {
      await new Promise(resolve => {
        setTimeout(resolve, 350);
      });
    });
    expect(axios.get).toHaveBeenCalledTimes(2);

    // Clear search triggers one reset fetch
    const clearBtn = screen.getByRole('button', { name: /clear search/i });
    fireEvent.click(clearBtn);
    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
      expect(screen.getByText('Bob')).toBeInTheDocument();
    });
  });

  it('debounces search typing and ignores stale out-of-order responses', async () => {
    let resolveStaleSearch;
    const stalePromise = new Promise(resolve => {
      resolveStaleSearch = resolve;
    });

    axios.get
      .mockResolvedValueOnce({
        data: { users: mockUsers, page: 1, limit: 10, total: 2, totalPages: 1 },
      })
      .mockReturnValueOnce(stalePromise)
      .mockResolvedValueOnce({
        data: { users: [mockUsers[1]], page: 1, limit: 10, total: 1, totalPages: 1 },
      });

    const { store } = renderWithProviders(<LBUserManagement />);

    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/search by name or email/i);
    // Start slow search #1 via debounce
    fireEvent.change(searchInput, { target: { value: 'alice' } });
    await act(async () => {
      await new Promise(resolve => {
        setTimeout(resolve, 400);
      });
    });
    expect(store.getState().lbUserManagement.search).toBe('alice');
    expect(axios.get).toHaveBeenCalledTimes(2);

    // Immediately trigger newer search #2 before #1 resolves
    fireEvent.change(searchInput, { target: { value: 'bob' } });
    fireEvent.click(screen.getByRole('button', { name: /^search$/i }));

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
      expect(screen.getByText('Bob')).toBeInTheDocument();
      expect(screen.queryByText('Alice')).not.toBeInTheDocument();
    });

    // Now resolve the older/stale search #1 late — results must NOT overwrite Bob
    await act(async () => {
      resolveStaleSearch({
        data: { users: [mockUsers[0]], page: 1, limit: 10, total: 1, totalPages: 1 },
      });
      await Promise.resolve();
    });

    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.queryByText('Alice')).not.toBeInTheDocument();
  });

  it('supports pagination controls for page navigation and limit changes', async () => {
    axios.get
      .mockResolvedValueOnce({
        data: { users: mockUsers, page: 1, limit: 10, total: 25, totalPages: 3 },
      })
      .mockResolvedValueOnce({
        data: {
          users: [
            {
              _id: 'user-3',
              firstName: 'Charlie',
              lastName: 'Clark',
              email: 'charlie@example.com',
              phone: '5550303',
              createdAt: '2026-03-10T09:00:00.000Z',
            },
          ],
          page: 2,
          limit: 10,
          total: 25,
          totalPages: 3,
        },
      })
      .mockResolvedValueOnce({
        data: { users: mockUsers, page: 1, limit: 20, total: 25, totalPages: 2 },
      });

    renderWithProviders(<LBUserManagement />);

    await waitFor(() => {
      expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    });

    const nextBtn = screen.getByRole('button', { name: /next page/i });
    fireEvent.click(nextBtn);

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(2);
      expect(screen.getByText('Charlie')).toBeInTheDocument();
    });
    expect(axios.get.mock.calls[1][0]).toContain('/lbdashboard/admin/users?page=2&limit=10');

    const limitSelect = screen.getByLabelText(/rows per page/i);
    fireEvent.change(limitSelect, { target: { value: '20' } });

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledTimes(3);
    });
    expect(axios.get.mock.calls[2][0]).toContain('/lbdashboard/admin/users?page=1&limit=20');
  });

  it('validates edit form and edits user details via PATCH /lbdashboard/admin/users/:id', async () => {
    axios.get.mockResolvedValueOnce({
      data: { users: mockUsers, page: 1, limit: 10, total: 2, totalPages: 1 },
    });

    axios.patch.mockResolvedValueOnce({
      data: {
        user: {
          ...mockUsers[0],
          firstName: 'Alicia',
          phone: '5559999',
        },
      },
    });

    renderWithProviders(<LBUserManagement />);

    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
    });

    const row = screen.getByTestId('user-row-user-1');
    const editBtn = within(row).getByRole('button', { name: /edit/i });
    fireEvent.click(editBtn);

    const firstNameInput = await screen.findByLabelText(/first name/i);
    const lastNameInput = screen.getByLabelText(/last name/i);
    const emailInput = screen.getByLabelText(/email/i);
    const phoneInput = screen.getByLabelText(/phone/i);
    expect(firstNameInput).toHaveValue('Alice');

    // Trigger required and format validation errors (including empty phone)
    fireEvent.change(firstNameInput, { target: { name: 'firstName', value: '' } });
    fireEvent.change(lastNameInput, { target: { name: 'lastName', value: '' } });
    fireEvent.change(emailInput, { target: { name: 'email', value: 'bad-email' } });
    fireEvent.change(phoneInput, { target: { name: 'phone', value: '' } });
    const saveBtn = screen.getByRole('button', { name: /save changes/i });
    fireEvent.click(saveBtn);

    expect(await screen.findByText('First name is required.')).toBeInTheDocument();
    expect(screen.getByText('Last name is required.')).toBeInTheDocument();
    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('Phone number is required (7 to 15 digits).')).toBeInTheDocument();
    expect(axios.patch).not.toHaveBeenCalled();

    // Fix inputs and submit
    fireEvent.change(firstNameInput, { target: { name: 'firstName', value: 'Alicia' } });
    fireEvent.change(lastNameInput, { target: { name: 'lastName', value: 'Anderson' } });
    fireEvent.change(emailInput, { target: { name: 'email', value: 'alice@example.com' } });
    fireEvent.change(phoneInput, { target: { name: 'phone', value: '5559999' } });

    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledTimes(1);
    });

    const [patchUrl, patchPayload, patchConfig] = axios.patch.mock.calls[0];
    expect(patchUrl).toContain('/lbdashboard/admin/users/user-1');
    expect(patchPayload).toEqual({
      firstName: 'Alicia',
      lastName: 'Anderson',
      email: 'alice@example.com',
      phone: '5559999',
    });
    expect(patchConfig.headers.Authorization).toBe('Bearer admin-jwt-token-123');

    await waitFor(() => {
      expect(screen.getByText('Alicia')).toBeInTheDocument();
      expect(screen.getByText('5559999')).toBeInTheDocument();
    });
  });

  it('allows saving an edited user whose phone includes +1 and formatting characters', async () => {
    const formattedPhoneUser = {
      ...mockUsers[0],
      phone: '+1 555-123-4567',
    };
    axios.get.mockResolvedValueOnce({
      data: { users: [formattedPhoneUser], page: 1, limit: 10, total: 1, totalPages: 1 },
    });
    axios.patch.mockResolvedValueOnce({
      data: {
        user: {
          ...formattedPhoneUser,
          firstName: 'Alicia',
        },
      },
    });

    renderWithProviders(<LBUserManagement />);

    await waitFor(() => {
      expect(screen.getByText('+1 555-123-4567')).toBeInTheDocument();
    });

    fireEvent.click(
      within(screen.getByTestId('user-row-user-1')).getByRole('button', { name: /edit/i }),
    );
    const firstNameInput = await screen.findByLabelText(/first name/i);
    fireEvent.change(firstNameInput, { target: { name: 'firstName', value: 'Alicia' } });
    fireEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledTimes(1);
    });
    expect(axios.patch.mock.calls[0][1]).toEqual({
      firstName: 'Alicia',
      lastName: 'Anderson',
      email: 'alice@example.com',
      phone: '+1 555-123-4567',
    });
  });

  it('surfaces backend 400 { errors } validation messages in edit modal', async () => {
    axios.get.mockResolvedValueOnce({
      data: { users: mockUsers, page: 1, limit: 10, total: 2, totalPages: 1 },
    });

    axios.patch.mockRejectedValueOnce({
      message: 'Request failed with status code 400',
      response: {
        status: 400,
        data: {
          errors: {
            email: 'Email already in use.',
            phone: 'Phone must be 7-15 digits.',
          },
        },
      },
    });

    renderWithProviders(<LBUserManagement />);

    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
    });

    fireEvent.click(
      within(screen.getByTestId('user-row-user-1')).getByRole('button', { name: /edit/i }),
    );
    fireEvent.click(await screen.findByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Email already in use.; Phone must be 7-15 digits.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Email already in use.')).toBeInTheDocument();
      expect(screen.getByText('Phone must be 7-15 digits.')).toBeInTheDocument();
    });
  });

  it('confirms and deletes a user via DELETE /lbdashboard/admin/users/:id', async () => {
    axios.get.mockResolvedValueOnce({
      data: { users: mockUsers, page: 1, limit: 10, total: 2, totalPages: 1 },
    });

    axios.delete.mockResolvedValueOnce({
      data: { message: 'User deleted successfully' },
    });

    renderWithProviders(<LBUserManagement />);

    await waitFor(() => {
      expect(screen.getByText('Bob')).toBeInTheDocument();
    });

    const row = screen.getByTestId('user-row-user-2');
    const deleteBtn = within(row).getByRole('button', { name: /delete/i });
    fireEvent.click(deleteBtn);

    expect(await screen.findByText(/confirm delete user/i)).toBeInTheDocument();
    const confirmBtn = screen.getByRole('button', { name: /confirm delete/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledTimes(1);
    });

    const [deleteUrl, deleteConfig] = axios.delete.mock.calls[0];
    expect(deleteUrl).toContain('/lbdashboard/admin/users/user-2');
    expect(deleteConfig.headers.Authorization).toBe('Bearer admin-jwt-token-123');

    await waitFor(() => {
      expect(screen.queryByText('bob@example.com')).not.toBeInTheDocument();
    });
  });

  it('handles 401 Unauthorized error state by showing warning and redirecting to /login', async () => {
    axios.get.mockRejectedValueOnce({
      response: {
        status: 401,
        data: { message: 'Invalid or expired token' },
      },
    });

    const history = createMemoryHistory({ initialEntries: ['/lbdashboard/admin/users'] });
    renderWithProviders(<LBUserManagement />, { history });

    await waitFor(() => {
      expect(screen.getByText(/401 Unauthorized/i)).toBeInTheDocument();
    });
    expect(history.location.pathname).toBe('/login');
  });

  it('handles 403 Forbidden error state by displaying access-denied warning', async () => {
    axios.get.mockRejectedValueOnce({
      response: {
        status: 403,
        data: { message: 'Admin privileges required' },
      },
    });

    const history = createMemoryHistory({ initialEntries: ['/lbdashboard/admin/users'] });
    renderWithProviders(<LBUserManagement />, { history });

    await waitFor(() => {
      expect(screen.getByText(/403 Forbidden/i)).toBeInTheDocument();
      expect(screen.getByText(/Admin privileges required/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /return to dashboard/i }));
    expect(history.location.pathname).toBe('/lbdashboard');
  });

  it('handles generic server error and retry button in dark mode', async () => {
    axios.get
      .mockRejectedValueOnce({
        response: { status: 500, data: 'Internal Server Error' },
      })
      .mockResolvedValueOnce({
        data: mockUsers,
      });

    const store = createTestStore({ theme: { darkMode: true } });
    renderWithProviders(<LBUserManagement />, { store });

    await waitFor(() => {
      expect(screen.getByText(/Internal Server Error/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /retry/i }));

    await waitFor(() => {
      expect(screen.getByText('Alice')).toBeInTheDocument();
    });
  });
});

describe('LBUserManagement Actions & Reducer Helpers', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('formats Bearer tokens and auth headers without mutating global httpService.setjwt', () => {
    const setJwtSpy = vi.spyOn(httpService, 'setjwt');

    expect(getBearerToken()).toBe('');
    expect(getAuthHeaders()).toEqual({});

    localStorage.setItem('token', 'Bearer existing-bearer');
    expect(getBearerToken()).toBe('Bearer existing-bearer');
    expect(getAuthHeaders()).toEqual({ Authorization: 'Bearer existing-bearer' });
    expect(setJwtSpy).not.toHaveBeenCalled();

    setJwtSpy.mockRestore();
  });

  it('parses API errors for 400 { errors }, 401, 403, and generic errors', () => {
    expect(
      parseApiError(
        {
          message: 'Request failed with status code 400',
          response: {
            status: 400,
            data: {
              errors: {
                firstName: 'First name must contain letters only.',
                phone: 'Phone must be 7 to 15 digits.',
              },
            },
          },
        },
        'Fallback',
      ),
    ).toEqual({
      status: 400,
      message: 'First name must contain letters only.; Phone must be 7 to 15 digits.',
      fieldErrors: {
        firstName: 'First name must contain letters only.',
        phone: 'Phone must be 7 to 15 digits.',
      },
    });

    expect(parseApiError({ response: { status: 401 } }, 'Fallback')).toEqual({
      status: 401,
      message: '401 Unauthorized: Your session has expired or is invalid. Please log in again.',
    });
    expect(parseApiError({ response: { status: 403 } }, 'Fallback')).toEqual({
      status: 403,
      message:
        '403 Forbidden: Access Denied. Administrator privileges are required to manage users.',
    });
    expect(parseApiError(new Error('Network down'), 'Fallback')).toEqual({
      status: null,
      message: 'Network down',
    });
  });

  it('validateEditForm accepts formatted 7-15 digit phones and rejects invalid names or digit counts', () => {
    expect(
      validateEditForm({
        firstName: 'Anne-Marie',
        lastName: 'José',
        email: 'valid@example.com',
        phone: '123456',
      }),
    ).toEqual({
      firstName: 'First name must contain letters only (A-Z).',
      lastName: 'Last name must contain letters only (A-Z).',
      phone: 'Phone number must be 7 to 15 digits.',
    });

    expect(
      validateEditForm({
        firstName: 'A',
        lastName: 'B',
        email: 'valid@example.com',
        phone: '+1 123-45',
      }),
    ).toEqual({
      firstName: 'First name must be at least 2 letters.',
      lastName: 'Last name must be at least 2 letters.',
      phone: 'Phone number must be 7 to 15 digits.',
    });

    expect(
      validateEditForm({
        firstName: 'Mary Jane',
        lastName: 'Van Der Berg',
        email: 'valid@example.com',
        phone: '',
      }),
    ).toEqual({
      firstName: 'First name must contain letters only (A-Z).',
      lastName: 'Last name must contain letters only (A-Z).',
      phone: 'Phone number is required (7 to 15 digits).',
    });

    expect(
      validateEditForm({
        firstName: 'Alice',
        lastName: 'Anderson',
        email: 'alice@example.com',
        phone: '1234567890123456',
      }),
    ).toEqual({
      phone: 'Phone number must be 7 to 15 digits.',
    });

    [
      '+1 555-123-4567',
      '+15551234567',
      '(555) 123-4567',
      '555.123.4567',
      '555-0101',
      '1234567890',
    ].forEach(validPhone => {
      expect(
        validateEditForm({
          firstName: 'Alice',
          lastName: 'Anderson',
          email: 'alice@example.com',
          phone: validPhone,
        }),
      ).toEqual({});
    });
  });

  it('normalizes array and object user responses', () => {
    const fromArray = normalizeUsersResponse(mockUsers, 1, 10);
    expect(fromArray.users).toHaveLength(2);
    expect(fromArray.total).toBe(2);

    const fromNested = normalizeUsersResponse(
      { data: { items: mockUsers, pagination: { page: 2, limit: 5, total: 12, totalPages: 3 } } },
      2,
      5,
    );
    expect(fromNested.users).toHaveLength(2);
    expect(fromNested.page).toBe(2);
    expect(fromNested.totalPages).toBe(3);
  });

  it('handles all reducer action types accurately', () => {
    let state = lbUserManagementReducer(undefined, {});
    expect(state).toEqual(initialState);

    state = lbUserManagementReducer(state, { type: FETCH_LB_USERS_REQUEST });
    expect(state.loading).toBe(true);

    state = lbUserManagementReducer(state, {
      type: FETCH_LB_USERS_SUCCESS,
      payload: { users: mockUsers, page: 1, limit: 10, total: 2, totalPages: 1, search: '' },
    });
    expect(state.loading).toBe(false);
    expect(state.users).toHaveLength(2);

    state = lbUserManagementReducer(state, { type: UPDATE_LB_USER_REQUEST });
    expect(state.actionLoading).toBe(true);

    state = lbUserManagementReducer(state, {
      type: UPDATE_LB_USER_SUCCESS,
      payload: { userId: 'user-1', updatedUser: { firstName: 'UpdatedAlice' } },
    });
    expect(state.users[0].firstName).toBe('UpdatedAlice');

    state = lbUserManagementReducer(state, { type: DELETE_LB_USER_REQUEST });
    expect(state.actionLoading).toBe(true);

    state = lbUserManagementReducer(state, {
      type: DELETE_LB_USER_SUCCESS,
      payload: 'user-2',
    });
    expect(state.users).toHaveLength(1);
    expect(state.total).toBe(1);

    state = lbUserManagementReducer(state, {
      type: FETCH_LB_USERS_FAILURE,
      payload: { message: 'Unauthorized', status: 401 },
    });
    expect(state.error).toBe('Unauthorized');
    expect(state.errorStatus).toBe(401);

    state = lbUserManagementReducer(state, {
      type: UPDATE_LB_USER_FAILURE,
      payload: { message: 'Forbidden', status: 403 },
    });
    expect(state.errorStatus).toBe(403);

    state = lbUserManagementReducer(state, {
      type: DELETE_LB_USER_FAILURE,
      payload: { message: 'Delete error', status: 500 },
    });
    expect(state.error).toBe('Delete error');

    state = lbUserManagementReducer(state, setLBUsersPage(3));
    expect(state.page).toBe(3);

    state = lbUserManagementReducer(state, setLBUsersLimit(20));
    expect(state.limit).toBe(20);
    expect(state.page).toBe(1);

    state = lbUserManagementReducer(state, setLBUsersSearch('bob'));
    expect(state.search).toBe('bob');

    state = lbUserManagementReducer(state, clearLBUsersError());
    expect(state.error).toBeNull();
    expect(state.errorStatus).toBeNull();
  });
});
