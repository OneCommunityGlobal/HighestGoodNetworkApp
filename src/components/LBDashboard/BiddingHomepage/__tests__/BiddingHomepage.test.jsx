import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import { fetchListings } from '../../Home/data';
import BiddingHomepage from '../BiddingHomepage';

vi.mock('../../Home/data', () => ({ fetchListings: vi.fn() }));
vi.mock('../../Header', () => ({ default: () => null }));
vi.mock('../../LBNavHeader', () => ({ LBNavHeader: () => null, LBBackButton: () => null }));

const renderPage = () =>
  render(
    <Provider store={createStore(() => ({ theme: { darkMode: false } }))}>
      <MemoryRouter>
        <BiddingHomepage />
      </MemoryRouter>
    </Provider>,
  );

describe('BiddingHomepage', () => {
  it('links "Bid more" to the bid overview page of the real listing', async () => {
    fetchListings.mockResolvedValue({
      items: [
        {
          id: '68c5e69e7b6edc12ba7402cc',
          title: 'Unit 403 Straw Bale Village',
          price: 26,
          images: ['https://example.com/a.jpg'],
          createdOn: '2026-01-01',
        },
      ],
    });
    renderPage();

    expect(await screen.findByText('Unit 403 Straw Bale Village')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bid more' })).toHaveAttribute(
      'href',
      '/lbdashboard/bidoverview/68c5e69e7b6edc12ba7402cc',
    );
  });

  it('shows the empty message when there are no listings', async () => {
    fetchListings.mockResolvedValue({ items: [] });
    renderPage();
    expect(await screen.findByText('No properties match your filter criteria')).toBeInTheDocument();
  });
});
