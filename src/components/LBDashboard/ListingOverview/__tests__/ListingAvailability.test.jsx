import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { MemoryRouter, Route } from 'react-router-dom';
import ListingAvailability from '../ListingAvailability';
import { fetchListingById } from '../../../../actions/lbdashboard/listOverviewAction';

vi.mock('../../../../actions/lbdashboard/listOverviewAction', () => ({
  fetchListingAvailability: vi.fn(() => ({ type: 'AVAILABILITY' })),
  fetchListingById: vi.fn(() => ({ type: 'LISTING' })),
}));

const mockStore = configureMockStore([thunk]);

function renderAvailability({
  listing = null,
  loading = false,
  userid = 'guest1',
  listingId = 'l1',
}) {
  const store = mockStore({
    theme: { darkMode: false },
    auth: { user: userid ? { userid } : {} },
    listOverview: { listing, loading, error: null },
  });
  let location;
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/lbdashboard/listOverview/l1']}>
        <ListingAvailability listingId={listingId} availability={null} onClose={() => {}} />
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
  return { store, getLocation: () => location };
}

const listing = { _id: 'l1', createdBy: { _id: 'host1', firstName: 'Hana', lastName: 'Host' } };

describe('ListingAvailability Contact Host', () => {
  beforeEach(() => vi.clearAllMocks());

  it('opens LB messaging with the host preselected instead of a mailto link', () => {
    const { getLocation } = renderAvailability({ listing });
    fireEvent.click(screen.getByRole('button', { name: 'Contact Host' }));
    expect(getLocation().pathname).toBe('/lbdashboard/messaging');
    expect(getLocation().search).toBe('?hostId=host1');
    expect(screen.queryByPlaceholderText('Your Email')).not.toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain('host@example.com');
  });

  it('loads the listing when the store holds a different one', () => {
    renderAvailability({ listing: { ...listing, _id: 'other' } });
    expect(fetchListingById).toHaveBeenCalledWith('l1');
  });

  it('does not refetch when the store already holds this listing', () => {
    renderAvailability({ listing });
    expect(fetchListingById).not.toHaveBeenCalled();
  });

  it('disables the button while the listing loads', () => {
    renderAvailability({ listing: null, loading: true });
    expect(screen.getByRole('button', { name: 'Contact Host' })).toBeDisabled();
  });

  it('shows a message when the listing has no host', () => {
    renderAvailability({ listing: { _id: 'l1' } });
    expect(screen.queryByRole('button', { name: 'Contact Host' })).not.toBeInTheDocument();
    expect(screen.getByText('Host contact is not available for this listing.')).toBeInTheDocument();
  });

  it('asks a logged-out visitor to log in', () => {
    renderAvailability({ listing, userid: null });
    expect(screen.queryByRole('button', { name: 'Contact Host' })).not.toBeInTheDocument();
    expect(screen.getByText('Log in to message the host.')).toBeInTheDocument();
  });

  it('hides Contact Host from the host of the listing', () => {
    renderAvailability({ listing, userid: 'host1' });
    expect(screen.queryByRole('button', { name: 'Contact Host' })).not.toBeInTheDocument();
  });
});
