import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { applyMiddleware, combineReducers, createStore } from 'redux';
import thunk from 'redux-thunk';
import { MemoryRouter, Route } from 'react-router-dom';
import axios from 'axios';
import moment from 'moment';
import { toast } from 'react-toastify';
import { ENDPOINTS } from '~/utils/URL';
import bidOverviewReducer from '../../../../reducers/listBidDashboard/bidOverviewReducer';
import BiddingOverview from '../BiddingOverview';

vi.mock('axios');
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../Header', () => ({ default: () => null }));

const LISTING_ID = '68c5e69e7b6edc12ba7402cc';
const USER_ID = '5f31dcb9a1a909eadee0eecb';
const listing = {
  listingId: LISTING_ID,
  title: 'Unit 403 Straw Bale Village',
  images: ['https://example.com/a.jpg'],
  unitAmenities: ['Desk'],
  villageAmenities: ['Garden'],
  price: 26,
};
const day = offset =>
  moment()
    .add(offset, 'days')
    .format('YYYY-MM-DD');

const renderPage = async (url = `/lbdashboard/bidoverview/${LISTING_ID}`) => {
  const store = createStore(
    combineReducers({
      bidOverview: bidOverviewReducer,
      auth: () => ({ user: { userid: USER_ID } }),
      theme: () => ({ darkMode: false }),
    }),
    applyMiddleware(thunk),
  );
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[url]}>
        <Route path="/lbdashboard/bidoverview/:listingId?" component={BiddingOverview} />
      </MemoryRouter>
    </Provider>,
  );
};

const fillForm = ({ from = day(20), to = day(25), name = 'Test Bidder', price = '30' } = {}) => {
  fireEvent.change(screen.getByLabelText('Renting from:'), { target: { value: from } });
  fireEvent.change(screen.getByLabelText('Renting to:'), { target: { value: to } });
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } });
  fireEvent.change(screen.getByLabelText('Bidding Price ($/night)'), { target: { value: price } });
};
const submitButton = () => screen.getByRole('button', { name: /proceed to submit|submitting/i });
const submitForm = () => fireEvent.submit(screen.getByRole('form', { name: 'Place a bid' }));

describe('BiddingOverview', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    axios.get.mockResolvedValue({ data: listing });
  });

  it('submits the bid for the selected listing and logged-in user, then resets the form', async () => {
    axios.post.mockResolvedValue({
      data: { bid: { _id: 'b1' }, notifications: [{ _id: 'n1', message: 'You are the highest.' }] },
    });
    await renderPage();
    await screen.findByText(listing.title);
    fillForm();
    fireEvent.click(submitButton());

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Bid submitted successfully!'));
    expect(axios.post).toHaveBeenCalledWith(ENDPOINTS.LB_SUBMIT_BID(LISTING_ID), {
      user_id: USER_ID,
      property_id: LISTING_ID,
      bid_amount: 30,
      start_date: day(20),
      end_date: day(25),
    });
    expect(screen.getByLabelText('Bidding Price ($/night)')).toHaveValue('');
    expect(screen.getByText('You are the highest.')).toBeInTheDocument();
  });

  it('accepts the listing id from the propertyId query parameter', async () => {
    await renderPage(`/lbdashboard/bidoverview?propertyId=${LISTING_ID}`);
    await screen.findByText(listing.title);
    expect(axios.get).toHaveBeenCalledWith(ENDPOINTS.LB_BID_OVERVIEW(LISTING_ID));
  });

  it('allows a bid starting exactly 14 days from today', async () => {
    axios.post.mockResolvedValue({ data: { bid: { _id: 'b1' } } });

    await renderPage();
    await screen.findByText(listing.title);

    const startDate = moment
      .utc()
      .add(14, 'days')
      .format('YYYY-MM-DD');
    const endDate = moment
      .utc()
      .add(20, 'days')
      .format('YYYY-MM-DD');

    fillForm({ from: startDate, to: endDate });
    submitForm();

    await waitFor(() => expect(axios.post).toHaveBeenCalledTimes(1));
    expect(axios.post).toHaveBeenCalledWith(
      ENDPOINTS.LB_SUBMIT_BID(LISTING_ID),
      expect.objectContaining({
        start_date: startDate,
        end_date: endDate,
      }),
    );
  });

  it('asks the user to pick a property when there is no listing id', async () => {
    await renderPage('/lbdashboard/bidoverview');
    expect(screen.getByRole('alert')).toHaveTextContent('No property selected.');
    expect(axios.get).not.toHaveBeenCalled();
  });

  it('shows the error when the listing fails to load', async () => {
    axios.get.mockRejectedValue({
      response: { status: 400, data: { message: 'Invalid listing' } },
    });
    await renderPage();
    expect(await screen.findByText('Invalid listing')).toBeInTheDocument();
  });

  it.each([
    ['empty fields', { from: '', to: '', name: '', price: '' }, 'Please fill in all fields.'],
    ['a blank name', { name: '   ' }, 'Please fill in all fields.'],
    ['a past start date', { from: day(-1) }, 'The start date cannot be in the past.'],
    [
      'a start date less than 14 days from today',
      {
        from: moment
          .utc()
          .add(13, 'days')
          .format('YYYY-MM-DD'),
      },
      'The start date must be at least 14 days from today.',
    ],
    ['an end date before the start', { to: day(19) }, 'The end date must be after the start date.'],
    ['equal dates', { to: day(20) }, 'The end date must be after the start date.'],
    ['a zero bid', { price: '0' }, 'The bidding price must be greater than 0.'],
    ['a negative bid', { price: '-5' }, 'Please fill in all fields.'],
    ['a non-numeric bid', { price: 'abc' }, 'Please fill in all fields.'],
  ])('does not call the API for %s', async (_, values, message) => {
    await renderPage();
    await screen.findByText(listing.title);
    fillForm(values);
    submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(axios.post).not.toHaveBeenCalled();
  });

  it.each([
    [
      'a backend rejection',
      { response: { status: 400, data: { message: 'Your bid must be higher.' } } },
      'Your bid must be higher.',
    ],
    ['an expired session', { response: { status: 401, data: {} } }, 'Your session has expired.'],
    ['a server error', { response: { status: 500, data: {} } }, 'Unable to submit your bid.'],
    ['a network failure', new Error('Network Error'), 'Unable to reach the server.'],
  ])('shows an error and keeps the form values after %s', async (_, error, message) => {
    axios.post.mockRejectedValue(error);
    await renderPage();
    await screen.findByText(listing.title);
    fillForm();
    submitForm();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('Renting from:')).toHaveValue(day(20));
    expect(screen.getByLabelText('Name')).toHaveValue('Test Bidder');
    expect(screen.getByLabelText('Bidding Price ($/night)')).toHaveValue('30');
    expect(submitButton()).toBeEnabled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('sends one request when the form is submitted repeatedly', async () => {
    let resolvePost;
    axios.post.mockReturnValue(
      new Promise(resolve => {
        resolvePost = resolve;
      }),
    );
    await renderPage();
    await screen.findByText(listing.title);
    fillForm();
    submitForm();
    submitForm();
    submitForm();

    expect(submitButton()).toBeDisabled();
    expect(submitButton()).toHaveTextContent('Submitting...');
    expect(axios.post).toHaveBeenCalledTimes(1);

    resolvePost({ data: { bid: {} } });
    await waitFor(() => expect(submitButton()).toBeEnabled());
  });
});
