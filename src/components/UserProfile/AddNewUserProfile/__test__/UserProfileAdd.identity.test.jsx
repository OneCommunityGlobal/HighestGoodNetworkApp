import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import axios from 'axios';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { createUser, verifyProductionIdentity } from '../../../../services/userProfileService';

vi.mock('axios', () => ({ default: { get: vi.fn() } }));
vi.mock('../../../../services/userProfileService', () => ({
  createUser: vi.fn(),
  verifyProductionIdentity: vi.fn(),
}));
vi.mock('../../TeamsAndProjects/TeamsTab', () => ({ default: () => null }));
vi.mock('../../TeamsAndProjects/ProjectsTab', () => ({ default: () => null }));
vi.mock('react-phone-input-2', () => ({
  default: ({ onChange }) => (
    <input aria-label="Phone number" onChange={event => onChange(event.target.value)} />
  ),
}));

it('submits a separate Dev sign-in email with the locked Production name and verification token', async () => {
  vi.stubEnv('REACT_APP_PRODUCTION_IDENTITY_VERIFICATION_ENABLED', 'true');
  try {
    const { default: ConnectedForm } = await import('../UserProfileAdd');
    const Form = ConnectedForm.WrappedComponent;
    axios.get.mockResolvedValue({ data: [] });
    verifyProductionIdentity.mockResolvedValue({
      data: {
        firstName: 'Verified',
        lastName: 'Person',
        email: 'production@example.com',
        verificationToken: 'verified-token',
      },
    });
    createUser.mockResolvedValue({ data: { _id: 'dev-user' } });
    const store = configureStore({ reducer: (state = { theme: { darkMode: false } }) => state });

    render(
      <Provider store={store}>
        <Form
          auth={{ user: { role: 'Owner' } }}
          role={{ roles: [] }}
          allTeams={{ allTeamsData: [] }}
          allProjects={{ projects: [] }}
          userProfiles={{ userProfiles: [{ firstName: 'Verified', lastName: 'Person' }] }}
          fetchAllProjects={vi.fn()}
          userCreated={vi.fn()}
        />
      </Provider>,
    );

    const devEmail = screen.getByRole('textbox', { name: /Dev sign-in email/i });
    fireEvent.change(devEmail, { target: { value: 'person+dev@example.net' } });
    fireEvent.change(screen.getByPlaceholderText('Production Email'), {
      target: { value: 'production@example.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('Production Password'), {
      target: { value: 'production-password' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify Production Identity' }));

    expect(await screen.findByDisplayValue('Verified')).toBeDisabled();
    expect(screen.getByDisplayValue('Person')).toBeDisabled();
    expect(devEmail).toBeEnabled();
    expect(devEmail).toHaveValue('person+dev@example.net');
    expect(screen.getByPlaceholderText('Production Password')).toHaveValue('');

    fireEvent.change(screen.getByRole('textbox', { name: 'Phone number' }), {
      target: { value: '15555550100' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create', exact: true }));

    await waitFor(() =>
      expect(createUser).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'person+dev@example.net',
          firstName: 'Verified',
          lastName: 'Person',
          productionVerificationToken: 'verified-token',
        }),
      ),
    );
  } finally {
    vi.unstubAllEnvs();
  }
});
