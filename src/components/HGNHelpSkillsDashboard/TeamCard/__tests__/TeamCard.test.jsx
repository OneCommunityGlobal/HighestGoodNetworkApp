import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Switch } from 'react-router-dom';
import configureMockStore from 'redux-mock-store';
import TeamCard from '../TeamCard';
import styles from '../TeamCard.module.css';

const mockStore = configureMockStore();

const renderTeamCard = (darkMode = false, initialEntries = ['/hgnteam']) => {
  const store = mockStore({ theme: { darkMode } });
  return render(
    <Provider store={store}>
      <MemoryRouter initialEntries={initialEntries}>
        <Switch>
          <Route path="/hgnteam" exact component={TeamCard} />
          <Route
            path="/hgnhelp/community"
            exact
            render={() => <div data-testid="community-members-page">Community Members Page</div>}
          />
        </Switch>
      </MemoryRouter>
    </Provider>,
  );
};

describe('TeamCard', () => {
  afterEach(() => {
    document.body.classList.remove('dark-mode');
  });

  it('applies green and red score classes in light mode and dark mode without reverting to white', () => {
    const { rerender } = renderTeamCard(false);

    const highScore = screen.getByText('9/10');
    const borderScore = screen.getByText('5/10');
    const lowScore = screen.getByText('2/10');

    expect(highScore).toHaveClass(styles.scoreGreen);
    expect(borderScore).toHaveClass(styles.scoreGreen);
    expect(lowScore).toHaveClass(styles.scoreRed);

    document.body.classList.add('dark-mode');
    const darkStore = mockStore({ theme: { darkMode: true } });
    rerender(
      <Provider store={darkStore}>
        <MemoryRouter initialEntries={['/hgnteam']}>
          <TeamCard />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByTestId('team-card-page')).toHaveClass(styles.darkMode);
    expect(screen.getByText('9/10')).toHaveClass(styles.scoreGreen);
    expect(screen.getByText('7/10')).toHaveClass(styles.scoreGreen);
    expect(screen.getByText('5/10')).toHaveClass(styles.scoreGreen);
    expect(screen.getByText('2/10')).toHaveClass(styles.scoreRed);
  });

  it('redirects to the Community Members page when "Show your team members" is clicked', () => {
    renderTeamCard(false);

    const showMembersBtn = screen.getByRole('button', { name: /Show your team members/i });
    fireEvent.click(showMembersBtn);

    expect(screen.getByTestId('community-members-page')).toBeInTheDocument();
  });

  it('supports bulk selection and opens confirmation modal', () => {
    renderTeamCard(true);

    const sendBtn = screen.getByRole('button', { name: 'Send Message' });
    expect(sendBtn).toBeDisabled();

    fireEvent.click(screen.getByLabelText('Select Shreya Laheri'));
    expect(sendBtn).toBeEnabled();

    fireEvent.click(sendBtn);
    expect(screen.getByText('Confirm Action')).toBeInTheDocument();
  });
});
