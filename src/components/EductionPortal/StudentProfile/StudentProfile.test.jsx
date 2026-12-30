import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import StudentProfile from './StudentProfile';
import { getEducatorStudentProgress } from '../../../services/educationService';

vi.mock('../../../services/educationService', () => ({
  getEducatorStudentProgress: vi.fn(),
}));
vi.mock('react-router-dom', () => ({
  useParams: () => ({ studentId: 'student-one' }),
  useHistory: () => ({ goBack: vi.fn() }),
}));
vi.mock('react-redux', () => ({
  useSelector: selector => selector({ theme: { darkMode: false } }),
}));

const baseStudentData = {
  progress: { completed: [], inProgress: [], notStarted: [] },
  summary: { totalCompleted: 0, totalAtoms: 0 },
};

describe('StudentProfile info grid', () => {
  it('shows the real teacher, support member, location, timezone, grade and joined date from the API', async () => {
    getEducatorStudentProgress.mockResolvedValue({
      ...baseStudentData,
      student: {
        firstName: 'Alice',
        lastName: 'Smith',
        location: 'Austin, USA',
        teacher: 'Sarah Wilson',
        supportMember: 'Michael Chen',
        timezone: 'America/Chicago',
        joinedDate: '2026-03-15T00:00:00Z',
        educationProfile: { learningLevel: 'intermediate' },
      },
    });

    render(<StudentProfile />);

    expect(await screen.findByText('Sarah Wilson')).toBeInTheDocument();
    expect(screen.getByText('Michael Chen')).toBeInTheDocument();
    expect(screen.getByText('Austin, USA')).toBeInTheDocument();
    expect(screen.getByText('America/Chicago')).toBeInTheDocument();
    expect(screen.getByText('intermediate')).toBeInTheDocument();
    expect(screen.getByText('3/15/2026')).toBeInTheDocument();

    // None of the previously hardcoded/made-up literal values should ever appear.
    expect(screen.queryByText('Ms. Sarah Wilson')).not.toBeInTheDocument();
    expect(screen.queryByText('Dr. Michael Chen')).not.toBeInTheDocument();
    expect(screen.queryByText('San Francisco, CA')).not.toBeInTheDocument();
    expect(screen.queryByText('PST (UTC-8)')).not.toBeInTheDocument();
    expect(screen.queryByText('10th Grade')).not.toBeInTheDocument();
    expect(screen.queryByText('8/3/2024')).not.toBeInTheDocument();
  });

  it('shows "Not set" instead of made-up fallbacks when a student has no data for these fields', async () => {
    getEducatorStudentProgress.mockResolvedValue({
      ...baseStudentData,
      student: {
        firstName: 'Bob',
        lastName: 'Jones',
        location: null,
        teacher: null,
        supportMember: null,
        timezone: null,
        joinedDate: null,
        educationProfile: null,
      },
    });

    render(<StudentProfile />);

    await waitFor(() => expect(screen.getAllByText('Not set').length).toBeGreaterThan(0));
    // Teacher, Support Member, Location, Timezone, Grade Level, Joined - six fields total.
    expect(screen.getAllByText('Not set')).toHaveLength(6);
  });
});

describe('StudentProfile tabs', () => {
  const tabsStudentData = {
    student: {
      firstName: 'Alice',
      lastName: 'Smith',
      location: 'Austin, USA',
      educationProfile: {
        learningLevel: 'intermediate',
        strengths: ['Problem solving'],
        challengingAreas: ['Time management'],
      },
    },
    progress: {
      completed: [{ atomId: 'atom-1', name: 'Fractions', subject: 'Math', grade: 'A' }],
      inProgress: [
        {
          atomId: 'atom-2',
          name: 'Decimals',
          subject: 'Math',
          sourceTask: { lessonPlan: 'Number Sense' },
        },
      ],
      notStarted: [],
    },
    summary: { totalCompleted: 1, totalAtoms: 2 },
  };

  it('switches the active tab and content on click, and never shows Portfolio/Daily Log buttons', async () => {
    getEducatorStudentProgress.mockResolvedValue(tabsStudentData);

    render(<StudentProfile />);

    const progressTab = await screen.findByRole('tab', { name: 'Educational Progress' });
    const completedTab = screen.getByRole('tab', { name: 'Completed Lessons' });
    const tasksTab = screen.getByRole('tab', { name: 'Current Tasks' });
    const interestsTab = screen.getByRole('tab', { name: 'Student Interests' });

    // Default: Educational Progress is selected and its content is visible.
    expect(progressTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Educational Progress Overview')).toBeInTheDocument();
    expect(screen.queryByText('Fractions')).not.toBeInTheDocument();

    fireEvent.click(completedTab);
    expect(completedTab).toHaveAttribute('aria-selected', 'true');
    expect(progressTab).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByText('Fractions')).toBeInTheDocument();
    expect(screen.queryByText('Educational Progress Overview')).not.toBeInTheDocument();

    fireEvent.click(tasksTab);
    expect(tasksTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Decimals')).toBeInTheDocument();
    expect(screen.queryByText('Fractions')).not.toBeInTheDocument();

    fireEvent.click(interestsTab);
    expect(interestsTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Problem solving')).toBeInTheDocument();
    expect(screen.getByText('Time management')).toBeInTheDocument();

    // Neither button should exist anywhere on the page - not hidden by CSS, never rendered.
    expect(screen.queryByText('View Portfolio')).not.toBeInTheDocument();
    expect(screen.queryByText('View Daily Log Activity')).not.toBeInTheDocument();
  });

  it('shows empty states for Completed Lessons, Current Tasks and Student Interests when a student has none', async () => {
    getEducatorStudentProgress.mockResolvedValue({
      student: { firstName: 'Bob', lastName: 'Jones', educationProfile: null },
      progress: { completed: [], inProgress: [], notStarted: [] },
      summary: { totalCompleted: 0, totalAtoms: 0 },
    });

    render(<StudentProfile />);

    fireEvent.click(await screen.findByRole('tab', { name: 'Completed Lessons' }));
    expect(screen.getByText('No completed lessons yet')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Current Tasks' }));
    expect(screen.getByText('No tasks in progress')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('tab', { name: 'Student Interests' }));
    expect(screen.getByText('No interests recorded yet')).toBeInTheDocument();
  });
});
