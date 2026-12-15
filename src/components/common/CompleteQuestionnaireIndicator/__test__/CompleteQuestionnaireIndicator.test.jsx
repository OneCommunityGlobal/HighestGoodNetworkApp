import React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom';
import { MemoryRouter, Route } from 'react-router-dom';
import CompleteQuestionnaireIndicator, {
  COMPLETE_QUESTIONNAIRE_LABEL,
} from '../CompleteQuestionnaireIndicator';

vi.mock('@fortawesome/react-fontawesome', () => ({
  FontAwesomeIcon: ({ icon }) => <span data-testid={`icon-${icon.iconName}`} />,
}));

const USER_ID = '64abc123def4567890abcdef';

const renderIndicator = (props = {}, initialPath = '/userprofile/64abc123def4567890abcdef') =>
  render(
    <MemoryRouter initialEntries={[initialPath]}>
      <CompleteQuestionnaireIndicator id={USER_ID} {...props} />
      <Route
        path="/hgn/profile/skills/:userId"
        render={({ match }) => <div data-testid="skills-page">{match.params.userId}</div>}
      />
    </MemoryRouter>,
  );

describe('CompleteQuestionnaireIndicator', () => {
  it('renders the indicator as a link to the skills profile page', () => {
    renderIndicator();

    const link = screen.getByTestId('complete-questionnaire-indicator');
    expect(link).toBeInTheDocument();
    expect(link.tagName).toBe('A');
    expect(link).toHaveAttribute('href', `/hgn/profile/skills/${USER_ID}`);
  });

  it('exposes the accessible label', () => {
    renderIndicator();

    expect(screen.getByLabelText(COMPLETE_QUESTIONNAIRE_LABEL)).toBe(
      screen.getByTestId('complete-questionnaire-indicator'),
    );
  });

  it('renders the clipboard icon with a check badge', () => {
    renderIndicator();

    const link = screen.getByTestId('complete-questionnaire-indicator');
    expect(within(link).getByTestId('icon-clipboard-list')).toBeInTheDocument();
    expect(within(link).getByTestId('icon-check')).toBeInTheDocument();
  });

  it('builds a unique anchor id from the user id', () => {
    renderIndicator();

    expect(screen.getByTestId('complete-questionnaire-indicator')).toHaveAttribute(
      'id',
      `complete-questionnaire-${USER_ID}`,
    );
  });

  it('uses a different anchor id and link target for a different user', () => {
    renderIndicator({ id: 'another-user' });

    const link = screen.getByTestId('complete-questionnaire-indicator');
    expect(link).toHaveAttribute('id', 'complete-questionnaire-another-user');
    expect(link).toHaveAttribute('href', '/hgn/profile/skills/another-user');
  });

  it('applies a custom className alongside its own styles', () => {
    renderIndicator({ className: 'profile-questionnaire-indicator mr-2' });

    const link = screen.getByTestId('complete-questionnaire-indicator');
    expect(link).toHaveClass('profile-questionnaire-indicator');
    expect(link).toHaveClass('mr-2');
  });

  it('renders without a custom className', () => {
    renderIndicator();

    expect(screen.getByTestId('complete-questionnaire-indicator')).toBeInTheDocument();
  });

  it('shows the tooltip text on hover', async () => {
    renderIndicator();

    fireEvent.mouseOver(screen.getByTestId('complete-questionnaire-indicator'));

    expect(await screen.findByText(COMPLETE_QUESTIONNAIRE_LABEL)).toBeInTheDocument();
  });

  it('navigates to the skills profile page when clicked', () => {
    renderIndicator();

    expect(screen.queryByTestId('skills-page')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('complete-questionnaire-indicator'));

    expect(screen.getByTestId('skills-page')).toHaveTextContent(USER_ID);
  });
});

describe('COMPLETE_QUESTIONNAIRE_LABEL', () => {
  it('describes the completed state and the click action', () => {
    expect(COMPLETE_QUESTIONNAIRE_LABEL).toBe(
      'Questionnaire completed. Click to view skills profile.',
    );
  });
});
