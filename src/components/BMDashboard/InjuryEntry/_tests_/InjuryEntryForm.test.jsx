import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import InjuryEntryForm, { validateInjuryField, validateInjuryForm } from '../InjuryEntryForm';
import { ENDPOINTS } from '../../../../utils/URL';

const PROJECT_ID = '654946c8bc5772e8caf7e963';
const PROJECT_NAME = 'Building 3';

const { mockState, mockDispatch, mockPush, mockParams } = vi.hoisted(() => {
  const state = {
    theme: { darkMode: false },
    auth: {
      isAuthenticated: true,
      user: { role: 'Administrator' },
    },
    bmProjects: [],
  };

  return {
    mockState: state,
    mockDispatch: vi.fn(action => {
      if (action.type === 'SET_TEST_PROJECTS') {
        state.bmProjects = action.payload;
      }

      return action;
    }),
    mockPush: vi.fn(),
    mockParams: { projectId: '654946c8bc5772e8caf7e963' },
  };
});

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('react-redux', () => ({
  useSelector: selector => selector(mockState),
  useDispatch: () => mockDispatch,
}));

vi.mock('react-router-dom', () => ({
  useParams: () => mockParams,
  useHistory: () => ({ push: mockPush }),
}));

vi.mock('../../../../actions/bmdashboard/projectActions', () => ({
  setProjects: payload => ({
    type: 'SET_TEST_PROJECTS',
    payload,
  }),
}));

const validValues = () => ({
  date: '2025-06-15',
  severity: 'Major',
  injuryType: 'Cut',
  workerCategory: 'Electrical',
  description: 'Worker sustained a minor cut.',
});

const fillForm = () => {
  fireEvent.change(screen.getByLabelText('Incident Date'), {
    target: { value: '2025-06-15' },
  });

  fireEvent.change(screen.getByLabelText('Injury Severity'), {
    target: { value: 'Major' },
  });

  fireEvent.change(screen.getByLabelText('Injury Type'), {
    target: { value: ' Cut ' },
  });

  fireEvent.change(screen.getByLabelText('Worker Category'), {
    target: { value: ' Electrical ' },
  });

  fireEvent.change(screen.getByLabelText('Incident Description'), {
    target: { value: ' Worker sustained a minor cut. ' },
  });
};

const formatLocalDate = date => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
};

beforeEach(() => {
  vi.clearAllMocks();

  axios.get.mockReset();
  axios.post.mockReset();

  mockState.theme.darkMode = false;
  mockState.auth.isAuthenticated = true;
  mockState.auth.user.role = 'Administrator';

  mockState.bmProjects = [
    {
      _id: PROJECT_ID,
      name: PROJECT_NAME,
    },
  ];

  mockParams.projectId = PROJECT_ID;
});

describe('injury field validation', () => {
  it('rejects invalid dates, severity, and descriptions', () => {
    expect(validateInjuryField('date', '2999-01-01', PROJECT_ID)).toBe(
      'Incident date cannot be in the future.',
    );

    expect(validateInjuryField('date', '2025-02-30', PROJECT_ID)).toBe(
      'Enter a valid incident date.',
    );

    expect(validateInjuryField('severity', 'Serious', PROJECT_ID)).toBe(
      'Select a valid injury severity.',
    );

    expect(validateInjuryField('description', 'short', PROJECT_ID)).toBe(
      'Please provide at least 10 characters describing the incident.',
    );

    expect(validateInjuryField('injuryType', 'Cut123', PROJECT_ID)).toContain('letters only');

    expect(validateInjuryForm(validValues(), PROJECT_ID)).toEqual({});
  });

  it('accepts the current local calendar date', () => {
    const today = formatLocalDate(new Date());

    expect(validateInjuryField('date', today, PROJECT_ID)).toBe('');
  });

  it('rejects tomorrow in the local timezone', () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    expect(validateInjuryField('date', formatLocalDate(tomorrow), PROJECT_ID)).toBe(
      'Incident date cannot be in the future.',
    );
  });
});

describe('InjuryEntryForm', () => {
  it('renders the selected project name and required fields', () => {
    render(<InjuryEntryForm />);

    expect(screen.getByLabelText('Project')).toHaveValue(PROJECT_NAME);

    expect(screen.getByLabelText('Project')).toHaveAttribute('readonly');

    expect(screen.getByRole('button', { name: 'Save Incident' })).toBeInTheDocument();

    expect(axios.get).not.toHaveBeenCalled();
  });

  it('blocks empty submission without an API request', async () => {
    render(<InjuryEntryForm />);

    fireEvent.click(screen.getByRole('button', { name: 'Save Incident' }));

    expect(
      await screen.findByText('Please correct the highlighted fields before proceeding.'),
    ).toBeInTheDocument();

    expect(axios.post).not.toHaveBeenCalled();
  });

  it('sends a normalized payload, locks the saved form, and resets for another incident', async () => {
    axios.post.mockResolvedValue({
      status: 201,
      data: {
        message: 'Injury incident saved successfully.',
        injury: { _id: 'saved-id' },
      },
    });

    render(<InjuryEntryForm />);

    fillForm();

    fireEvent.click(screen.getByRole('button', { name: 'Save Incident' }));

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));

    expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.BM_INJURY_CREATE, {
      projectId: PROJECT_ID,
      date: '2025-06-15',
      severity: 'Major',
      injuryType: 'Cut',
      workerCategory: 'Electrical',
      description: 'Worker sustained a minor cut.',
    });

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Injury incident saved successfully.',
    );

    expect(screen.getByLabelText('Injury Type')).toBeDisabled();

    expect(screen.queryByRole('button', { name: 'Save Incident' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Add Another Incident' }));

    expect(screen.getByLabelText('Injury Type')).toHaveValue('');

    expect(screen.getByLabelText('Project')).toHaveValue(PROJECT_NAME);

    expect(screen.getByRole('button', { name: 'Save Incident' })).toBeEnabled();
  });

  it('prevents duplicate submissions while the request is pending', async () => {
    let resolveRequest;

    axios.post.mockReturnValue(
      new Promise(resolve => {
        resolveRequest = resolve;
      }),
    );

    render(<InjuryEntryForm />);

    fillForm();

    const save = screen.getByRole('button', {
      name: 'Save Incident',
    });

    fireEvent.click(save);
    fireEvent.click(save);

    expect(axios.post).toHaveBeenCalledTimes(1);

    expect(screen.getByRole('button', { name: 'Saving Incident...' })).toBeDisabled();

    resolveRequest({
      status: 201,
      data: { injury: { _id: 'saved-id' } },
    });

    await screen.findByRole('button', {
      name: 'Add Another Incident',
    });
  });

  it('displays a server error and allows retry', async () => {
    axios.post.mockRejectedValue({
      response: {
        data: { error: 'Unable to save incident.' },
      },
    });

    render(<InjuryEntryForm />);

    fillForm();

    fireEvent.click(screen.getByRole('button', { name: 'Save Incident' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to save incident.');

    expect(screen.getByRole('button', { name: 'Save Incident' })).toBeEnabled();
  });

  it('does not report success without a saved injury ID', async () => {
    axios.post.mockResolvedValue({
      status: 201,
      data: {},
    });

    render(<InjuryEntryForm />);

    fillForm();

    fireEvent.click(screen.getByRole('button', { name: 'Save Incident' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The server did not confirm that the injury was saved.',
    );
  });

  it('uses the current local date as the default and maximum date', () => {
    const today = formatLocalDate(new Date());

    render(<InjuryEntryForm />);

    const dateInput = screen.getByLabelText('Incident Date');

    expect(dateInput).toHaveValue(today);
    expect(dateInput).toHaveAttribute('max', today);
  });
});

describe('project lookup', () => {
  it('fetches the project name when the Redux store is empty', async () => {
    mockState.bmProjects = [];

    axios.get.mockResolvedValue({
      data: [
        {
          _id: PROJECT_ID,
          name: PROJECT_NAME,
        },
      ],
    });

    render(<InjuryEntryForm />);

    expect(screen.getByText('Loading project information...')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Save Incident' })).toBeDisabled();

    await waitFor(() => expect(screen.getByLabelText('Project')).toHaveValue(PROJECT_NAME));

    expect(axios.get).toHaveBeenCalledTimes(1);

    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.BM_PROJECTS);

    expect(mockDispatch).toHaveBeenCalledWith({
      type: 'SET_TEST_PROJECTS',
      payload: [
        {
          _id: PROJECT_ID,
          name: PROJECT_NAME,
        },
      ],
    });

    expect(screen.getByRole('button', { name: 'Save Incident' })).toBeEnabled();
  });

  it('fetches projects when the selected project is missing from Redux', async () => {
    mockState.bmProjects = [
      {
        _id: '654946c8bc5772e8caf7e964',
        name: 'Another Project',
      },
    ];

    axios.get.mockResolvedValue({
      data: [
        {
          _id: PROJECT_ID,
          name: PROJECT_NAME,
        },
      ],
    });

    render(<InjuryEntryForm />);

    await waitFor(() => expect(screen.getByLabelText('Project')).toHaveValue(PROJECT_NAME));

    expect(axios.get).toHaveBeenCalledTimes(1);
  });

  it('prevents submission when the selected project does not exist', async () => {
    mockState.bmProjects = [];

    axios.get.mockResolvedValue({ data: [] });

    render(<InjuryEntryForm />);

    expect(await screen.findByText('Project not found.')).toBeInTheDocument();

    expect(screen.getByLabelText('Project')).toHaveValue('');

    expect(screen.getByRole('button', { name: 'Save Incident' })).toBeDisabled();

    expect(axios.post).not.toHaveBeenCalled();
  });

  it('displays an error when project retrieval fails', async () => {
    mockState.bmProjects = [];

    axios.get.mockRejectedValue(new Error('Project request failed'));

    render(<InjuryEntryForm />);

    expect(
      await screen.findByText('Unable to load project information. Please refresh the page.'),
    ).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Save Incident' })).toBeDisabled();

    expect(axios.post).not.toHaveBeenCalled();
  });

  it('rejects an invalid project identifier without fetching projects', () => {
    mockParams.projectId = 'invalid-project-id';

    render(<InjuryEntryForm />);

    expect(screen.getByText('Invalid project identifier.')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Save Incident' })).toBeDisabled();

    expect(axios.get).not.toHaveBeenCalled();
    expect(axios.post).not.toHaveBeenCalled();
  });
});

describe('injury entry access permissions', () => {
  it.each(['Owner', 'Administrator'])('allows the %s role to access the form', role => {
    mockState.auth.user.role = role;

    render(<InjuryEntryForm />);

    expect(
      screen.getByRole('heading', {
        name: 'Injury Incident Entry',
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Save Incident',
      }),
    ).toBeEnabled();
  });

  it.each(['Volunteer', 'Manager', 'Core Team', undefined])(
    'denies direct form access for the %s role',
    role => {
      mockState.auth.user.role = role;
      mockState.bmProjects = [];

      render(<InjuryEntryForm />);

      expect(
        screen.getByRole('heading', {
          name: 'Access Denied',
        }),
      ).toBeInTheDocument();

      expect(
        screen.getByText('Only Owners and Administrators can record injury incidents.'),
      ).toBeInTheDocument();

      expect(
        screen.queryByRole('button', {
          name: 'Save Incident',
        }),
      ).not.toBeInTheDocument();

      expect(axios.get).not.toHaveBeenCalled();
      expect(axios.post).not.toHaveBeenCalled();
    },
  );

  it('allows unauthorized users to navigate back to the project', () => {
    mockState.auth.user.role = 'Volunteer';

    render(<InjuryEntryForm />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Back to Project',
      }),
    );

    expect(mockPush).toHaveBeenCalledWith(`/bmdashboard/projects/${PROJECT_ID}`);
  });
});
