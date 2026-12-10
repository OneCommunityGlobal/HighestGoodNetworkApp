import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import TotalReportBarGraph from '../TotalReportBarGraph';

const mockStore = configureMockStore();

const renderGraph = (props, darkMode = false) => {
  const store = mockStore({ theme: { darkMode } });
  return render(
    <Provider store={store}>
      <TotalReportBarGraph {...props} />
    </Provider>,
  );
};

describe('TotalReportBarGraph', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses high-contrast colors in light mode and dark mode without overflowing bar text', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 520,
      height: 360,
      top: 0,
      left: 0,
      right: 520,
      bottom: 360,
    });

    const data = [
      { label: '2022', value: 120 },
      { label: '2023', value: 6 },
      { label: '2024', value: 85 },
    ];

    const { rerender } = renderGraph({ barData: data, range: 'year', idSuffix: '-primary' }, false);

    const tallLabelLight = screen.getByText('120');
    const shortLabelLight = screen.getByText('6');
    expect(tallLabelLight).toHaveAttribute('data-placement', 'inside');
    expect(['#ffffff', 'rgb(255, 255, 255)']).toContain(tallLabelLight.style.fill);

    // Short bar label must sit above the bar using dark ink in light mode (never white-on-light).
    expect(shortLabelLight).toHaveAttribute('data-placement', 'above');
    expect(['#1f2937', 'rgb(31, 41, 55)']).toContain(shortLabelLight.style.fill);
    expect(Number.parseFloat(tallLabelLight.style.fontSize)).toBeLessThanOrEqual(16);

    const darkCompareStore = mockStore({ theme: { darkMode: true } });
    rerender(
      <Provider store={darkCompareStore}>
        <TotalReportBarGraph barData={data} range="year" idSuffix="-compare" />
      </Provider>,
    );

    const tallCompareDark = screen.getByText('120');
    const shortCompareDark = screen.getByText('6');
    expect(tallCompareDark).toHaveAttribute('data-placement', 'inside');
    expect(['#111827', 'rgb(17, 24, 39)']).toContain(tallCompareDark.style.fill);
    expect(shortCompareDark).toHaveAttribute('data-placement', 'above');
    expect(['#f8fafc', 'rgb(248, 250, 252)']).toContain(shortCompareDark.style.fill);
  });

  it('rotates and thins X-axis ticks and suppresses colliding above-bar labels on narrow viewports', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 280,
      height: 260,
      top: 0,
      left: 0,
      right: 280,
      bottom: 260,
    });

    const denseData = Array.from({ length: 14 }, (_, idx) => ({
      label: `2024-${String((idx % 12) + 1).padStart(2, '0')}${idx >= 12 ? '-B' : ''}`,
      value: 100 + idx,
    }));

    renderGraph({ barData: denseData, range: 'month', idSuffix: '-compare' }, false);

    const svg = screen.getByRole('img', { name: 'Bar chart by month' });
    expect(svg).toHaveAttribute('viewBox', '0 0 280 260');
    expect(svg).toHaveAttribute('width', '100%');

    // Rotated first tick label keeps X-axis readable when horizontal ticks would collide.
    const firstTick = screen.getByText('2024-01');
    expect(firstTick).toHaveAttribute('transform', 'rotate(-40)');

    // Thinning skips dense intermediate ticks rather than crowding all 14 labels onto 280px.
    const renderedTicks = denseData.filter(d => screen.queryByText(d.label) !== null);
    expect(renderedTicks.length).toBeLessThan(denseData.length);

    // Adjacent narrow bars keep tooltips on every bar while avoiding colliding visible value labels.
    denseData.forEach(item => {
      expect(screen.getByText(`${item.label}: ${item.value}`)).toBeInTheDocument();
    });
    const renderedValueLabels = denseData.filter(d => screen.queryByText(String(d.value)) !== null);
    expect(renderedValueLabels.length).toBeLessThan(denseData.length);
  });

  it('updates responsive SVG viewBox when the window resizes', () => {
    const rectSpy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      width: 600,
      height: 400,
      top: 0,
      left: 0,
      right: 600,
      bottom: 400,
    });

    const data = [
      { label: '2023', value: 45 },
      { label: '2024', value: 78 },
    ];

    renderGraph({ barData: data, range: 'year', idSuffix: '-primary' }, false);

    const svg = screen.getByRole('img', { name: 'Bar chart by year' });
    expect(svg).toHaveAttribute('viewBox', '0 0 600 432');

    rectSpy.mockReturnValue({
      width: 320,
      height: 260,
      top: 0,
      left: 0,
      right: 320,
      bottom: 260,
    });
    window.dispatchEvent(new Event('resize'));

    expect(svg).toHaveAttribute('viewBox', '0 0 320 260');
  });
});
