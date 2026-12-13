import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import thunk from 'redux-thunk';
import { MaterialConsumptionCards } from '../MaterialConsumption';
import materialStyles from '../MaterialConsumption.module.css';

let capturedBarChartData = null;
let capturedXAxisProps = null;

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }) => <div data-testid="recharts-responsive">{children}</div>,
  BarChart: ({ data, children }) => {
    capturedBarChartData = data;
    return (
      <div data-testid="most-wasted-bar-chart">
        <span data-testid="most-wasted-labels">
          {(data || []).map(item => item.material).join(', ')}
        </span>
        {children}
      </div>
    );
  },
  Bar: ({ children }) => <div>{children}</div>,
  XAxis: props => {
    capturedXAxisProps = props;
    return null;
  },
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  LabelList: () => null,
}));

vi.mock('../../../Issues/issueCharts', () => ({
  default: () => <div data-testid="mock-issue-chart" />,
}));
vi.mock('../../QuantityOfMaterialsUsed/QuantityOfMaterialsUsed', () => ({
  default: () => <div data-testid="mock-quantity-used" />,
}));
vi.mock('../../TotalMaterialCostPerProject/TotalMaterialCostPerProject', () => ({
  default: () => <div data-testid="mock-total-material-cost" />,
}));
vi.mock('../../../MaterialCostCorrelation', () => ({
  default: () => <div data-testid="mock-material-cost-correlation" />,
}));

const mockStore = configureMockStore([thunk]);

describe('MaterialConsumptionCards Most Wasted Materials layout', () => {
  beforeEach(() => {
    capturedBarChartData = null;
    capturedXAxisProps = null;
  });

  it('renders Most Wasted Materials with full-width card class and readable chart data in light mode', () => {
    const store = mockStore({
      theme: { darkMode: false },
      materials: { materialslist: [] },
    });

    render(
      <Provider store={store}>
        <MaterialConsumptionCards quantityOfMaterialsUsedData={[]} />
      </Provider>,
    );

    const card = screen.getByTestId('most-wasted-materials-card');
    expect(card.className).toContain(materialStyles.materialConsumptionCard);
    expect(card.className).toContain(materialStyles.mostWastedCard);
    expect(card.className).not.toContain(materialStyles.materialConsumptionCardDark);

    expect(screen.getByRole('heading', { name: 'Most Wasted Materials' })).toBeInTheDocument();
    expect(screen.getByTestId('most-wasted-labels')).toHaveTextContent(
      'Concrete, Steel Rebar, Lumber, Drywall, Insulation, Tiles, Paint, Electrical Wire',
    );
    expect(capturedBarChartData).toHaveLength(8);
    expect(capturedXAxisProps).toEqual(
      expect.objectContaining({
        angle: -35,
        textAnchor: 'end',
        interval: 0,
      }),
    );
    expect(screen.getByTestId('most-wasted-chart-container')).toHaveStyle({
      minWidth: '576px',
    });
  });

  it('applies dark mode card styling alongside full-width mostWastedCard class', () => {
    const store = mockStore({
      theme: { darkMode: true },
      materials: { materialslist: [] },
    });

    render(
      <Provider store={store}>
        <MaterialConsumptionCards quantityOfMaterialsUsedData={[]} />
      </Provider>,
    );

    const card = screen.getByTestId('most-wasted-materials-card');
    expect(card.className).toContain(materialStyles.mostWastedCard);
    expect(card.className).toContain(materialStyles.materialConsumptionCardDark);
  });
});
