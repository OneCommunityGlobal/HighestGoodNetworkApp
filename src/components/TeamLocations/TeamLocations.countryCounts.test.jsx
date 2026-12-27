import axios from 'axios';
import { render, screen } from '@testing-library/react';
import TeamLocations from './TeamLocations';

const testState = vi.hoisted(() => ({ darkMode: false }));

vi.mock('axios', () => ({ default: { get: vi.fn() } }));
vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({ auth: { user: { role: 'Volunteer' } }, theme: { darkMode: testState.darkMode } }),
}));
vi.mock('react-leaflet', async () => {
  const { forwardRef } = await import('react');
  return {
    MapContainer: forwardRef(({ children }, ref) => <div ref={ref}>{children}</div>),
    TileLayer: () => null,
    useMapEvents: () => ({ getZoom: () => 3 }),
  };
});
vi.mock('./TestSafeMarkerCluster', () => ({ default: ({ children }) => <div>{children}</div> }));
vi.mock('./AddOrEditPopup', () => ({ default: () => null }));
vi.mock('./ListUsersPopUp', () => ({ default: () => null }));
vi.mock('./MarkerPopup', () => ({ default: () => null }));
vi.mock('./TeamLocationsTable', () => ({ default: () => null }));

describe('Team Locations country counts', () => {
  afterEach(() => {
    vi.clearAllMocks();
    testState.darkMode = false;
  });

  it('shows the all-time and active counts from the map locations response', async () => {
    axios.get.mockResolvedValue({
      data: { users: [], mUsers: [], countryCounts: { allTime: 76, active: 23 } },
    });

    render(<TeamLocations />);

    const counts = await screen.findByLabelText('Volunteer country counts');
    expect(screen.getByRole('heading', { level: 5 })).toHaveTextContent('Total Countries: 0');
    expect(counts).toHaveTextContent('All-time contributing countries: 76');
    expect(counts).toHaveTextContent('Currently active countries: 23');
  });

  it('shows the counts in dark mode', async () => {
    testState.darkMode = true;
    axios.get.mockResolvedValue({
      data: { users: [], mUsers: [], countryCounts: { allTime: 76, active: 23 } },
    });

    render(<TeamLocations />);

    const counts = await screen.findByLabelText('Volunteer country counts');
    expect(counts).toHaveTextContent('All-time contributing countries: 76');
    expect(counts).toHaveTextContent('Currently active countries: 23');
  });

  it('keeps the two labels visible when the backend has not supplied counts', async () => {
    axios.get.mockResolvedValue({ data: { users: [], mUsers: [] } });

    render(<TeamLocations />);

    const counts = await screen.findByLabelText('Volunteer country counts');
    expect(counts).toHaveTextContent('All-time contributing countries: —');
    expect(counts).toHaveTextContent('Currently active countries: —');
  });
});
it('counts unique countries across regular and historical map locations', async () => {
  const createLocation = (id, country) => ({
    _id: id,
    location: {
      country,
      coords: { lat: 45, lng: -75 },
    },
  });

  axios.get.mockResolvedValue({
    data: {
      users: [
        createLocation('1', 'United States'),
        createLocation('2', 'Canada'),
        createLocation('3', '  canada  '),
      ],
      mUsers: [
        createLocation('4', 'USA'),
        createLocation('5', 'Brazil'),
        createLocation('6', 'BRAZIL'),
      ],
      countryCounts: { allTime: 3, active: 2 },
    },
  });

  render(<TeamLocations />);

  expect(await screen.findByRole('heading', { name: /Total Countries:\s*3/i })).toBeInTheDocument();
});

it('excludes missing and blank countries from the map total', async () => {
  const users = ['', '   ', null, undefined, 'Japan'].map((country, index) => ({
    _id: String(index),
    location: {
      country,
      coords: { lat: 35, lng: 139 },
    },
  }));

  axios.get.mockResolvedValue({
    data: {
      users,
      mUsers: [],
      countryCounts: { allTime: 1, active: 1 },
    },
  });

  render(<TeamLocations />);

  expect(await screen.findByRole('heading', { name: /Total Countries:\s*1/i })).toBeInTheDocument();
});
