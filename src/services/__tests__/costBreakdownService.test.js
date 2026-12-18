import costBreakdownService from '~/services/costBreakdownService';
import httpService from '~/services/httpService';
import { ApiEndpoint } from '~/utils/URL';

vi.mock('~/services/httpService', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

const apiUri = `${ApiEndpoint}/`;
const projectUrl = `${apiUri}/project/project-1/cost-breakdown`;

describe('costBreakdownService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('gets a project cost breakdown without optional date parameters', () => {
    costBreakdownService.getCostBreakdown('project-1');

    expect(httpService.get).toHaveBeenCalledWith(projectUrl);
  });

  it('includes only the provided date in the query string', () => {
    costBreakdownService.getCostBreakdown('project-1', '2024-01-01');

    expect(httpService.get).toHaveBeenCalledWith(`${projectUrl}?fromDate=2024-01-01`);
  });

  it('includes both dates in the query string', () => {
    costBreakdownService.getCostBreakdown('project-1', '2024-01-01', '2024-01-31');

    expect(httpService.get).toHaveBeenCalledWith(
      `${projectUrl}?fromDate=2024-01-01&toDate=2024-01-31`,
    );
  });

  it('creates a project cost breakdown with its project ID and costs', () => {
    const costs = [{ type: 'plumbing', amount: 125 }];

    costBreakdownService.createCostBreakdown('project-1', costs);

    expect(httpService.post).toHaveBeenCalledWith(`${apiUri}/project/cost-breakdown`, {
      projectId: 'project-1',
      costs,
    });
  });

  it('adds a cost entry to a project', () => {
    const entry = { type: 'electrical', amount: 250 };

    costBreakdownService.addCostEntry('project-1', entry);

    expect(httpService.post).toHaveBeenCalledWith(`${projectUrl}/entry`, entry);
  });

  it('updates a cost entry', () => {
    const entry = { amount: 375 };

    costBreakdownService.updateCostEntry('project-1', 'cost-1', entry);

    expect(httpService.put).toHaveBeenCalledWith(`${projectUrl}/entry/cost-1`, entry);
  });

  it('gets all cost breakdowns', () => {
    costBreakdownService.getAllCostBreakdowns();

    expect(httpService.get).toHaveBeenCalledWith(`${apiUri}/cost-breakdowns`);
  });

  it('deletes a project cost breakdown', () => {
    costBreakdownService.deleteCostBreakdown('project-1');

    expect(httpService.delete).toHaveBeenCalledWith(projectUrl);
  });
});
