import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import FollowUpInfoModal from '../FollowUpInfoModal';

const renderModal = (darkMode = false) =>
  render(
    <Provider store={configureStore([])({ theme: { darkMode } })}>
      <FollowUpInfoModal />
    </Provider>,
  );

describe('FollowUpInfoModal', () => {
  it('stays closed until the info icon is hovered', () => {
    renderModal();
    expect(screen.queryByText(/yellow warning triangle/i)).not.toBeInTheDocument();
  });

  it('explains progress as hours logged against estimated hours', () => {
    renderModal();
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Follow up info' }));
    expect(
      screen.getByText(/hours logged compared to the task's estimated hours/i),
    ).toBeInTheDocument();
  });

  it('explains what triggers the yellow warning triangle and its three clicks', () => {
    renderModal();
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Follow up info' }));
    const text = screen.getByText(/yellow warning triangle/i).textContent;
    expect(text).toMatch(/time was logged after the task was accepted as complete/i);
    expect(text).toMatch(/first click clears the triangle and keeps the check mark/i);
    expect(text).toMatch(/second click removes the check\s+mark/i);
    expect(text).toMatch(/third click brings back the check mark and the triangle/i);
  });

  it('explains green, red, the check mark, and that adding hours clears the check mark', () => {
    renderModal();
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Follow up info' }));
    expect(screen.getByText(/It goes back to green until progress passes/i)).toBeInTheDocument();
    expect(screen.getByText(/Thresholds never clear it/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Adding estimated hours to a task removes its check mark/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Solid green/i)).not.toBeInTheDocument();
  });

  it('explains the red number next to the icon', () => {
    renderModal(true);
    fireEvent.focus(screen.getByRole('button', { name: 'Follow up info' }));
    expect(
      screen.getByText(/how many times the task's estimated\s+hours were increased/i),
    ).toBeInTheDocument();
  });

  it('tells every reader what each role can see', () => {
    renderModal();
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Follow up info' }));
    expect(screen.getByText(/Everyone, volunteers included/i)).toBeInTheDocument();
    expect(screen.getByText(/Every role except Volunteer/i)).toBeInTheDocument();
    expect(screen.getByText(/Administrators and Owners by default/i)).toBeInTheDocument();
  });
});
