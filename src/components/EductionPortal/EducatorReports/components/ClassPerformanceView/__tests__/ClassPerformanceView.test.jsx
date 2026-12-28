import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useSelector } from 'react-redux';
import httpService from '~/services/httpService';
import { ENDPOINTS } from '~/utils/URL';
import ReportsView from '../../../ReportsView';
import styles from '../ClassPerformanceView.module.css';

vi.mock('react-redux', () => ({ useSelector: vi.fn() }));
vi.mock('~/services/httpService', () => ({ default: { get: vi.fn() } }));
vi.mock('../../../ReportChart', () => ({ default: () => null }));
vi.mock('../../ReportChart/ReportChart', () => ({ default: () => null }));

const report = {
  lessonThemes: ['Mathematics', 'Science', 'Reading', 'Writing', 'Art'],
  students: [
    {
      studentId: 'student-a',
      studentName: 'Alice Chen',
      themeCompletion: [
        { theme: 'Mathematics', completionPercentage: 0 },
        { theme: 'Science', completionPercentage: 50 },
        { theme: 'Reading', completionPercentage: 70 },
        { theme: 'Writing', completionPercentage: 100 },
        { theme: 'Art', completionPercentage: null },
      ],
    },
    { studentId: 'student-b', studentName: 'Bob Lopez', themeCompletion: [] },
  ],
};

const setTheme = darkMode => {
  useSelector.mockImplementation(selector => selector({ theme: { darkMode } }));
};

const openClassTab = async () => {
  render(<ReportsView />);
  fireEvent.click(screen.getByText('Class Performance'));
  await screen.findByRole('option', { name: 'Room A' });
};

const selectClass = value =>
  fireEvent.change(screen.getByLabelText('Select Class:'), { target: { value } });

beforeEach(() => {
  vi.resetAllMocks();
  setTheme(false);
  httpService.get.mockResolvedValueOnce({
    data: [
      { _id: 'class-a', name: 'Room A' },
      { _id: 'class-b', name: 'Room B' },
    ],
  });
});

test('loads the selected class and displays the completion matrix and legend', async () => {
  httpService.get.mockResolvedValueOnce({ data: report });
  await openClassTab();
  expect(screen.getByRole('heading', { name: 'Select a Class' })).toBeInTheDocument();

  selectClass('class-a');
  expect(screen.getByRole('status')).toHaveTextContent('Loading lesson theme completion');
  const table = await screen.findByRole('table', { name: 'Lesson Theme Completion' });
  expect(httpService.get).toHaveBeenCalledWith(
    ENDPOINTS.EDUCATOR_CLASS_REPORT('class-a'),
    expect.objectContaining({ signal: expect.any(AbortSignal) }),
  );
  expect(
    within(table)
      .getAllByRole('columnheader')
      .map(header => header.textContent),
  ).toEqual(['Student', ...report.lessonThemes]);
  expect(
    within(table)
      .getAllByRole('rowheader')
      .map(header => header.textContent),
  ).toEqual(['Alice Chen', 'Bob Lopez']);

  const alice = within(within(table).getByRole('row', { name: /Alice Chen/ }));
  const legend = within(screen.getByRole('list', { name: 'Lesson completion legend' }));
  [
    ['0%', 'Below 50%', styles.critical],
    ['50%', '50% to <70%', styles.needsImprovement],
    ['70%', '70% to <85%', styles.good],
    ['100%', '85–100%', styles.excellent],
    ['N/A', 'N/A (no applicable lessons)', styles.unavailable],
  ].forEach(([value, band, color]) => {
    expect(alice.getByRole('cell', { name: value })).toHaveClass(color);
    expect(legend.getByText(band)).toHaveClass(color);
  });
  expect(
    within(within(table).getByRole('row', { name: /Bob Lopez/ })).getAllByRole('cell', {
      name: 'N/A',
    }),
  ).toHaveLength(report.lessonThemes.length);
  expect(await screen.findByText('Class Average')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Strengths & Gaps by Subject' })).toBeInTheDocument();
});

test('keeps the latest class visible when a slower previous request finishes', async () => {
  let resolvePrevious;
  httpService.get
    .mockReturnValueOnce(
      new Promise(resolve => {
        resolvePrevious = resolve;
      }),
    )
    .mockResolvedValueOnce({
      data: {
        lessonThemes: ['History'],
        students: [
          {
            studentId: 'student-c',
            studentName: 'Carol',
            themeCompletion: [{ theme: 'History', completionPercentage: 25 }],
          },
        ],
      },
    });
  await openClassTab();

  selectClass('class-a');
  selectClass('class-b');
  const table = await screen.findByRole('table', { name: 'Lesson Theme Completion' });
  expect(within(table).getByRole('columnheader', { name: 'History' })).toBeInTheDocument();
  expect(within(table).getByRole('cell', { name: '25%' })).toBeInTheDocument();
  await act(async () => resolvePrevious({ data: report }));
  expect(within(table).getByRole('rowheader', { name: 'Carol' })).toBeInTheDocument();
  expect(within(table).queryByRole('rowheader', { name: 'Alice Chen' })).not.toBeInTheDocument();
});

test('handles failed reports, empty classes and classes with no themed lessons', async () => {
  httpService.get
    .mockRejectedValueOnce(new Error('Request failed'))
    .mockResolvedValueOnce({ data: { students: [], lessonThemes: [] } })
    .mockResolvedValueOnce({ data: { students: report.students, lessonThemes: [] } });
  await openClassTab();
  selectClass('class-a');
  expect(await screen.findByText('Unable to load lesson theme completion.')).toHaveAttribute(
    'role',
    'alert',
  );
  selectClass('class-b');
  expect(await screen.findByText('No students in this class.')).toBeInTheDocument();
  selectClass('class-a');
  expect(
    await screen.findByText('No themed lessons are assigned to this class.'),
  ).toBeInTheDocument();
});

test('uses the dark palette and keeps invalid values unavailable', async () => {
  setTheme(true);
  httpService.get.mockResolvedValueOnce({
    data: {
      lessonThemes: ['Mathematics', 'Science'],
      students: [
        {
          studentId: 'student-a',
          studentName: 'Alice Chen',
          themeCompletion: [
            { theme: 'Mathematics', completionPercentage: Infinity },
            { theme: 'Science', completionPercentage: 101 },
          ],
        },
      ],
    },
  });
  await openClassTab();
  selectClass('class-a');
  const table = await screen.findByRole('table', { name: 'Lesson Theme Completion' });
  expect(screen.getByRole('region', { name: 'Lesson Theme Completion' })).toHaveClass(
    styles.darkMode,
  );
  expect(within(table).getAllByRole('cell', { name: 'N/A' })).toHaveLength(2);
});
