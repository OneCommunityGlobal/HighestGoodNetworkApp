import { vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createMemoryHistory } from 'history';
import { Provider } from 'react-redux';
import { applyMiddleware, createStore } from 'redux';
import thunk from 'redux-thunk';
import { MemoryRouter, Route, Router } from 'react-router-dom';
import httpService from '../../../../services/httpService';
import { fetchBiddings, fetchListings } from '../../Home/data';
import {
  fetchListingAvailability,
  fetchListingById,
} from '../../../../actions/lbdashboard/listOverviewAction';
import ListOverview from '../ListOverview';

vi.mock('../../../../services/httpService', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    setjwt: vi.fn(),
  },
}));

vi.mock('../../../../actions/lbdashboard/listOverviewAction', () => ({
  fetchListingById: vi.fn(() => () => Promise.resolve()),
  fetchListingAvailability: vi.fn(() => () => Promise.resolve()),
  bookListing: vi.fn(() => () => Promise.resolve()),
  resetBooking: vi.fn(() => ({ type: 'RESET_BOOKING' })),
}));

vi.mock('../../../../actions/userManagement', () => ({
  getUserProfileBasicInfo: vi.fn(() => () => Promise.resolve()),
}));

vi.mock('../../LBNavHeader', () => ({
  LBNavHeader: () => <div data-testid="lb-nav-header" />,
  LBBackButton: () => <div data-testid="lb-back-button" />,
}));

const makeStore = (stateOverrides = {}) => {
  const initialState = {
    listOverview: { listing: null, loading: false, error: null },
    listingBooking: { loading: false, success: false, error: null },
    listingAvailability: { availability: null, loading: false, error: null },
    auth: { isAuthenticated: true, user: { userid: 'u1', email: 'test@example.com' } },
    allUserProfilesBasicInfo: { userProfilesBasicInfo: [] },
    theme: { darkMode: false },
    ...stateOverrides,
  };
  return createStore((state = initialState) => state, applyMiddleware(thunk));
};

const renderListOverview = (route = '/lbdashboard/listOverview', stateOverrides = {}) =>
  render(
    <Provider store={makeStore(stateOverrides)}>
      <MemoryRouter initialEntries={[route]}>
        <Route path="/lbdashboard/listOverview/:id?" component={ListOverview} />
      </MemoryRouter>
    </Provider>,
  );

describe('LBDashboard listings fetch & ListOverview', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('uses only the selected host when switching properties and returning to the first', async () => {
    const cottage = { _id: 'cottage', hostEmail: 'cottage@example.org' };
    const village = { _id: 'village', hostEmail: 'village@example.org' };
    const route = '/lbdashboard/listOverview';
    const history = createMemoryHistory({ initialEntries: [`${route}/cottage`] });
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    const overview = listing => (
      <Provider store={makeStore({ listOverview: { listing } })}>
        <Router history={history}>
          <Route path={`${route}/:id`} component={ListOverview} />
        </Router>
      </Provider>
    );
    const { rerender } = render(overview(cottage));
    fireEvent.click(screen.getByText('Click here to see available dates'));

    async function checkHost(listing) {
      expect(screen.queryByPlaceholderText('Message')).not.toBeInTheDocument();
      fireEvent.click(screen.getByText('Contact Host'));
      expect(screen.getByPlaceholderText('Message')).toHaveValue('');
      fireEvent.change(screen.getByPlaceholderText('Message'), { target: { value: listing._id } });
      fireEvent.click(screen.getByText('Copy host email'));
      expect(await screen.findByText('Host email copied.')).toBeInTheDocument();
      expect(writeText).toHaveBeenLastCalledWith(listing.hostEmail);
    }

    await checkHost(cottage);
    act(() => history.push(`${route}/village`));
    expect(screen.queryByText('Copy host email')).not.toBeInTheDocument();
    rerender(overview(village));
    await checkHost(village);
    act(() => history.goBack());
    rerender(overview(cottage));
    await checkHost(cottage);
  });

  it('sends page, size, and optional filters as query params instead of custom headers', async () => {
    const validVillageId = '507f1f77bcf86cd799439011';
    httpService.get.mockResolvedValue({ data: { data: { items: [], pagination: { total: 0 } } } });

    await fetchListings(2, 5, {
      availableFrom: '2026-01-01',
      availableTo: '2026-01-10',
      village: validVillageId,
    });

    const [listingsUrl, listingsConfig] = httpService.get.mock.calls[0];
    expect(listingsUrl).toMatch(/\/lb\/listings$/);
    expect(listingsConfig.params).toEqual({
      page: '2',
      size: '5',
      availableFrom: '2026-01-01',
      availableTo: '2026-01-10',
      village: validVillageId,
    });
    expect(listingsConfig.headers).toBeUndefined();

    await fetchBiddings(1, 3, { village: 'Display Name Ignored' });

    const [biddingsUrl, biddingsConfig] = httpService.get.mock.calls[1];
    expect(biddingsUrl).toMatch(/\/lb\/biddings$/);
    expect(biddingsConfig.params).toEqual({ page: '1', size: '3' });
    expect(biddingsConfig.headers).toBeUndefined();
  });

  it('fetches default listing via query params when /lbdashboard/listOverview has no listing id', async () => {
    httpService.get.mockResolvedValueOnce({
      data: {
        data: {
          items: [{ _id: 'default-listing-123', title: 'Earthbag Cabin' }],
          pagination: { total: 1 },
        },
      },
    });

    renderListOverview('/lbdashboard/listOverview');

    await waitFor(() => {
      expect(fetchListingById).toHaveBeenCalledWith('default-listing-123');
    });
    expect(fetchListingAvailability).toHaveBeenCalledWith('default-listing-123');

    const [url, config] = httpService.get.mock.calls[0];
    expect(url).toMatch(/\/lb\/listings$/);
    expect(config.params).toEqual({ page: '1', size: '1' });
    expect(config.headers).toBeUndefined();
  });

  it('renders "No listing found." with dark-mode contrast classes when darkMode is enabled', async () => {
    httpService.get.mockResolvedValueOnce({
      data: { data: { items: [], pagination: { total: 0 } } },
    });

    renderListOverview('/lbdashboard/listOverview', { theme: { darkMode: true } });

    const emptyNotice = await screen.findByText('No listing found.');
    expect(emptyNotice.className).toMatch(/statusMessage--dark/);
    expect(screen.getByTestId('list-overview-container').className).toMatch(/mainContainer--dark/);
  });

  it('renders "No listing found." without dark-mode modifier classes in light mode', async () => {
    httpService.get.mockResolvedValueOnce({
      data: { data: { items: [], pagination: { total: 0 } } },
    });

    renderListOverview('/lbdashboard/listOverview', { theme: { darkMode: false } });

    const emptyNotice = await screen.findByText('No listing found.');
    expect(emptyNotice.className).not.toMatch(/statusMessage--dark/);
    expect(screen.getByTestId('list-overview-container').className).not.toMatch(
      /mainContainer--dark/,
    );
  });
});
