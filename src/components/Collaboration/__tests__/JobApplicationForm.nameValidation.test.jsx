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

const typeAndBlur = (labelPattern, value) => {
  const input = screen.getByLabelText(labelPattern);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
  return input;
};

const NAME_FIELDS = [
  { label: /^First Name/, name: 'First name' },
  { label: /^Last Name/, name: 'Last name' },
];

describe('JobApplicationForm name fields', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: [] });
  });

  describe.each(NAME_FIELDS)('$name', ({ label, name }) => {
    it('shows an error on blur when the name has numbers and symbols', () => {
      renderForm();
      const input = typeAndBlur(label, '12345!!!');

      expect(screen.getByRole('alert')).toHaveTextContent(
        `${name} may contain only letters, spaces, hyphens, and apostrophes.`,
      );
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });

    it('clears the error as soon as the applicant edits the name', () => {
      renderForm();
      const input = typeAndBlur(label, '12345!!!');

      fireEvent.change(input, { target: { value: 'Mary' } });

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(input).toHaveAttribute('aria-invalid', 'false');
    });

    it.each(['Mary-Jane', "O'Brien"])('accepts %s on blur', value => {
      renderForm();
      const input = typeAndBlur(label, value);

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(input).toHaveAttribute('aria-invalid', 'false');
    });

    it('stays quiet on blur when the field is empty', () => {
      renderForm();
      const input = typeAndBlur(label, '');

      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(input).toHaveAttribute('aria-invalid', 'false');
    });
  });
});
