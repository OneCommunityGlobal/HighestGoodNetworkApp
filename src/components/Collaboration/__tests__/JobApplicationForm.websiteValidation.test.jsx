import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import JobApplicationForm, {
  validateWebsiteSocial,
} from '../JobApplicationForm/JobApplicationForm';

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

const INVALID_WEBSITE_MESSAGE =
  'Please enter a valid website or social media link (e.g., linkedin.com/in/yourname).';

const typeWebsiteAndBlur = value => {
  const input = screen.getByLabelText(/^Primary website/);
  fireEvent.change(input, { target: { value } });
  fireEvent.blur(input);
  return input;
};

describe('validateWebsiteSocial', () => {
  it('accepts common website and social links', () => {
    expect(validateWebsiteSocial('linkedin.com/in/ada-lovelace')).toBe('');
    expect(validateWebsiteSocial('www.example.org')).toBe('');
    expect(validateWebsiteSocial('https://github.com/ada')).toBe('');
  });

  it('allows the optional field to stay empty', () => {
    expect(validateWebsiteSocial('')).toBe('');
    expect(validateWebsiteSocial('   ')).toBe('');
  });

  it('rejects text that is not a link', () => {
    expect(validateWebsiteSocial('not a link!!!')).toBe(INVALID_WEBSITE_MESSAGE);
    expect(validateWebsiteSocial('hello')).toBe(INVALID_WEBSITE_MESSAGE);
    expect(validateWebsiteSocial('12345!!!')).toBe(INVALID_WEBSITE_MESSAGE);
  });
});

describe('JobApplicationForm website / social field', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: [] });
  });

  it('shows an error on blur for text that is not a link', () => {
    renderForm();
    const input = typeWebsiteAndBlur('not a link!!!');

    expect(screen.getByText(INVALID_WEBSITE_MESSAGE)).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });

  it('clears the error as soon as the applicant edits the field', () => {
    renderForm();
    const input = typeWebsiteAndBlur('not a link!!!');

    fireEvent.change(input, { target: { value: 'linkedin.com/in/ada' } });

    expect(screen.queryByText(INVALID_WEBSITE_MESSAGE)).not.toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'false');
  });

  it('stays quiet on blur for a valid link', () => {
    renderForm();
    typeWebsiteAndBlur('https://github.com/ada');

    expect(screen.queryByText(INVALID_WEBSITE_MESSAGE)).not.toBeInTheDocument();
  });
});
