import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import createMockStore from 'redux-mock-store';
import { MemoryRouter } from 'react-router-dom';
import { AddItemButtons } from '../LogBar';

const PROJECT_ID = '654946c8bc5772e8caf7e963';

const mockStore = createMockStore([]);

const renderAddItemButtons = (role, projectId = PROJECT_ID) => {
  const store = mockStore({
    auth: {
      isAuthenticated: true,
      user: { role },
    },
    theme: {
      darkMode: false,
    },
  });

  return render(
    <Provider store={store}>
      <MemoryRouter>
        <AddItemButtons projectId={projectId} />
      </MemoryRouter>
    </Provider>,
  );
};

describe('Lessons link', () => {
  it.each([null, 'undefined', 'null', ''])('opens the project picker for %s', projectId => {
    renderAddItemButtons('Administrator', projectId);
    expect(screen.getByRole('link', { name: 'Lessons' })).toHaveAttribute(
      'href',
      '/bmdashboard/lessonform',
    );
  });
});

describe('AddItemButtons injury permissions', () => {
  it.each(['Owner', 'Administrator'])('displays the Injury button for the %s role', role => {
    renderAddItemButtons(role);

    expect(screen.getByRole('link', { name: 'Injury' })).toHaveAttribute(
      'href',
      `/bmdashboard/injuries/add/${PROJECT_ID}`,
    );
  });

  it.each(['Volunteer', 'Manager', 'Core Team', undefined])(
    'hides the Injury button for the %s role',
    role => {
      renderAddItemButtons(role);

      expect(screen.queryByRole('link', { name: 'Injury' })).not.toBeInTheDocument();
    },
  );

  it('preserves the other Add a New Item buttons for unauthorized injury users', () => {
    renderAddItemButtons('Volunteer');

    expect(screen.getByRole('link', { name: 'Team' })).toHaveAttribute('href', '/teams');

    expect(screen.getByRole('link', { name: 'Material' })).toHaveAttribute(
      'href',
      '/bmdashboard/materials/add',
    );

    expect(
      screen.getByRole('link', {
        name: 'Tool/Equipment',
      }),
    ).toHaveAttribute('href', '/bmdashboard/tools/add');

    expect(screen.getByRole('link', { name: 'Lessons' })).toHaveAttribute(
      'href',
      `/bmdashboard/lessonform/${PROJECT_ID}`,
    );

    expect(screen.queryByRole('link', { name: 'Injury' })).not.toBeInTheDocument();
  });
});
