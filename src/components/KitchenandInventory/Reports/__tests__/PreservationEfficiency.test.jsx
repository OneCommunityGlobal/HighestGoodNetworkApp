import { render as renderUI, screen, fireEvent, act, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import { createStore } from 'redux';
import { MemoryRouter } from 'react-router-dom';
import { themeReducer } from '../../../../reducers/themeReducer';
import PreservationEfficiency from '../PreservationEfficiency';
import report from '../preservationReport.mock.json';
import KitchenHeader from '../../../KitchenInterfaces/KitchenHeader';

const render = (ui, darkMode = false) => {
  // Real theme reducer, so tests toggle dark mode the same way the app does.
  const store = createStore((state, action) => ({ theme: themeReducer(state?.theme, action) }), {
    theme: { darkMode },
  });
  return { ...renderUI(<Provider store={store}>{ui}</Provider>), store };
};

describe('Preservation efficiency report', () => {
  it('renders mock metrics and sustainability details', () => {
    render(
      <MemoryRouter>
        <PreservationEfficiency />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: 'Total Preserved' })).toBeInTheDocument();
    expect(screen.getByText('180 lbs')).toBeInTheDocument();
    expect(screen.getByText('Tomato Sauce')).toBeInTheDocument();
    expect(screen.getByText('6-12 months')).toBeInTheDocument();
    expect(screen.getByText('-22%')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'week' } });
    expect(screen.getByRole('combobox').value).toBe('week');
  });

  it('derives cards and achievement text from the supplied report', () => {
    render(
      <MemoryRouter>
        <PreservationEfficiency
          report={{ ...report, totalPreserved: 321, wasteSavedLbs: 90, efficiencyRate: 0.85 }}
        />
      </MemoryRouter>,
    );
    expect(screen.getByText('321')).toBeInTheDocument();
    expect(
      screen.getByText('Preserved 321 items, preventing 90 lbs of food waste.'),
    ).toBeInTheDocument();
    expect(screen.getAllByText('85%')).toHaveLength(2);
  });

  it('marks Reports active and supports the mobile menu', () => {
    render(
      <MemoryRouter initialEntries={['/kitchenandinventory/reports/preservation-efficiency']}>
        <KitchenHeader />
      </MemoryRouter>,
    );
    expect(screen.getByRole('link', { name: 'Reports' })).toHaveAttribute('aria-current', 'page');
    const toggle = screen.getByRole('button', { name: 'Toggle navigation' });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Close menu' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('updates the report and header immediately when the app theme changes', () => {
    const { store } = render(
      <MemoryRouter initialEntries={['/kitchenandinventory/reports/preservation-efficiency']}>
        <KitchenHeader />
        <PreservationEfficiency />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'quarter' } });
    expect(screen.getByRole('main')).toHaveAttribute('data-theme', 'light');
    expect(screen.getByRole('banner')).toHaveAttribute('data-theme', 'light');
    act(() => store.dispatch({ type: 'TOGGLE_THEME' }));
    expect(screen.getByRole('main')).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByRole('banner')).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByRole('combobox')).toHaveValue('quarter');
    expect(screen.getByText('180 lbs')).toBeInTheDocument();
    act(() => store.dispatch({ type: 'TOGGLE_THEME' }));
    expect(screen.getByRole('main')).toHaveAttribute('data-theme', 'light');
    expect(screen.getByRole('banner')).toHaveAttribute('data-theme', 'light');
  });

  it('loads in dark mode and keeps all report tabs available', () => {
    render(
      <MemoryRouter initialEntries={['/kitchenandinventory/reports/preservation-efficiency']}>
        <PreservationEfficiency />
      </MemoryRouter>,
      true,
    );
    expect(screen.getByRole('main')).toHaveAttribute('data-theme', 'dark');
    const tabs = within(screen.getByRole('navigation', { name: 'Report categories' }));
    ['Overview', 'Sustainability Dashboard'].forEach(tab =>
      expect(tabs.getByText(tab)).toBeInTheDocument(),
    );
    expect(tabs.getByRole('link', { name: 'Preservation Efficiency' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(tabs.getByRole('link', { name: 'Forecast Accuracy' })).toHaveAttribute(
      'href',
      '/kitchenandinventory/reports/forecast-accuracy',
    );
    expect(screen.getByRole('heading', { name: 'Preservation Impact' })).toBeInTheDocument();
  });
});
