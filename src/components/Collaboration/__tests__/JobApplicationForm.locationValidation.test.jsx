import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import JobApplicationForm from '../JobApplicationForm/JobApplicationForm';

vi.mock('axios');

const mockStore = {
  getState: () => ({ theme: { darkMode: false }, auth: { user: {} } }),
  subscribe: () => () => {},
  dispatch: vi.fn(),
};

const renderForm = () =>
  render(
    <Provider store={mockStore}>
      <MemoryRouter initialEntries={['/job-application']}>
        <JobApplicationForm />
      </MemoryRouter>
    </Provider>,
  );

const INVALID_LOCATION_MESSAGE = 'Please enter a valid location (e.g., Charlotte, NC).';

const typeLocationAndBlur = value => {
  const input = screen.getByLabelText(/^Location/);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
  return input;
};

describe('JobApplicationForm location field', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: [] });
  });

  it('shows an error on blur when the location is only numbers and symbols', () => {
    renderForm();
    const input = typeLocationAndBlur('12345!!!');

    expect(screen.getByText(INVALID_LOCATION_MESSAGE)).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('clears the error as soon as the applicant edits the location', () => {
    renderForm();
    const input = typeLocationAndBlur('12345!!!');

    fireEvent.change(input, { target: { value: 'Charlotte' } });

    expect(screen.queryByText(INVALID_LOCATION_MESSAGE)).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  it('stays quiet on blur for a valid location', () => {
    renderForm();
    const input = typeLocationAndBlur('Charlotte, NC');

    expect(screen.queryByText(INVALID_LOCATION_MESSAGE)).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  it('does not show an error when the applicant leaves the field empty', () => {
    renderForm();
    typeLocationAndBlur('');

    expect(screen.queryByText('Location is required.')).not.toBeInTheDocument();
  });
});
