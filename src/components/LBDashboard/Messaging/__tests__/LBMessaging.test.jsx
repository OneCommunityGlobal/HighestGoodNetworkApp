import { render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { MemoryRouter, Route } from 'react-router-dom';
import LBMessaging from '../LBMessaging';
import { fetchMessages } from '~/actions/lbdashboard/messagingActions';

vi.mock('../../../Header/Header', () => ({ default: () => null }));
vi.mock('../../../../utils/messagingSocket', () => ({
  initMessagingSocket: vi.fn(),
  getMessagingSocket: vi.fn(() => null),
  updateChatState: vi.fn(),
  markMessagesAsReadViaSocket: vi.fn(),
}));
vi.mock('~/actions/lbdashboard/messagingActions', () => ({
  fetchExistingChats: vi.fn(() => ({ type: 'CHATS' })),
  fetchMessages: vi.fn(() => ({ type: 'MESSAGES' })),
}));
vi.mock('~/actions/userManagement', () => ({
  getUserProfileBasicInfo: vi.fn(() => ({ type: 'PROFILES' })),
}));
vi.mock('~/actions/lbdashboard/userPreferenceActions', () => ({
  fetchUserPreferences: vi.fn(() => () => Promise.resolve(null)),
  updateUserPreferences: vi.fn(() => () => Promise.resolve()),
}));

const mockStore = configureMockStore([thunk]);

function renderMessaging(search) {
  const store = mockStore({
    theme: { darkMode: false },
    auth: { user: { userid: 'guest1' } },
    allUserProfilesBasicInfo: {
      userProfilesBasicInfo: [{ _id: 'host1', firstName: 'Hana', lastName: 'Host' }],
    },
    wishlistItem: { wishlists: [] },
    messages: { existingChats: [], messages: [], loading: false },
  });
  let location;
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[`/lbdashboard/messaging${search}`]}>
        <LBMessaging />
        <Route
          path="*"
          render={props => {
            location = props.location;
            return null;
          }}
        />
      </MemoryRouter>
    </Provider>,
  );
  return { getLocation: () => location };
}

describe('LBMessaging hostId deep link', () => {
  beforeEach(() => vi.clearAllMocks());

  it('preselects the host from ?hostId and clears the param', async () => {
    const { getLocation } = renderMessaging('?hostId=host1');
    await waitFor(() => expect(fetchMessages).toHaveBeenCalledWith('guest1', 'host1'));
    expect(screen.getAllByText('Hana Host').length).toBeGreaterThan(0);
    expect(getLocation().search).toBe('');
  });

  it('selects no one without a deep link', () => {
    renderMessaging('');
    expect(fetchMessages).not.toHaveBeenCalled();
    expect(screen.getByText('Select a user to chat')).toBeInTheDocument();
  });
});
