import { vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import ListingAvailability from '../ListingAvailability';

vi.mock('../../../../actions/lbdashboard/listOverviewAction', () => ({
  fetchListingAvailability: () => ({ type: 'LOAD_AVAILABILITY' }),
}));

const hostEmail = 'cottage+host@example.org';
const guestEmail = 'guest+qa@example.org';
const message = 'June 1 & 2? #2\nCafé + 50% &cc=other@example.org';

function renderCalendar(props = {}) {
  const store = createStore(() => ({ theme: { darkMode: false } }));
  render(
    <Provider store={store}>
      <ListingAvailability listingId="cottage" hostEmail={hostEmail} {...props} />
    </Provider>,
  );
  return screen.getByRole('button', { name: 'Contact Host' });
}

function enterDetails(email = guestEmail) {
  fireEvent.change(screen.getByPlaceholderText('Your Name'), { target: { value: 'Jo & Sam' } });
  fireEvent.change(screen.getByPlaceholderText('Your Email'), { target: { value: email } });
  fireEvent.change(screen.getByPlaceholderText('Message'), { target: { value: message } });
}

describe('Contact Host', () => {
  let location;

  beforeEach(() => {
    location = { href: '' };
    // Capture the external link without asking jsdom to launch a mail app.
    vi.stubGlobal('window', Object.create(window, { location: { value: location } }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('opens one correctly addressed draft and keeps all inputs when availability is missing', () => {
    fireEvent.click(renderCalendar({ error: 'Availability not found' }));
    enterDetails();
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));

    const url = new URL(location.href);
    expect(url.protocol).toBe('mailto:');
    expect(decodeURIComponent(url.pathname)).toBe(hostEmail);
    expect([...url.searchParams.keys()]).toEqual(['subject', 'body']);
    expect(url.searchParams.get('subject')).toBe('Inquiry about Listing');
    expect(url.searchParams.get('body').replace(/\r\n/g, '\n')).toBe(
      `Name: Jo & Sam\nEmail: ${guestEmail}\n${message}`,
    );
    expect(screen.getByPlaceholderText('Your Name')).toHaveValue('Jo & Sam');
    expect(screen.getByPlaceholderText('Your Email')).toHaveValue(guestEmail);
    expect(screen.getByPlaceholderText('Message')).toHaveValue(message);
  });

  it.each([undefined, null, ' ', 'broken', 'one@example.org,two@example.org'])(
    'disables contact for unavailable address %s without removing the calendar',
    address => {
      renderCalendar({ hostEmail: address, availability: {} });
      const button = screen.getByRole('button', { name: 'Contact Host' });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription(
        'Host contact information is currently unavailable.',
      );
      expect(screen.getByRole('table')).toBeInTheDocument();
      expect(screen.queryByText('Copy host email')).not.toBeInTheDocument();
      expect(screen.queryByText('Send')).not.toBeInTheDocument();
    },
  );

  it('copies the recipient without validating or submitting the form', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    fireEvent.click(renderCalendar());
    fireEvent.click(screen.getByRole('button', { name: 'Copy host email' }));
    expect(writeText).toHaveBeenCalledWith(hostEmail);
    expect(await screen.findByText('Host email copied.')).toBeInTheDocument();
    expect(location.href).toBe('');
  });

  it.each([undefined, { writeText: vi.fn().mockRejectedValue(new Error('Denied')) }])(
    'offers manual copying if clipboard access fails (%#)',
    async clipboard => {
      vi.stubGlobal('navigator', { clipboard });
      fireEvent.click(renderCalendar());
      fireEvent.click(screen.getByRole('button', { name: 'Copy host email' }));
      expect(await screen.findByText(hostEmail)).toBeInTheDocument();
      expect(screen.queryByText('Host email copied.')).not.toBeInTheDocument();
      expect(location.href).toBe('');
    },
  );

  it('blocks incomplete or invalid submissions and lets the guest cancel', () => {
    fireEvent.click(renderCalendar());
    const send = screen.getByRole('button', { name: 'Send' });
    fireEvent.click(send);
    expect(location.href).toBe('');
    enterDetails('invalid');
    fireEvent.click(send);
    expect(location.href).toBe('');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByPlaceholderText('Message')).not.toBeInTheDocument();
    expect(screen.getByText('Availability Calendar')).toBeInTheDocument();
  });
});
