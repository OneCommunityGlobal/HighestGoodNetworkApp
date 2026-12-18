import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import axios from 'axios';
import InteractiveMap from '../InteractiveMap';

const state = vi.hoisted(() => ({ map: null, darkMode: false }));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: state.darkMode } }),
}));
vi.mock('react-router-dom', () => ({ useHistory: () => ({ push: vi.fn() }) }));
vi.mock('../MapSharedComponents', () => ({ MapConfig: { tileUrl: '/tiles/{z}/{x}/{y}.png' } }));
vi.mock('react-datepicker', () => ({ default: () => null }));
vi.mock('@changey/react-leaflet-markercluster', () => ({ default: ({ children }) => children }));
vi.mock('react-leaflet', async importOriginal => {
  const leaflet = await importOriginal();
  /** Expose the real Leaflet instance for interaction assertions. */
  function MapProbe() {
    state.map = leaflet.useMap();
    return null;
  }
  return {
    ...leaflet,
    MapContainer: ({ children, ...props }) => (
      <leaflet.MapContainer {...props}>
        <MapProbe />
        {children}
      </leaflet.MapContainer>
    ),
  };
});

/** Wait for the data request to mount the real map and its controls. */
async function renderMap() {
  const view = render(<InteractiveMap />);
  await screen.findByRole('button', { name: 'Zoom in' });
  return view;
}

beforeEach(() => {
  state.darkMode = false;
  state.map = null;
  axios.get.mockResolvedValue({ data: { data: [] } });
});

it('leaves wheel scrolling to the page on initial hover and after leaving/re-entering', async () => {
  await renderMap();
  const container = state.map.getContainer();
  fireEvent.pointerEnter(container);
  expect(state.map.scrollWheelZoom.enabled()).toBe(false);
  expect(fireEvent.wheel(container, { deltaY: 100 })).toBe(true);

  fireEvent.pointerDown(container);
  expect(state.map.scrollWheelZoom.enabled()).toBe(true);
  expect(fireEvent.wheel(container, { deltaY: 100 })).toBe(false);

  fireEvent.pointerLeave(container);
  fireEvent.pointerEnter(container);
  expect(state.map.scrollWheelZoom.enabled()).toBe(false);
  expect(fireEvent.wheel(container, { deltaY: 100 })).toBe(true);

  fireEvent.click(container);
  expect(state.map.scrollWheelZoom.enabled()).toBe(true);
});

it('preserves both zoom controls and the single-world minimum zoom', async () => {
  await renderMap();
  const initialZoom = state.map.getZoom();
  fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
  expect(state.map.getZoom()).toBe(initialZoom + 1);
  expect(state.map.scrollWheelZoom.enabled()).toBe(true);
  fireEvent.pointerLeave(state.map.getContainer());
  fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
  expect(state.map.getZoom()).toBe(initialZoom);
  expect(state.map.getMinZoom()).toBe(2);
  expect(state.map.options.worldCopyJump).toBe(false);
  const tileLayers = Object.values(state.map._layers).filter(layer => layer.getTileSize);
  expect(tileLayers).toHaveLength(1);
  expect(tileLayers[0].options.noWrap).toBe(true);
});

it('removes interaction listeners and disables wheel zoom on unmount', async () => {
  const { unmount } = await renderMap();
  const map = state.map;
  const container = map.getContainer();
  fireEvent.click(container);
  expect(map.scrollWheelZoom.enabled()).toBe(true);
  const removeListener = vi.spyOn(container, 'removeEventListener');
  unmount();
  expect(map.scrollWheelZoom.enabled()).toBe(false);
  expect(removeListener).toHaveBeenCalledWith('pointerdown', expect.any(Function), true);
  expect(removeListener).toHaveBeenCalledWith('click', expect.any(Function), true);
  expect(removeListener).toHaveBeenCalledWith('pointerleave', expect.any(Function));
  fireEvent.pointerDown(container);
  fireEvent.click(container);
  expect(map.scrollWheelZoom.enabled()).toBe(false);
});

it('resets wheel zoom when changing themes remounts the map', async () => {
  const { rerender } = await renderMap();
  const oldMap = state.map;
  fireEvent.click(oldMap.getContainer());
  state.darkMode = true;
  rerender(<InteractiveMap />);
  await waitFor(() => expect(state.map).not.toBe(oldMap));
  expect(oldMap.scrollWheelZoom.enabled()).toBe(false);
  expect(state.map.scrollWheelZoom.enabled()).toBe(false);
  fireEvent.pointerDown(state.map.getContainer());
  expect(state.map.scrollWheelZoom.enabled()).toBe(true);
  fireEvent.pointerLeave(state.map.getContainer());
  expect(state.map.scrollWheelZoom.enabled()).toBe(false);
});
