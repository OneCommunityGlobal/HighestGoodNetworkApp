import { render, screen, within } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import httpService from '~/services/httpService';
import ProjectRiskProfileOverview from '../ProjectRiskProfileOverview';

vi.mock('~/services/httpService', () => ({ default: { get: vi.fn() } }));

const daysAgo = n => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
};

const renderWith = project => {
  httpService.get.mockResolvedValue({ data: [project] });
  render(
    <Provider store={configureMockStore([])({ theme: { darkMode: false } })}>
      <ProjectRiskProfileOverview />
    </Provider>,
  );
};

const findTrendRow = () => screen.findByRole('row', { name: /^Earthbag Village/ });

const baseProject = {
  projectName: 'Earthbag Village',
  predictedCostOverrun: 10,
  predictedTimeDelay: 20,
  totalOpenIssues: 3,
};

describe('ProjectRiskProfileOverview Issue count trend', () => {
  it('shows the real issue change from the per-day counts', async () => {
    renderWith({
      ...baseProject,
      dailyIssueCounts: [
        { date: daysAgo(10), issues: 1 },
        { date: daysAgo(2), issues: 2 },
      ],
    });

    const cells = within(await findTrendRow()).getAllByRole('cell');
    expect(cells[3]).toHaveTextContent('↑');
    expect(cells[3]).toHaveTextContent('3');
    expect(cells[4]).toHaveTextContent('Issues: ↑');
  });

  it('stays flat when the API sends no per-day counts', async () => {
    renderWith(baseProject);

    const cells = within(await findTrendRow()).getAllByRole('cell');
    expect(cells[3]).toHaveTextContent('→');
    expect(cells[3]).toHaveTextContent('0');
  });
});
