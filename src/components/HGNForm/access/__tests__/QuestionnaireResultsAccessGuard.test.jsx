import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import QuestionnaireResultsAccessGuard from '../QuestionnaireResultsAccessGuard';

const mockStore = configureMockStore([]);

const renderGuard = (role, getStatus) =>
  render(
    <Provider store={mockStore({ auth: { user: { userid: 'user1', role } } })}>
      <QuestionnaireResultsAccessGuard getStatus={getStatus}>
        <div>Questionnaire results</div>
      </QuestionnaireResultsAccessGuard>
    </Provider>,
  );

describe('QuestionnaireResultsAccessGuard', () => {
  it.each(['Administrator', 'Owner', 'Core Team'])(
    'shows results to %s without checking the questionnaire',
    role => {
      const getStatus = vi.fn();
      renderGuard(role, getStatus);

      expect(screen.getByText('Questionnaire results')).toBeInTheDocument();
      expect(getStatus).not.toHaveBeenCalled();
    },
  );

  it('shows results to a volunteer who completed the questionnaire', async () => {
    renderGuard('Volunteer', vi.fn().mockResolvedValue({ completed: true }));

    expect(await screen.findByText('Questionnaire results')).toBeInTheDocument();
  });

  it('asks a volunteer who has not completed it to finish the questionnaire', async () => {
    renderGuard('Volunteer', vi.fn().mockResolvedValue({ completed: false }));

    expect(await screen.findByText('Access Restricted')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Complete Questionnaire' })).toHaveAttribute(
      'href',
      '/hgnform/page1',
    );
    expect(screen.queryByText('Questionnaire results')).not.toBeInTheDocument();
  });

  it('shows an error when the status check fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderGuard('Volunteer', vi.fn().mockRejectedValue(new Error('network')));

    expect(await screen.findByText('Unable to verify questionnaire status')).toBeInTheDocument();
    expect(screen.queryByText('Questionnaire results')).not.toBeInTheDocument();
  });
});
