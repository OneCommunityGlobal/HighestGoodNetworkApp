import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProgressOverTime, { useProgressReport } from './ProgressOverTime';
import ReportsView from '../../ReportsView';
import httpService from '../../../../../services/httpService';
import { ENDPOINTS } from '../../../../../utils/URL';

const mocks = vi.hoisted(() => ({ chart: null, darkMode: false }));

vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: mocks.darkMode } }),
}));
vi.mock('../../../../../services/httpService', () => ({ default: { get: vi.fn() } }));
vi.mock('react-chartjs-2', () => ({
  Line: props => {
    if (props.data?.datasets?.[0]?.label === 'Completed tasks') mocks.chart = props;
    return <div data-testid="line-chart" />;
  },
  Bar: () => null,
  Doughnut: () => null,
  Pie: () => null,
}));

const weeks = [
  { weekStart: '2026-12-06', weekEnd: '2026-12-12', completedTasks: 2, averageScore: null },
  { weekStart: '2026-12-13', weekEnd: '2026-12-19', completedTasks: 0, averageScore: 0 },
];

describe('Progress Over Time', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.chart = null;
    mocks.darkMode = false;
  });

  it('renders two labeled series on independent axes with null gaps, zero scores and tooltips', () => {
    render(<ProgressOverTime report={{ data: { progressOverTime: weeks } }} />);
    expect(screen.getByRole('heading', { name: 'Progress Over Time' })).toBeInTheDocument();
    const { data, options } = mocks.chart;
    expect(data.labels).toEqual(['2026-12-06 – 2026-12-12', '2026-12-13 – 2026-12-19']);
    expect(data.datasets[0]).toMatchObject({
      label: 'Completed tasks',
      data: [2, 0],
      yAxisID: 'tasks',
    });
    expect(data.datasets[1]).toMatchObject({
      label: 'Average score (%)',
      data: [null, 0],
      yAxisID: 'score',
      spanGaps: false,
    });
    expect(data.datasets[0].borderColor).not.toBe(data.datasets[1].borderColor);
    expect(options.plugins.legend.display).toBe(true);
    expect(options.scales.tasks.title.text).toBe('Completed tasks');
    expect(options.scales.score).toMatchObject({ min: 0, max: 100 });
    expect(options.scales.x.title.text).toBe('Week (Pacific time)');
    expect(options.plugins.tooltip.callbacks.afterBody([{ dataIndex: 0 }])).toBe(
      'Average score: No grades',
    );
    expect(
      options.plugins.tooltip.callbacks.label({
        dataset: data.datasets[1],
        parsed: { y: 0 },
        datasetIndex: 1,
      }),
    ).toBe('Average score (%): 0%');
  });

  it('handles loading, errors, empty records, and dark mode', () => {
    const { rerender } = render(<ProgressOverTime report={{ loading: true }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading weekly progress');
    rerender(<ProgressOverTime report={{ error: true }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Unable to load weekly progress');
    rerender(<ProgressOverTime report={{ data: { progressOverTime: [] } }} />);
    expect(screen.getByText('No dated task completions or grades available.')).toBeInTheDocument();
    expect(screen.queryByTestId('line-chart')).not.toBeInTheDocument();
    mocks.darkMode = true;
    rerender(<ProgressOverTime report={{ data: { progressOverTime: weeks } }} />);
    expect(mocks.chart.options.scales.x.ticks.color).toBe('#f1f5f9');
    expect(mocks.chart.options.plugins.tooltip.backgroundColor).toBe('#0f172a');
  });

  it('passes report dates and ignores responses from obsolete selections', async () => {
    let finishOldRequest;
    httpService.get.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          finishOldRequest = resolve;
        }),
    );
    httpService.get.mockResolvedValueOnce({ data: { progressOverTime: weeks } });
    const Report = ({ url, start }) => (
      <ProgressOverTime report={useProgressReport(url, start, '2026-12-19')} />
    );
    const { rerender } = render(<Report url="/old" start="2026-12-06" />);
    rerender(<Report url="/new" start="2026-12-13" />);
    await waitFor(() => expect(mocks.chart?.data.datasets[0].data).toEqual([2, 0]));
    expect(httpService.get).toHaveBeenLastCalledWith(
      '/new',
      expect.objectContaining({ params: { startDate: '2026-12-13', endDate: '2026-12-19' } }),
    );
    await act(async () => finishOldRequest({ data: { progressOverTime: [] } }));
    expect(
      screen.queryByText('No dated task completions or grades available.'),
    ).not.toBeInTheDocument();
  });

  it('displays a failed report request without rendering previous chart values', async () => {
    httpService.get.mockRejectedValueOnce(new Error('Network error'));
    const Report = () => <ProgressOverTime report={useProgressReport('/unavailable')} />;
    render(<Report />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Unable to load weekly progress');
    expect(screen.queryByTestId('line-chart')).not.toBeInTheDocument();
  });

  it('uses live class and student report endpoints when selections change across tabs', async () => {
    const classOne = 'class-one';
    const classTwo = 'class-two';
    const studentOne = 'student-one';
    const studentTwo = 'student-two';
    const progress = value => ({ progressOverTime: [{ ...weeks[0], completedTasks: value }] });
    httpService.get.mockImplementation(url => {
      const data = {
        [ENDPOINTS.EDUCATOR_REPORT_OVERVIEW()]: {
          ...progress(12),
          classes: [
            { _id: classOne, name: 'Live Class One' },
            { _id: classTwo, name: 'Live Class Two' },
          ],
          students: [
            { _id: studentOne, firstName: 'Live', lastName: 'Student One' },
            { _id: studentTwo, firstName: 'Live', lastName: 'Student Two' },
          ],
        },
        [ENDPOINTS.EDUCATOR_REPORT_CLASS(classOne)]: progress(6),
        [ENDPOINTS.EDUCATOR_REPORT_CLASS(classTwo)]: progress(3),
        [ENDPOINTS.EDUCATOR_REPORT_STUDENT(studentOne)]: progress(2),
        [ENDPOINTS.EDUCATOR_REPORT_STUDENT(studentTwo)]: progress(1),
      };
      return Promise.resolve({ data: data[url] });
    });
    render(<ReportsView />);
    await waitFor(() => expect(mocks.chart?.data.datasets[0].data).toEqual([12]));
    expect(screen.getByText('Strengths & Gaps by Subject')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Class Performance'));
    fireEvent.change(screen.getByLabelText('Select Class:'), { target: { value: classOne } });
    await waitFor(() => expect(mocks.chart?.data.datasets[0].data).toEqual([6]));
    fireEvent.change(screen.getByLabelText('Select Class:'), { target: { value: classTwo } });
    await waitFor(() => expect(mocks.chart?.data.datasets[0].data).toEqual([3]));
    fireEvent.click(screen.getByText('Individual Student Report'));
    fireEvent.change(screen.getByLabelText('Select Student:'), { target: { value: studentOne } });
    await waitFor(() => expect(mocks.chart?.data.datasets[0].data).toEqual([2]));
    fireEvent.change(screen.getByLabelText('Select Student:'), { target: { value: studentTwo } });
    await waitFor(() => expect(mocks.chart?.data.datasets[0].data).toEqual([1]));
  });
});
