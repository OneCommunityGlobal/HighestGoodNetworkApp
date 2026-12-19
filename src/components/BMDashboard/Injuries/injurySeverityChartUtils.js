export const DEPARTMENT_COLOR_MAP = {
  Welding: '#d62728',
  Electrical: '#ff7f0e',
  Plumbing: '#1f77b4',
  Carpentry: '#2ca02c',
};

export const SEVERITY_ORDER = ['Minor', 'Major', 'Critical'];

export const DEPARTMENT_ORDER = ['Welding', 'Electrical', 'Plumbing', 'Carpentry'];

const DEFAULT_BAR_COLOR = '#1f77b4';

// Records carry projectId (preferred) and projectName (fallback for older payloads).
export function recordMatchesProject(record, project) {
  if (record.projectId && project._id) {
    return String(record.projectId) === String(project._id);
  }
  return record.projectName === project.name;
}

export function getVisibleProjects(bmProjects = [], selProjects = [], rawData = []) {
  const base =
    selProjects.length > 0 ? bmProjects.filter(p => selProjects.includes(p._id)) : bmProjects;

  return base.filter(project => rawData.some(r => recordMatchesProject(r, project)));
}

export function getVisibleDepartments(rawData = []) {
  const departmentsWithData = new Set(rawData.map(r => r.department).filter(Boolean));

  return DEPARTMENT_ORDER.filter(dept => departmentsWithData.has(dept));
}

const byName = (a, b) =>
  String(a.name).localeCompare(String(b.name)) || String(a._id).localeCompare(String(b._id));

function sumInjuries(records) {
  return records.reduce((sum, r) => sum + (Number(r.totalInjuries) || 0), 0);
}

export function getSlotDataKey(slotIndex, department, multiDept) {
  return multiDept ? `slot${slotIndex}_${department}` : `slot${slotIndex}`;
}

/**
 * Builds one row per severity. Instead of one series per project (which makes Recharts reserve
 * space for every project in every severity, even when its count is 0), each row packs only the
 * projects with injuries in that severity into positional slots (slot0..slotN-1).
 * `row.__slotProjects[i]` records which project occupies slot i (null = empty slot).
 */
export function buildChartData(rawData = [], visibleProjects = [], visibleDepartments = []) {
  const multiDept = visibleDepartments.length > 1;
  const orderedProjects = [...visibleProjects].sort(byName);

  const severityGroups = SEVERITY_ORDER.map(severity => {
    const sevRecords = rawData.filter(
      r =>
        r.severity === severity &&
        (visibleDepartments.length === 0 || visibleDepartments.includes(r.department)),
    );

    const present = orderedProjects
      .map(project => {
        const records = sevRecords.filter(r => recordMatchesProject(r, project));
        return { project, records, total: sumInjuries(records) };
      })
      .filter(({ total }) => total > 0);

    return { severity, present };
  });

  const slotCount = Math.max(0, ...severityGroups.map(g => g.present.length));
  const dataKeys = [];
  for (let slot = 0; slot < slotCount; slot += 1) {
    if (multiDept) {
      visibleDepartments.forEach(dept => dataKeys.push(getSlotDataKey(slot, dept, true)));
    } else {
      dataKeys.push(getSlotDataKey(slot));
    }
  }

  const chartData = severityGroups.map(({ severity, present }) => {
    const row = { severity, __slotProjects: new Array(slotCount).fill(null) };
    dataKeys.forEach(key => {
      row[key] = 0;
    });

    // Center the packed bars in the category when it has fewer projects than the widest one.
    const leadingEmptySlots = Math.floor((slotCount - present.length) / 2);

    present.forEach(({ project, records, total }, i) => {
      const slot = leadingEmptySlots + i;
      row.__slotProjects[slot] = { id: project._id, name: project.name };

      if (multiDept) {
        visibleDepartments.forEach(dept => {
          row[getSlotDataKey(slot, dept, true)] = sumInjuries(
            records.filter(r => r.department === dept),
          );
        });
      } else {
        row[getSlotDataKey(slot)] = total;
      }
    });

    return row;
  });

  return { chartData, slotCount };
}

export function buildChartBars(slotCount, visibleDepartments = []) {
  const bars = [];

  if (visibleDepartments.length <= 1) {
    const department = visibleDepartments[0];
    for (let slot = 0; slot < slotCount; slot += 1) {
      const dataKey = getSlotDataKey(slot);
      bars.push({
        key: dataKey,
        dataKey,
        name: department || 'Injuries',
        fill: DEPARTMENT_COLOR_MAP[department] || DEFAULT_BAR_COLOR,
        slotIndex: slot,
        department,
      });
    }
    return bars;
  }

  // Department-major order keeps stack order (bottom-to-top) identical in every slot.
  visibleDepartments.forEach(dept => {
    for (let slot = 0; slot < slotCount; slot += 1) {
      const dataKey = getSlotDataKey(slot, dept, true);
      bars.push({
        key: dataKey,
        dataKey,
        name: dept,
        fill: DEPARTMENT_COLOR_MAP[dept],
        stackId: `slot${slot}`,
        slotIndex: slot,
        department: dept,
      });
    }
  });

  return bars;
}

/**
 * Groups Recharts tooltip payload entries by the project occupying each slot on the hovered row.
 * Project names come from row.__slotProjects, never from parsing dataKeys.
 */
export function buildTooltipGroups(payload = [], chartBars = []) {
  const barByDataKey = new Map(chartBars.map(bar => [bar.dataKey, bar]));
  const groups = new Map();

  payload.forEach(entry => {
    const value = Number(entry.value);
    if (!Number.isFinite(value) || value <= 0) return;

    const bar = barByDataKey.get(entry.dataKey);
    const project = bar && entry.payload?.__slotProjects?.[bar.slotIndex];
    if (!project) return;

    if (!groups.has(bar.slotIndex)) {
      groups.set(bar.slotIndex, {
        projectId: project.id,
        projectName: project.name,
        departments: [],
      });
    }

    groups.get(bar.slotIndex).departments.push({
      department: bar.department || 'Injuries',
      value: entry.value,
      color: entry.color || bar.fill,
    });
  });

  return [...groups.entries()].sort(([a], [b]) => a - b).map(([, group]) => group);
}

export function formatBarLabel(value) {
  return value > 0 ? value : '';
}
