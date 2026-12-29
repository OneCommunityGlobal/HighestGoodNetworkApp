import axios from 'axios';
import { render, screen, fireEvent } from '@testing-library/react';
import TeamLocations from './TeamLocations';

const testState = vi.hoisted(() => ({ darkMode: false }));

vi.mock('axios', () => ({ default: { get: vi.fn() } }));

vi.mock('react-redux', () => ({
  useSelector: selector =>
    selector({
      auth: { user: { role: 'Volunteer' } },
      theme: { darkMode: testState.darkMode },
    }),
}));

vi.mock('react-leaflet', async () => {
  const { forwardRef } = await import('react');
  return {
    MapContainer: forwardRef(({ children }, ref) => <div ref={ref}>{children}</div>),
    TileLayer: () => null,
    useMapEvents: () => ({ getZoom: () => 3 }),
  };
});

vi.mock('./TestSafeMarkerCluster', () => ({
  default: ({ children }) => <div>{children}</div>,
}));
vi.mock('./AddOrEditPopup', () => ({ default: () => null }));
vi.mock('./ListUsersPopUp', () => ({ default: () => null }));
vi.mock('./MarkerPopup', () => ({ default: () => null }));
vi.mock('./TeamLocationsTable', () => ({ default: () => null }));

const mockCountryCounts = {
  allTime: 3,
  active: 2,
  allTimeCountries: ['brazil', 'canada', 'united states'],
  activeCountries: ['canada', 'united states'],
};

function mockLocations(countryCounts = mockCountryCounts) {
  axios.get.mockResolvedValue({
    data: { users: [], mUsers: [], countryCounts },
  });
}

describe('Team Locations country counts', () => {
  afterEach(() => {
    vi.clearAllMocks();
    testState.darkMode = false;
  });

  it('shows only the all-time and active country counts', async () => {
    mockLocations();

    render(<TeamLocations />);

    await screen.findByRole('button', {
      name: /All-time contributing countries:\s*3/i,
    });

    const counts = screen.getByLabelText('Volunteer country counts');

    expect(counts).toHaveTextContent('All-time contributing countries: 3');
    expect(counts).toHaveTextContent('Currently active countries: 2');
    expect(screen.queryByText('Total Countries:')).not.toBeInTheDocument();
  });

  it('shows the counts in dark mode', async () => {
    testState.darkMode = true;
    mockLocations();

    render(<TeamLocations />);

    await screen.findByRole('button', {
      name: /All-time contributing countries:\s*3/i,
    });

    const counts = screen.getByLabelText('Volunteer country counts');

    expect(counts).toHaveTextContent('All-time contributing countries: 3');
    expect(counts).toHaveTextContent('Currently active countries: 2');
  });

  it('opens and closes the all-time country details', async () => {
    mockLocations();

    render(<TeamLocations />);

    const button = await screen.findByRole('button', {
      name: /All-time contributing countries:\s*3/i,
    });

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('brazil')).not.toBeInTheDocument();

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('brazil')).toBeVisible();
    expect(screen.getByText('canada')).toBeVisible();
    expect(screen.getByText('united states')).toBeVisible();
    expect(screen.getAllByRole('listitem')).toHaveLength(3);

    fireEvent.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('brazil')).not.toBeInTheDocument();
  });

  it('disables country details when the API has not supplied a list', async () => {
    mockLocations({ allTime: 76, active: 23 });

    render(<TeamLocations />);

    const button = await screen.findByRole('button', {
      name: /All-time contributing countries:\s*76/i,
    });

    expect(button).toBeDisabled();
    expect(screen.getByLabelText('Volunteer country counts')).toHaveTextContent(
      'Currently active countries: 23',
    );
  });

  it('shows placeholders when the backend has not supplied counts', async () => {
    axios.get.mockResolvedValue({
      data: { users: [], mUsers: [] },
    });

    render(<TeamLocations />);

    await screen.findByRole('button', {
      name: /All-time contributing countries:/i,
    });

    const counts = screen.getByLabelText('Volunteer country counts');

    expect(counts).toHaveTextContent('All-time contributing countries: —');
    expect(counts).toHaveTextContent('Currently active countries: —');

    expect(
      screen.getByRole('button', {
        name: /All-time contributing countries:/i,
      }),
    ).toBeDisabled();
  });

  it('displays zero when no contributing countries exist', async () => {
    mockLocations({
      allTime: 0,
      active: 0,
      allTimeCountries: [],
      activeCountries: [],
    });

    render(<TeamLocations />);

    await screen.findByRole('button', {
      name: /All-time contributing countries:\s*0/i,
    });

    expect(screen.getByLabelText('Volunteer country counts')).toHaveTextContent(
      'Currently active countries: 0',
    );
  });
});
