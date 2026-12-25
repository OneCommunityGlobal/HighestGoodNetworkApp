import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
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
