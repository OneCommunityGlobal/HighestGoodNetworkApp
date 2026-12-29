import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import configureStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import axios from 'axios';
import { ENDPOINTS } from '~/utils/URL';
import DeadlineAdminSection from '../DeadlineAdminSection';
import { EXTENSIONS_INFO_TEXT } from '../ExtensionsGrantedCard';

vi.mock('axios');

const mockStore = configureStore([thunk]);

const renderSection = ({ role = 'Owner', frontPermissions = [], darkMode = false } = {}) =>
  render(
    <Provider
      store={mockStore({
        auth: { user: { role, permissions: { frontPermissions } } },
        role: { roles: [{ roleName: role, permissions: [] }] },
      })}
    >
      <DeadlineAdminSection darkMode={darkMode} />
    </Provider>,
  );

describe('DeadlineAdminSection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: { count: 9 } });
  });

  it.each(['Administrator', 'Owner', 'Core Team'])('shows the card to %s', async role => {
    renderSection({ role });
    expect(await screen.findByText('9')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Extensions Granted This Week' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Granted this week')).toBeInTheDocument();
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.TASK_EXTENSIONS_THIS_WEEK());
  });

  it('shows the card to anyone with the deadline boxes permission', async () => {
    renderSection({
      role: 'Volunteer',
      frontPermissions: ['viewAndInteractWithTaskDeadlinesBoxes'],
    });
    expect(await screen.findByText('9')).toBeInTheDocument();
  });

  it('is hidden from everyone else and requests nothing', () => {
    renderSection({ role: 'Manager' });
    expect(screen.queryByText('Deadline Administration')).not.toBeInTheDocument();
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('shows zero as a count', async () => {
    axios.get.mockResolvedValue({ data: { count: 0 } });
    renderSection();
    expect(await screen.findByText('0')).toBeInTheDocument();
  });

  it('says when the count cannot be loaded', async () => {
    axios.get.mockRejectedValue(new Error('nope'));
    renderSection({ darkMode: true });
    expect(await screen.findByText('Could not load the count')).toBeInTheDocument();
    expect(screen.getByText('—')).toBeInTheDocument();
  });

  it('explains what is counted from the information icon', async () => {
    renderSection();
    await userEvent.click(
      screen.getByRole('button', { name: 'About Extensions Granted This Week' }),
    );
    expect(await screen.findByText(EXTENSIONS_INFO_TEXT)).toBeInTheDocument();
  });
});
