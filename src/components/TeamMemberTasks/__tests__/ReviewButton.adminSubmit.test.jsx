import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, createStore } from 'redux';
import thunk from 'redux-thunk';
import { describe, it, expect, vi } from 'vitest';
import ReviewButton from '../ReviewButton';

vi.mock('../../../services/httpService', () => ({
  default: { post: vi.fn(() => Promise.resolve({})) },
}));
vi.mock('~/utils/permissions', () => ({ default: () => () => false }));

const store = role =>
  createStore(
    () => ({ theme: { darkMode: false }, auth: { user: { userid: 'me', role } } }),
    applyMiddleware(thunk),
  );

const othersTask = {
  _id: 't1',
  taskName: 'Someone else task',
  resources: [{ userID: 'u2', reviewStatus: 'Unsubmitted' }],
  relatedWorkLinks: [],
};

const renderAs = role =>
  render(
    <Provider store={store(role)}>
      <ReviewButton user={{ personId: 'u2', name: 'Ada' }} task={othersTask} updateTask={vi.fn()} />
    </Provider>,
  );

describe('ReviewButton submit for another member', () => {
  it.each(['Owner', 'Administrator'])('shows Submit to %s', role => {
    renderAs(role);
    expect(screen.getByRole('button', { name: 'Submit' })).toBeEnabled();
  });

  it.each(['Volunteer', 'Manager'])('hides Submit from %s', role => {
    renderAs(role);
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull();
  });
});
