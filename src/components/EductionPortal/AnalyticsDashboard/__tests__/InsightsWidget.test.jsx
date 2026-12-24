import { act, render, screen, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import httpService from '../../../../services/httpService';
import { ENDPOINTS } from '../../../../utils/URL';
import InsightsWidget, { SummaryCard, getTrend } from '../InsightsWidget';
import styles from '../InsightsWidget.module.css';

vi.mock('../../../../services/httpService', () => ({ default: { get: vi.fn() } }));

// Shape returned by GET /api/educator/insights
const API_DATA = {
  averageScore: 78.5,
  scoreChange: 5.2,
  completionRate: 87.3,
  completionChange: 3.1,
  totalStudents: 245,
  studentGrowth: 12,
  activeStudents: 198,
  activeChange: 8,
  topStudents: [
    { id: 's1', name: 'Alex Johnson', score: 95.8, avatar: 'AJ', trend: 2.5 },
    { id: 's2', name: 'Maria Garcia', score: 94.2, avatar: 'MG', trend: 1.8 },
    { id: 's3', name: 'James Wilson', score: 92.5, avatar: 'JW', trend: -0.5 },
  ],
  lifeStrategies: [
    { id: 'l1', strategy: 'Everything you do should increase choices', impact: 92 },
    { id: 'l2', strategy: 'Ask "what would Love do?"', impact: 88 },
    { id: 'l3', strategy: 'Choose to lead with observation', impact: 76 },
    { id: 'l4', strategy: 'Practice improving your emotional intelligence', impact: 79 },
  ],
};

const mockStore = configureMockStore([]);

const renderWidget = (darkMode = false) =>
  render(
    <Provider store={mockStore({ theme: { darkMode } })}>
      <InsightsWidget />
    </Provider>,
  );

const waitForData = () => screen.findByText('Key Insights');

describe('InsightsWidget', () => {
  beforeEach(() => {
    httpService.get.mockReset();
    httpService.get.mockResolvedValue({ data: API_DATA });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads its data from the insights endpoint', async () => {
    renderWidget();
    await waitForData();

    expect(httpService.get).toHaveBeenCalledWith(ENDPOINTS.EDUCATOR_INSIGHTS());
    expect(screen.getByText('Alex Johnson')).toBeInTheDocument();
  });

  it('builds the actionable insight from the life strategy numbers', async () => {
    renderWidget();
    await waitForData();

    expect(
      screen.getByText(
        "Tasks applying 'Everything you do should increase choices' have the highest completion rate (92%). 'Choose to lead with observation' has the lowest (76%); consider reinforcing it with your students.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/9x lift/)).not.toBeInTheDocument();
    // The old sample-data course button is gone.
    expect(screen.queryByRole('button', { name: /course/i })).not.toBeInTheDocument();
  });

  it('shows empty states when there is no graded or tagged work yet', async () => {
    httpService.get.mockResolvedValue({
      data: { ...API_DATA, topStudents: [], lifeStrategies: [] },
    });
    renderWidget();
    await waitForData();

    expect(screen.getByText('No graded tasks yet.')).toBeInTheDocument();
    expect(screen.getByText('No tasks tagged with a life strategy yet.')).toBeInTheDocument();
    expect(screen.queryByText('Actionable Insight:')).not.toBeInTheDocument();
  });

  it('shows the server error message when the request fails', async () => {
    httpService.get.mockRejectedValue({ response: { data: { error: 'Failed to load insights' } } });
    renderWidget();

    expect(await screen.findByText('Error: Failed to load insights')).toBeInTheDocument();
  });

  it('rejects responses with invalid scores', async () => {
    httpService.get.mockResolvedValue({ data: { ...API_DATA, averageScore: 140 } });
    renderWidget();

    expect(await screen.findByText('Error: Invalid score values')).toBeInTheDocument();
  });

  it('shows the loading spinner, then the insights', async () => {
    renderWidget();
    expect(screen.getByText('Loading insights...')).toBeInTheDocument();

    await waitForData();
    expect(screen.queryByText('Loading insights...')).not.toBeInTheDocument();
    expect(screen.getByText('Impact of Life Strategies')).toBeInTheDocument();
    expect(screen.getByText('Top Performing Students')).toBeInTheDocument();
  });

  describe('Impact of Life Strategies', () => {
    it('sorts strategies in descending order of impact', async () => {
      renderWidget();
      await waitForData();

      const values = screen
        .getAllByRole('progressbar')
        .map(bar => Number(bar.getAttribute('value')));

      expect(values).toEqual([92, 88, 79, 76]);
    });

    it('colors each bar using the legend thresholds', async () => {
      renderWidget();
      await waitForData();

      const colorFor = name =>
        screen.getByRole('progressbar', { name }).style.getPropertyValue('--impact-color');

      expect(colorFor('Everything you do should increase choices')).toBe('#10b981');
      expect(colorFor('Ask "what would Love do?"')).toBe('#84cc16');
      expect(colorFor('Practice improving your emotional intelligence')).toBe('#fbbf24');
      expect(colorFor('Choose to lead with observation')).toBe('#fbbf24');
    });

    it('only uses bar colors that appear in the legend', async () => {
      renderWidget();
      await waitForData();

      const legendColors = screen
        .getAllByTestId('legend-dot')
        .map(dot => dot.style.backgroundColor);
      // Normalize the hex custom property to the rgb() form jsdom uses for the legend dots
      const toRgb = color => {
        const el = document.createElement('div');
        el.style.backgroundColor = color;
        return el.style.backgroundColor;
      };
      const barColors = screen
        .getAllByRole('progressbar')
        .map(bar => toRgb(bar.style.getPropertyValue('--impact-color')));

      barColors.forEach(color => expect(legendColors).toContain(color));
    });

    it('renders a legend entry for every impact level', async () => {
      renderWidget();
      await waitForData();

      [
        'High Impact (90+)',
        'Good Result (80-89)',
        'Moderate Impact (70-79)',
        'Low Impact (<70)',
      ].forEach(label => expect(screen.getByText(label)).toBeInTheDocument());
    });

    it('exposes accessible progressbar attributes', async () => {
      renderWidget();
      await waitForData();

      const bar = screen.getByRole('progressbar', {
        name: 'Everything you do should increase choices',
      });
      expect(bar.tagName).toBe('PROGRESS');
      expect(bar).toHaveAttribute('value', '92');
      expect(bar).toHaveAttribute('max', '100');
      expect(bar).toHaveAttribute('aria-valuetext', '92% impact');
    });
  });

  describe('Top Performing Students', () => {
    it('shows positive and negative trends with matching styles', async () => {
      renderWidget();
      await waitForData();

      expect(screen.getByText('↑ 2.5%')).toHaveClass(styles.trendPositive);
      expect(screen.getByText('↓ 0.5%')).toHaveClass(styles.trendNegative);
    });
  });

  describe('summary cards', () => {
    it('shows count changes as whole numbers', async () => {
      renderWidget();
      await waitForData();

      expect(screen.getByText(/\+12 this month/)).toBeInTheDocument();
      expect(screen.getByText(/\+8 this month/)).toBeInTheDocument();
      expect(screen.queryByText(/\+12\.0/)).not.toBeInTheDocument();
    });

    it('shows percentage changes with one decimal place', async () => {
      renderWidget();
      await waitForData();

      expect(screen.getByText(/\+5\.2% this month/)).toBeInTheDocument();
      expect(screen.getByText(/\+3\.1% this month/)).toBeInTheDocument();
    });
  });

  it('clears pending timers on unmount', async () => {
    vi.useFakeTimers();
    httpService.get.mockRejectedValue(new Error('offline'));
    const { unmount } = renderWidget();
    // Let the rejected request settle so the retry timer is scheduled
    await act(async () => {
      await Promise.resolve();
    });
    expect(vi.getTimerCount()).toBeGreaterThan(0);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('applies dark mode styles when enabled', async () => {
    renderWidget(true);
    await waitForData();

    expect(screen.getByTestId('insights-widget')).toHaveClass(styles.dark);
  });
});

describe('SummaryCard', () => {
  const changeLine = () => screen.getByTestId('card-change');

  it('renders a positive change as green with an up arrow', () => {
    render(<SummaryCard title="Score" value={78.5} change={5.2} unit="%" />);
    const line = changeLine();

    expect(line).toHaveClass(styles.changePositive);
    expect(within(line).getByText('↑')).toBeInTheDocument();
    expect(line).toHaveTextContent('+5.2% this month');
  });

  it('renders a negative change as red with a down arrow', () => {
    render(<SummaryCard title="Score" value={78.5} change={-2.4} unit="%" />);
    const line = changeLine();

    expect(line).toHaveClass(styles.changeNegative);
    expect(within(line).getByText('↓')).toBeInTheDocument();
    expect(line).toHaveTextContent('-2.4% this month');
  });

  it('renders a zero change as neutral instead of a loss', () => {
    render(<SummaryCard title="Score" value={78.5} change={0} unit="%" />);
    const line = changeLine();

    expect(line).toHaveClass(styles.changeNeutral);
    expect(line).not.toHaveClass(styles.changeNegative);
    expect(within(line).getByText('–')).toBeInTheDocument();
    expect(line).toHaveTextContent('0.0% this month');
  });

  it('formats counts without decimals or units', () => {
    render(<SummaryCard title="Students" value={1245} change={-3} isCount />);

    expect(screen.getByText('1,245')).toBeInTheDocument();
    expect(changeLine()).toHaveTextContent('-3 this month');
  });

  it('renders nothing without a title or value', () => {
    const { container: noTitle } = render(<SummaryCard value={10} change={1} />);
    const { container: noValue } = render(<SummaryCard title="Score" value={null} change={1} />);

    expect(noTitle).toBeEmptyDOMElement();
    expect(noValue).toBeEmptyDOMElement();
  });
});

describe('getTrend', () => {
  it('classifies values as up, down or flat', () => {
    expect(getTrend(2.5)).toBe('up');
    expect(getTrend(-0.5)).toBe('down');
    expect(getTrend(0)).toBe('flat');
  });
});
