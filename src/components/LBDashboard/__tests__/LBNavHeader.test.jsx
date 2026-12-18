import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore, applyMiddleware } from 'redux';
import thunk from 'redux-thunk';
import { MemoryRouter } from 'react-router-dom';
import { LBNavHeader, LBBackButton } from '../LBNavHeader';

const makeStore = (stateOverrides = {}) => {
  const initialState = {
    auth: {
      isAuthenticated: true,
      user: { role: 'Volunteer', permissions: { frontPermissions: [] } },
    },
    role: {
      roles: [{ roleName: 'Volunteer', permissions: [] }],
    },
    theme: { darkMode: false },
    ...stateOverrides,
  };
  return createStore((state = initialState) => state, applyMiddleware(thunk));
};

const renderWithStore = (ui, stateOverrides = {}) => {
  const store = makeStore(stateOverrides);
  return render(
    <Provider store={store}>
      <MemoryRouter>{ui}</MemoryRouter>
    </Provider>,
  );
};

describe('LBNavHeader and LBBackButton', () => {
  it('renders nothing when unauthenticated', () => {
    const { container } = renderWithStore(<LBNavHeader />, {
      auth: { isAuthenticated: false, user: null },
    });
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing for regular role without listingAndBiddingAdvancedAccess permission', () => {
    const { container } = renderWithStore(<LBNavHeader />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each(['Owner', 'Administrator', 'Core Team'])(
    'renders nothing for %s when listingAndBiddingAdvancedAccess permission is not granted',
    role => {
      const { container } = renderWithStore(<LBNavHeader />, {
        auth: {
          isAuthenticated: true,
          user: { role, permissions: { frontPermissions: [] } },
        },
        role: {
          roles: [{ roleName: role, permissions: [] }],
        },
      });
      expect(container).toBeEmptyDOMElement();
    },
  );

  it.each(['Owner', 'Administrator'])(
    'renders navigation links when %s role grants listingAndBiddingAdvancedAccess permission',
    role => {
      renderWithStore(<LBNavHeader />, {
        auth: {
          isAuthenticated: true,
          user: { role, permissions: { frontPermissions: [] } },
        },
        role: {
          roles: [{ roleName: role, permissions: ['listingAndBiddingAdvancedAccess'] }],
        },
      });
      const nav = screen.getByRole('navigation', { name: /Listing and Bidding navigation/i });
      expect(nav).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
        'href',
        '/lbdashboard',
      );
      expect(screen.getByRole('link', { name: 'Listing Overview' })).toHaveAttribute(
        'href',
        '/lbdashboard/listOverview',
      );
      expect(screen.getByRole('link', { name: 'Bidding' })).toHaveAttribute(
        'href',
        '/lbdashboard/bidding',
      );
    },
  );

  it('renders nothing when listingAndBiddingAdvancedAccess is revoked via removedDefaultPermissions', () => {
    const { container } = renderWithStore(<LBNavHeader />, {
      auth: {
        isAuthenticated: true,
        user: {
          role: 'Administrator',
          permissions: {
            frontPermissions: [],
            removedDefaultPermissions: ['listingAndBiddingAdvancedAccess'],
          },
        },
      },
      role: {
        roles: [{ roleName: 'Administrator', permissions: ['listingAndBiddingAdvancedAccess'] }],
      },
    });
    expect(container).toBeEmptyDOMElement();
  });

  it('renders navigation links when user holds listingAndBiddingAdvancedAccess permission in dark mode', () => {
    renderWithStore(<LBNavHeader />, {
      auth: {
        isAuthenticated: true,
        user: {
          role: 'Volunteer',
          permissions: { frontPermissions: ['listingAndBiddingAdvancedAccess'] },
        },
      },
      theme: { darkMode: true },
    });

    const nav = screen.getByRole('navigation', { name: /Listing and Bidding navigation/i });
    expect(nav.className).toMatch(/dark/);
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('renders LBBackButton in light and dark mode linking to /lbdashboard', () => {
    const { rerender } = renderWithStore(<LBBackButton />, { theme: { darkMode: false } });
    const link = screen.getByRole('link', { name: /Back to Listing & Bidding Dashboard/i });
    expect(link).toHaveAttribute('href', '/lbdashboard');

    const darkStore = makeStore({ theme: { darkMode: true } });
    rerender(
      <Provider store={darkStore}>
        <MemoryRouter>
          <LBBackButton />
        </MemoryRouter>
      </Provider>,
    );
    expect(link.className).toMatch(/dark/);
  });
});
