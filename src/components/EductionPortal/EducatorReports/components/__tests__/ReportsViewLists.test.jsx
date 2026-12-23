import { render, screen, fireEvent } from '@testing-library/react';
import * as reactRedux from 'react-redux';
import ReportsView from '../../ReportsView';
import { getStudents } from '../../../../../services/studentGroupsService';
import { getReportClasses } from '../../../../../services/educatorReportsService';

vi.mock('../../../../../services/studentGroupsService', () => ({ getStudents: vi.fn() }));
vi.mock('../../../../../services/educatorReportsService', () => ({ getReportClasses: vi.fn() }));
vi.mock('../../ReportChart', () => ({ default: () => <div data-testid="chart" /> }));
vi.mock('../IndividualReportView/IndividualReportView', () => ({ default: () => <div /> }));
vi.mock('../ClassPerformanceView/ClassPerformanceView', () => ({ default: () => <div /> }));

describe('ReportsView dropdown lists', () => {
  beforeEach(() => {
    vi.spyOn(reactRedux, 'useSelector').mockReturnValue(false);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('still lists students when the class list fails', async () => {
    getStudents.mockResolvedValue([{ id: 's1', displayName: 'John Doe' }]);
    getReportClasses.mockRejectedValue(new Error('404'));
    render(<ReportsView />);
    fireEvent.click(screen.getByText('Individual Student Report'));
    expect(await screen.findByRole('option', { name: 'John Doe' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Class Performance'));
    expect(await screen.findByText('Unable to load classes.')).toBeInTheDocument();
  });

  it('still lists classes when the student list fails', async () => {
    getStudents.mockRejectedValue(new Error('500'));
    getReportClasses.mockResolvedValue([{ id: 'c1', name: 'Class A' }]);
    render(<ReportsView />);
    fireEvent.click(screen.getByText('Class Performance'));
    expect(await screen.findByRole('option', { name: 'Class A' })).toBeInTheDocument();
    fireEvent.click(screen.getByText('Individual Student Report'));
    expect(await screen.findByText('Unable to load students.')).toBeInTheDocument();
  });
});
