import {
  buildChartBars,
  buildChartData,
  buildTooltipGroups,
  formatBarLabel,
  getVisibleDepartments,
  getVisibleProjects,
} from '../injurySeverityChartUtils';

const projects = [
  { _id: 'p1', name: 'Alpha Build' },
  { _id: 'p2', name: 'Residential Test - Project' },
  { _id: 'p3', name: 'Zeta Tower' },
  { _id: 'p4', name: 'No Injuries Site' },
];

const rec = (projectId, projectName, severity, department, totalInjuries) => ({
  projectId,
  projectName,
  severity,
  department,
  totalInjuries,
});

// Ticket scenario: Residential Test only has one Minor/Electrical record.
const ticketData = [
  rec('p1', 'Alpha Build', 'Minor', 'Plumbing', 3),
  rec('p1', 'Alpha Build', 'Major', 'Welding', 2),
  rec('p1', 'Alpha Build', 'Critical', 'Carpentry', 1),
  rec('p2', 'Residential Test - Project', 'Minor', 'Electrical', 1),
  rec('p3', 'Zeta Tower', 'Minor', 'Carpentry', 4),
  rec('p3', 'Zeta Tower', 'Major', 'Electrical', 5),
  rec('p3', 'Zeta Tower', 'Critical', 'Plumbing', 2),
];

const slotNames = row => row.__slotProjects.map(p => (p ? p.name : null));

// Present slots must be contiguous: no empty slot between two occupied ones.
const hasInternalGap = row => {
  const occupied = row.__slotProjects.map((p, i) => (p ? i : -1)).filter(i => i >= 0);
  return occupied.some((slot, i) => i > 0 && slot !== occupied[i - 1] + 1);
};

const tooltipEntry = (row, bar) => ({
  dataKey: bar.dataKey,
  value: row[bar.dataKey],
  color: bar.fill,
  payload: row,
});

describe('getVisibleProjects', () => {
  it('drops projects without any records and matches by projectId', () => {
    const renamed = [{ _id: 'p2', name: 'Residential Test (renamed)' }, ...projects.slice(2)];
    const visible = getVisibleProjects(renamed, [], ticketData);
    expect(visible.map(p => p._id)).toEqual(['p2', 'p3']);
  });

  it('falls back to matching by name when records have no projectId', () => {
    const data = [
      { projectName: 'Zeta Tower', severity: 'Minor', department: 'Welding', totalInjuries: 1 },
    ];
    expect(getVisibleProjects(projects, [], data).map(p => p._id)).toEqual(['p3']);
  });

  it('respects the project dropdown selection', () => {
    expect(getVisibleProjects(projects, ['p3'], ticketData).map(p => p._id)).toEqual(['p3']);
  });
});

describe('buildChartData (multi-department, default view)', () => {
  const visibleProjects = getVisibleProjects(projects, [], ticketData);
  const visibleDepartments = getVisibleDepartments(ticketData);
  const { chartData, slotCount } = buildChartData(ticketData, visibleProjects, visibleDepartments);
  const [minor, major, critical] = chartData;

  it('uses as many slots as the busiest severity, not the total project count', () => {
    expect(visibleDepartments).toEqual(['Welding', 'Electrical', 'Plumbing', 'Carpentry']);
    expect(slotCount).toBe(3);
  });

  it('packs only projects with injuries in each severity, with no gaps between them', () => {
    expect(slotNames(minor)).toEqual(['Alpha Build', 'Residential Test - Project', 'Zeta Tower']);
    expect(slotNames(major)).toEqual(['Alpha Build', 'Zeta Tower', null]);
    expect(slotNames(critical)).toEqual(['Alpha Build', 'Zeta Tower', null]);
    chartData.forEach(row => expect(hasInternalGap(row)).toBe(false));
    chartData.forEach(row => expect(slotNames(row)).not.toContain('No Injuries Site'));
  });

  it('stores per-department counts under slot keys', () => {
    expect(minor.slot1_Electrical).toBe(1);
    expect(minor.slot1_Plumbing).toBe(0);
    expect(major.slot1_Electrical).toBe(5);
    expect(major.slot2_Electrical).toBe(0);
  });

  it('builds one stack per slot with department segments', () => {
    const bars = buildChartBars(slotCount, visibleDepartments);
    expect(bars).toHaveLength(12);
    expect(new Set(bars.map(b => b.stackId))).toEqual(new Set(['slot0', 'slot1', 'slot2']));
    expect(bars.find(b => b.dataKey === 'slot1_Electrical')).toMatchObject({
      fill: '#ff7f0e',
      department: 'Electrical',
      slotIndex: 1,
    });
  });

  it('tooltip shows the project actually occupying each slot', () => {
    const bars = buildChartBars(slotCount, visibleDepartments);
    const groups = buildTooltipGroups(
      bars.map(b => tooltipEntry(major, b)),
      bars,
    );
    expect(groups).toEqual([
      {
        projectId: 'p1',
        projectName: 'Alpha Build',
        departments: [{ department: 'Welding', value: 2, color: '#d62728' }],
      },
      {
        projectId: 'p3',
        projectName: 'Zeta Tower',
        departments: [{ department: 'Electrical', value: 5, color: '#ff7f0e' }],
      },
    ]);
  });

  it('centers packed bars when a severity is short by two or more projects', () => {
    const data = [
      rec('p1', 'Alpha Build', 'Minor', 'Welding', 1),
      rec('p2', 'Residential Test - Project', 'Minor', 'Welding', 1),
      rec('p3', 'Zeta Tower', 'Minor', 'Welding', 1),
      rec('p3', 'Zeta Tower', 'Major', 'Plumbing', 1),
    ];
    const vp = getVisibleProjects(projects, [], data);
    const { chartData: rows } = buildChartData(data, vp, getVisibleDepartments(data));
    expect(slotNames(rows[1])).toEqual([null, 'Zeta Tower', null]);
    expect(slotNames(rows[2])).toEqual([null, null, null]);
  });
});

describe('buildChartData (single department)', () => {
  const data = [
    rec('p1', 'Alpha Build', 'Minor', 'Electrical', 2),
    rec('p2', 'Residential Test - Project', 'Minor', 'Electrical', 1),
    rec('p3', 'Zeta Tower', 'Major', 'Electrical', 4),
  ];
  const visibleProjects = getVisibleProjects(projects, [], data);
  const visibleDepartments = getVisibleDepartments(data);
  const { chartData, slotCount } = buildChartData(data, visibleProjects, visibleDepartments);
  const bars = buildChartBars(slotCount, visibleDepartments);

  it('packs projects into plain slot keys', () => {
    expect(slotCount).toBe(2);
    expect(chartData[0]).toMatchObject({ slot0: 2, slot1: 1 });
    expect(slotNames(chartData[1])).toEqual(['Zeta Tower', null]);
    expect(chartData[1].slot0).toBe(4);
    expect(slotNames(chartData[2])).toEqual([null, null]);
  });

  it('uses unstacked bars coloured by the department', () => {
    expect(bars.map(b => b.dataKey)).toEqual(['slot0', 'slot1']);
    bars.forEach(b => {
      expect(b.stackId).toBeUndefined();
      expect(b.fill).toBe('#ff7f0e');
    });
  });

  it('tooltip names the project and department', () => {
    const groups = buildTooltipGroups(
      bars.map(b => tooltipEntry(chartData[1], b)),
      bars,
    );
    expect(groups).toEqual([
      {
        projectId: 'p3',
        projectName: 'Zeta Tower',
        departments: [{ department: 'Electrical', value: 4, color: '#ff7f0e' }],
      },
    ]);
  });
});

describe('project names with special characters', () => {
  const odd = [
    { _id: 'a', name: 'St. Mary_Phase.2' },
    { _id: 'b', name: 'North_Wing' },
  ];
  const data = [
    rec('a', 'St. Mary_Phase.2', 'Critical', 'Welding', 2),
    rec('a', 'St. Mary_Phase.2', 'Critical', 'Plumbing', 1),
    rec('b', 'North_Wing', 'Critical', 'Plumbing', 3),
  ];
  const visibleDepartments = getVisibleDepartments(data);
  const { chartData, slotCount } = buildChartData(data, odd, visibleDepartments);
  const bars = buildChartBars(slotCount, visibleDepartments);
  const critical = chartData[2];

  it('never uses project names in data keys', () => {
    bars.forEach(b => expect(b.dataKey).toMatch(/^slot\d+(_[A-Za-z]+)?$/));
    expect(critical.slot1_Welding).toBe(2);
  });

  it('tooltip keeps the full project name', () => {
    const groups = buildTooltipGroups(
      bars.map(b => tooltipEntry(critical, b)),
      bars,
    );
    expect(groups.map(g => g.projectName)).toEqual(['North_Wing', 'St. Mary_Phase.2']);
    expect(groups[1].departments).toEqual([
      { department: 'Welding', value: 2, color: '#d62728' },
      { department: 'Plumbing', value: 1, color: '#1f77b4' },
    ]);
  });
});

describe('formatBarLabel', () => {
  it('hides zero and empty values', () => {
    expect(formatBarLabel(0)).toBe('');
    expect(formatBarLabel(undefined)).toBe('');
    expect(formatBarLabel(3)).toBe(3);
  });
});
