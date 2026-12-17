import React from 'react';
import { render, fireEvent, screen } from '@testing-library/react';

import BadgeDevelopment from '../BadgeDevelopment';
import { Provider } from 'react-redux';
import thunk from 'redux-thunk';
import configureMockStore from 'redux-mock-store';
import { themeMock } from '__tests__/mockStates';

// Mock the BadgeDevelopmentTable and CreateNewBadgePopup components
vi.mock('components/Badge/BadgeDevelopmentTable', () => ({
  default: () => <div>BadgeDevelopmentTable</div>,
}));
vi.mock('components/Badge/CreateNewBadgePopup', () => ({
  default: () => <div>CreateNewBadgePopup</div>,
}));

describe('BadgeDevelopment Component', () => {
  const mockStore = configureMockStore([thunk]);

  const renderComponent = (props = {}) => {
    const store = mockStore({
      allProjects: {
        projects: [],
      },
      auth: {
        isAuthenticated: true,
        user: {
          userid: '123',
          role: 'Owner',
          firstName: 'John',
          profilePic: '/path/to/image.jpg',
          permissions: {
            frontPermissions: ['updateBadges', 'deleteBadges', 'createBadges'],
            backPermissions: [],
          },
        },
      },
      userProfile: {
        email: 'test@example.com',
      },
      taskEditSuggestionCount: 0,
      role: {
        roles: ['Owner'],
      },
      theme: props.darkMode ? { darkMode: true } : themeMock,
      badge: {
        message: '',
        alertVisible: false,
        color: '',
      },
    });

    return render(
      <Provider store={store}>
        <BadgeDevelopment {...props} />
      </Provider>,
    );
  };

  it('Should render without crashing', () => {
    renderComponent();
    expect(screen.getByText('Create New Badge')).toBeInTheDocument();
  });

  it('Should open the create new badge popup when the button is clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Create New Badge'));
    expect(screen.getByText('New Badge')).toBeInTheDocument();
  });

  it('should render the BadgeDevelopmentTable component', () => {
    renderComponent();
    // When no badges match filters, the component shows "No badges match the current filters"
    expect(screen.getByText(/No badges match the current filters/)).toBeInTheDocument();
  });

  it('should close the New Badge popup when the button is clicked', () => {
    renderComponent();
    fireEvent.click(screen.getByText('Create New Badge'));
    expect(screen.getByText('New Badge')).toBeInTheDocument();
    fireEvent.click(screen.getByText('New Badge'));
    expect(screen.getByText('Create New Badge'));
  });

  it('disables Create New Badge when user lacks createBadges permission', () => {
    const store = mockStore({
      allProjects: { projects: [] },
      auth: {
        isAuthenticated: true,
        user: {
          userid: '123',
          role: 'Volunteer',
          permissions: {
            frontPermissions: ['seeBadges', 'updateBadges'],
            backPermissions: [],
          },
        },
      },
      userProfile: { email: 'test@example.com' },
      taskEditSuggestionCount: 0,
      role: { roles: [{ roleName: 'Volunteer', permissions: ['seeBadges', 'updateBadges'] }] },
      theme: themeMock,
      badge: { message: '', alertVisible: false, color: '' },
    });

    render(
      <Provider store={store}>
        <BadgeDevelopment />
      </Provider>,
    );

    expect(screen.getByText('Create New Badge')).toBeDisabled();
  });

  it('toggles between Add Filters and Remove Filters and applies btn--dark-sea-green in dark mode', () => {
    renderComponent({ darkMode: true });

    const createButton = screen.getByRole('button', { name: 'Create New Badge' });
    const filtersButton = screen.getByRole('button', { name: 'Add Filters' });
    expect(createButton).toHaveClass('btn--dark-sea-green');
    expect(filtersButton).toHaveClass('btn--dark-sea-green');

    fireEvent.click(filtersButton);
    expect(screen.getByRole('button', { name: 'Remove Filters' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Enter name here')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove Filters' }));
    expect(screen.getByRole('button', { name: 'Add Filters' })).toBeInTheDocument();
  });
});
