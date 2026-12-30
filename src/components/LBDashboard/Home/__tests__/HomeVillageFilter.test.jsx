import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router-dom';
import { createStore } from 'redux';
import { vi } from 'vitest';
import httpService from '../../../../services/httpService';
import Home from '../Home';
import { filterItemsByVillage, normalizeVillageName } from '../homeApiUtils';

vi.mock('../../../../services/httpService', () => ({
  default: { get: vi.fn(), setjwt: vi.fn() },
}));

vi.mock('../HomePropertyMapModal', () => ({
  default: ({ mapItems }) => (
    <ul aria-label="Map properties">
      {mapItems.map(item => (
        <li key={item.id}>{item.title}</li>
      ))}
    </ul>
  ),
}));

const emptyVillages = [
  'Strawberry Village',
  'City Center',
  'Recycle Materials Village',
  'Shipping Container Village',
  'Sustainable Living Village',
];
const populatedVillages = ['Cob Village', 'Earthbag Village', 'Straw Bale Village'];
const catalog = [...emptyVillages, ...populatedVillages].map((name, index) => ({
  _id: String(index + 1).padStart(24, '0'),
  name,
}));
const villageId = name => catalog.find(village => village.name === name)._id;
const row = (title, village) => ({ _id: title, title, village });
const listings = populatedVillages.map(village =>
  row(`${village} property`, village === 'Cob Village' ? 'Cob' : villageId(village)),
);
const listingsByVillageId = new Map(
  populatedVillages.map((village, index) => [villageId(village), listings[index]]),
);
const emptyMessage = /no properties found matching your criteria/i;

const response = (items, totalPages = Number(items.length > 0)) => ({
  data: { data: { items, pagination: { totalPages } } },
});

const deferred = () => {
  let resolve;
  const promise = new Promise(complete => {
    resolve = complete;
  });
  return { promise, resolve };
};

const renderHome = (path = '/lbdashboard/listingshome') =>
  render(
    <Provider store={createStore(() => ({ theme: { darkMode: false } }))}>
      <MemoryRouter initialEntries={[path]}>
        <Home />
      </MemoryRouter>
    </Provider>,
  );

const dropdown = () => screen.getByRole('combobox', { name: 'Filter by Village' });
const chooseVillage = name => fireEvent.change(dropdown(), { target: { value: villageId(name) } });

beforeEach(() => {
  vi.resetAllMocks();
  httpService.get.mockImplementation(async (url, { params }) => {
    if (url.endsWith('/villages')) return { data: catalog };
    const items = params.village
      ? [listingsByVillageId.get(params.village)].filter(Boolean)
      : listings;
    return response(items);
  });
});

it.each([
  ['  Shipping Container\tViLLage\u00a0VILLAGE  ', 'shipping container'],
  ['Village Village', 'village'],
  ['CobVillage', 'cobvillage'],
  ['Cob Village Annex', 'cob village annex'],
  ['  City Center  ', 'city center'],
])('normalizes the village name %j', (input, expected) => {
  expect(normalizeVillageName(input)).toBe(expected);
});

it('keeps ID matches and name-only matches while excluding unrelated rows', () => {
  const cob = { id: villageId('Cob Village'), name: 'Cob Village' };
  const items = [
    row('ID match', cob.id),
    row('Name match', '  cOB  '),
    row('Wrong ID with the same label', { _id: villageId('Earthbag Village'), name: 'Cob' }),
    row('Other village', 'Earthbag Village'),
  ];

  expect(filterItemsByVillage(items, cob)).toEqual(items.slice(0, 2));
  expect(
    filterItemsByVillage(items, { id: villageId('City Center'), name: 'City Center' }),
  ).toEqual([]);
  expect(filterItemsByVillage(items, null)).toBe(items);
});

it('shows each populated village, gives empty villages an empty state, and restores all results on clear', async () => {
  renderHome();
  await screen.findByRole('heading', { name: 'Cob Village property' });
  await screen.findByRole('option', { name: 'Shipping Container Village' });

  for (const name of populatedVillages) {
    chooseVillage(name);
    await screen.findByRole('heading', { name: `${name} property` });
    expect(screen.getAllByRole('heading', { name: / property$/i })).toHaveLength(1);
  }

  for (const name of emptyVillages) {
    chooseVillage(name);
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    await screen.findByText(emptyMessage);
    expect(screen.queryByRole('heading', { name: / property$/i })).toBeNull();
    expect(httpService.get).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/lb\/listings$/),
      expect.objectContaining({ params: { page: '1', size: '12', village: villageId(name) } }),
    );
  }

  fireEvent.change(dropdown(), { target: { value: '' } });
  await screen.findByRole('heading', { name: 'Cob Village property' });
  expect(screen.getAllByRole('heading', { name: / property$/i })).toHaveLength(3);
});

it.each(['cob', 'Cob Village', villageId('Cob Village')])(
  'resolves the deep link %s before fetching and uses the same results on the map',
  async value => {
    const pendingCatalog = deferred();
    httpService.get.mockImplementationOnce(() => pendingCatalog.promise);
    renderHome('/lbdashboard/listingshome?village=' + encodeURIComponent(value));
    expect(httpService.get).toHaveBeenCalledTimes(1);
    await act(async () => {
      pendingCatalog.resolve({ data: catalog });
    });
    await screen.findByRole('heading', { name: 'Cob Village property' });
    expect(httpService.get).toHaveBeenCalledTimes(2);
    expect(dropdown()).toHaveValue(villageId('Cob Village'));
    expect(httpService.get).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/lb\/listings$/),
      expect.objectContaining({
        params: { page: '1', size: '12', village: villageId('Cob Village') },
      }),
    );
    fireEvent.click(screen.getByTitle('View Property Map'));
    const map = screen.getByRole('list', { name: 'Map properties' });
    expect(within(map).getAllByRole('listitem')).toHaveLength(1);
    expect(map).toHaveTextContent('Cob Village property');
  },
);

it('shows an empty state without a properties request for an unresolved village', async () => {
  renderHome('/lbdashboard/listingshome?village=Unknown');
  await screen.findByText(emptyMessage);
  expect(httpService.get).toHaveBeenCalledTimes(1);
});

it('shows a load error when the catalog fails with a selected village', async () => {
  httpService.get.mockRejectedValueOnce(new Error('Catalog unavailable'));
  renderHome('/lbdashboard/listingshome?village=Cob');
  await screen.findByText('Failed to load data. Please try again later.');
  expect(httpService.get).toHaveBeenCalledTimes(1);
});

it('requests page 1 after a village change and ignores a late response from the old page', async () => {
  const pageTwo = deferred();
  httpService.get.mockImplementation(async (url, { params }) => {
    if (url.endsWith('/villages')) return { data: catalog };
    if (params.page === '2') return pageTwo.promise;
    if (params.village) return response([row('Filtered Cob property', params.village)]);
    return response(listings, 2);
  });

  renderHome();
  await screen.findByRole('heading', { name: 'Cob Village property' });
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => {
    expect(httpService.get).toHaveBeenLastCalledWith(
      expect.stringMatching(/\/lb\/listings$/),
      expect.objectContaining({ params: { page: '2', size: '12' } }),
    );
  });

  chooseVillage('Cob Village');
  await screen.findByRole('heading', { name: 'Filtered Cob property' });
  expect(httpService.get).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/lb\/listings$/),
    expect.objectContaining({
      params: { page: '1', size: '12', village: villageId('Cob Village') },
    }),
  );

  await act(async () => {
    pageTwo.resolve(response([row('Stale Cob property', villageId('Cob Village'))], 2));
  });
  expect(screen.getByRole('heading', { name: 'Filtered Cob property' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Stale Cob property' })).toBeNull();
  expect(screen.getByText('Page 1 of 1')).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Bidding' }));
  await screen.findByRole('heading', { name: 'Filtered Cob property' });
  expect(httpService.get).toHaveBeenLastCalledWith(
    expect.stringMatching(/\/lb\/biddings$/),
    expect.objectContaining({
      params: { page: '1', size: '12', village: villageId('Cob Village') },
    }),
  );
});
