import { render, screen, fireEvent, within } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import ReportsView from '../ReportsView';
import classStyles from '../components/ClassPerformanceView/ClassPerformanceView.module.css';
import { buildStrengthsInsight, buildTrendInsight } from '../utils/insightUtils';
import { strengthsGapsData, performanceTrendData } from '../mockdata';

vi.mock('../ReportChart', () => ({ default: () => <div data-testid="overview-chart" /> }));
vi.mock('../components/ReportChart/ReportChart', () => ({
  default: () => <div data-testid="class-chart" />,
}));

const overviewActions = [
  'Set Target Goals',
  'Study Schedule Tips',
  'Review Notes lesson plans',
  'Get one goal for Art',
  'Ask teacher for more Game Genius lessons',
  'Explore Power Play activities',
  'Learn more about choice-making strategies',
  'Tips for emotional intelligence',
];
const classActions = [
  'Analyze Micro Lesson Strategies',
  'Learn about application strategies',
  'Review lesson plans',
  'Explore more videos',
  'Review student assessments',
  'Plan story sessions',
];
const mockStore = configureMockStore([]);
const renderReports = darkMode =>
  render(
    <Provider store={mockStore({ theme: { darkMode } })}>
      <ReportsView />
    </Provider>,
  );

describe.each([false, true])('Reports insight actions (darkMode=%s)', darkMode => {
  it('preserves all overview insights, charts, filters and tabs without placeholder actions', () => {
    renderReports(darkMode);
    overviewActions.forEach(action => expect(screen.queryByText(action)).not.toBeInTheDocument());
    const alerts = screen.getAllByRole('alert');
    expect(alerts).toHaveLength(4);
    expect(alerts[0]).toHaveTextContent(buildStrengthsInsight(strengthsGapsData));
    expect(alerts[1]).toHaveTextContent(buildTrendInsight(performanceTrendData.datasets));
    expect(alerts[2]).toHaveTextContent(
      "You found 'Game Genius' and 'Power Play' particularly engaging. These strategies seem to align with your learning style. Strategies like 'Curious Dropout' might require a different approach for you.",
    );
    expect(alerts[3]).toHaveTextContent(
      "Consistently applying 'Everything you do should increase choices' seems to correlate with positive learning experiences for you. Consider focusing more on 'Practice improving your emotional intelligence' to enhance your overall well-being and learning.",
    );
    alerts.forEach(alert => expect(within(alert).queryByRole('button')).not.toBeInTheDocument());
    expect(screen.getAllByTestId('overview-chart')).toHaveLength(3);
    const filters = screen.getAllByRole('button', { name: 'All Subjects' });
    expect(filters).toHaveLength(2);
    fireEvent.click(filters[0]);
    fireEvent.click(screen.getAllByRole('menuitem', { name: 'Mathematics' })[0]);
    expect(screen.getAllByRole('button', { name: 'Mathematics' })).toHaveLength(2);
    fireEvent.click(screen.getByText('Individual Student Report'));
    expect(screen.getByLabelText('Select Student:')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Overview'));
    expect(screen.getAllByRole('alert')).toHaveLength(4);
  });

  it('preserves each class’s titles, messages and alert types without any of the six actions', async () => {
    renderReports(darkMode);
    fireEvent.click(screen.getByText('Class Performance'));
    expect(screen.getByText('Select a Class')).toBeInTheDocument();
    const select = screen.getByLabelText('Select Class:');
    const classes = [
      [
        '1',
        'Game Lesson Strategy:',
        'The Game Lesson Strategy has been effective. Students respond well to interactive gameplay.',
        'Conversation Practice:',
        'Conversing practice showed room for improvement. Consider focusing more on practical applications.',
        'Success',
        'Warning',
      ],
      [
        '2',
        'Excellent Performance:',
        'Grade 6B is performing above average. The Experiment Lab strategy is highly effective.',
        'Growing Engagement:',
        'Video Analysis is improving. Continue integrating multimedia into lessons.',
        'Success',
        'Info',
      ],
      [
        '3',
        'Below Average Performance:',
        'Grade 4C needs additional support in English. Consider differentiated instruction.',
        'Strength: Story Time:',
        'Story Time is highly effective. Increase frequency of narrative-based activities.',
        'Warning',
        'Info',
      ],
    ];
    for (const [id, title, message, secondTitle, secondMessage, type, secondType] of classes) {
      fireEvent.change(select, { target: { value: id } });
      expect(screen.getByText('Generating insights...')).toBeInTheDocument();
      await screen.findByText(title, {}, { timeout: 3000 });
      const alerts = screen.getAllByRole('alert');
      expect(alerts).toHaveLength(2);
      expect(alerts[0]).toHaveTextContent(message);
      expect(alerts[0]).toHaveClass(classStyles[`insightAlert${type}`]);
      expect(alerts[1]).toHaveTextContent(secondTitle);
      expect(alerts[1]).toHaveTextContent(secondMessage);
      expect(alerts[1]).toHaveClass(classStyles[`insightAlert${secondType}`]);
      classActions.forEach(action => expect(screen.queryByText(action)).not.toBeInTheDocument());
      alerts.forEach(alert => expect(within(alert).queryByRole('button')).not.toBeInTheDocument());
      expect(screen.getAllByTestId('class-chart')).toHaveLength(2);
      expect(select).toHaveValue(id);
    }
  });
});
