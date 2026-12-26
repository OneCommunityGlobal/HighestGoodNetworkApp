import React from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import configureMockStore from 'redux-mock-store';
import StudentTasks from './StudentTasks';

const mockStore = configureMockStore([]);

describe('StudentTasks', () => {
  it('shows the default task list when no student progress profile is available', () => {
    render(
      <Provider store={mockStore({ theme: { darkMode: false }, student: { profile: null } })}>
        <MemoryRouter initialEntries={['/educationportal/student/tasks']}>
          <StudentTasks />
        </MemoryRouter>
      </Provider>,
    );

    expect(screen.getByRole('heading', { name: 'To Do' })).toBeInTheDocument();
    expect(
      screen.getByRole('button', {
        name: 'Open details for Activity 1: Technology, Art, Trades, Health',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Failed to load student progress data/)).not.toBeInTheDocument();
  });
});
