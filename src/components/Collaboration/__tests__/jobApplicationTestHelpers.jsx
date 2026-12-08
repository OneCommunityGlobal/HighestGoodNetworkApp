import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { expect, vi } from 'vitest';
import axios from 'axios';
import JobApplicationForm from '../JobApplicationForm/JobApplicationForm';
import { ENDPOINTS } from '../../../utils/URL';

export async function mountApplication(darkMode = false) {
  const store = {
    getState: () => ({ theme: { darkMode }, auth: { user: null } }),
    subscribe: () => () => {},
    dispatch: vi.fn(),
  };
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/job-application']}>
        <JobApplicationForm />
      </MemoryRouter>
    </Provider>,
  );
  await waitFor(() =>
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.GET_ALL_JOB_FORMS, expect.any(Object)),
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Select a position' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Software Engineer' }));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Select a position' })).toHaveTextContent(
      'Software Engineer',
    ),
  );
}

export function fillProfile() {
  fireEvent.change(screen.getByRole('textbox', { name: /First Name/i }), {
    target: { value: 'Fixture' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: /Last Name/i }), {
    target: { value: 'Applicant' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: /^Email/i }), {
    target: { value: 'fixture@example.com' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: /^Location/i }), {
    target: { value: 'Los Angeles, United States' },
  });
  fireEvent.change(screen.getByRole('combobox', { name: /^Time Zone/i }), {
    target: { value: 'America/Los_Angeles' },
  });
  fireEvent.change(screen.getByRole('textbox', { name: /^Phone/i }), {
    target: { value: '+12133734253' },
  });
  fireEvent.change(screen.getByLabelText('Choose file'), {
    target: { files: [new File(['resume'], 'resume.pdf', { type: 'application/pdf' })] },
  });
}
