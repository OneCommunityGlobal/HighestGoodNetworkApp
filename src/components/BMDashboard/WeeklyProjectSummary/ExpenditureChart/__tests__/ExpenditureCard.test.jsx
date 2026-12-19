import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import ExpenditureCard from '../ExpenditureCard';

vi.mock('axios');

const mockState = { bmProjects: [] };

vi.mock('react-redux', () => ({
  useSelector: selector => selector(mockState),
}));

vi.mock('../ExpenditureChart', () => ({
  default: ({ projectId }) => <div data-testid="chart">{projectId}</div>,
}));

const BUILDING_1 = '507f1f77bcf86cd799439011';
const BUILDING_2 = '507f1f77bcf86cd799439012';

const optionLabels = () =>
  [...screen.getByLabelText('Project').options].map(option => option.textContent);

describe('ExpenditureCard project dropdown', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    axios.get.mockResolvedValue({ data: [BUILDING_1, BUILDING_2] });
  });

  it('shows the real project names', async () => {
    mockState.bmProjects = [
      { _id: BUILDING_2, name: 'Building 2' },
      { _id: BUILDING_1, name: 'Building 1' },
    ];

    render(<ExpenditureCard mode="stacked" pieType="actual" />);

    expect(await screen.findByTestId('chart')).toHaveTextContent(BUILDING_1);
    expect(optionLabels()).toEqual(['Building 1', 'Building 2']);
  });

  it('falls back to lettered labels until project names are loaded', async () => {
    mockState.bmProjects = [];

    render(<ExpenditureCard mode="comparison" />);

    await screen.findByTestId('chart');
    expect(optionLabels()).toEqual(['Project A', 'Project B']);
  });
});
