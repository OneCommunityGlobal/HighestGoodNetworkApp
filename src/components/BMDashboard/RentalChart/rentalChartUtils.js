// Both rental charts open on the current calendar year so new data shows without changing dates
export const getCurrentYearRange = (today = new Date()) => {
  const year = today.getFullYear();
  return {
    startDate: new Date(year, 0, 1),
    endDate: new Date(year, 11, 31),
  };
};

// Some tools are saved as "Project 1 - Tool 2". The bar color already shows the project,
// so drop that prefix to keep every tool in the "Tool 2" style.
export const stripProjectPrefix = (toolName, projectName) => {
  if (!toolName || !projectName) return toolName || '';
  const prefix = `${projectName} - `;
  if (!toolName.toLowerCase().startsWith(prefix.toLowerCase())) return toolName;
  return toolName.slice(prefix.length).trim() || toolName;
};

const KIND_LABELS = { tool: 'Tool', equipment: 'Equipment' };

const formatUtcDate = value => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}/${date.getUTCFullYear()}`;
};

// Dropdown options for the project's rented tools/equipment ({ id, name, kind, rentedOnDate }).
// Each rental record is its own option; records sharing a name get their rented-on date added.
export const buildRentalItemOptions = (items = []) => {
  const list = Array.isArray(items) ? items.filter(item => item && item.id) : [];
  const baseLabel = item => {
    const kind = KIND_LABELS[item.kind];
    return kind ? `${item.name} (${kind})` : item.name;
  };
  const labelCounts = list.reduce((counts, item) => {
    const label = baseLabel(item);
    counts.set(label, (counts.get(label) || 0) + 1);
    return counts;
  }, new Map());

  return list.map(item => {
    const label = baseLabel(item);
    const rentedOn = item.rentedOnDate ? formatUtcDate(item.rentedOnDate) : '';
    return {
      value: String(item.id),
      label: labelCounts.get(label) > 1 && rentedOn ? `${label}, rented ${rentedOn}` : label,
    };
  });
};
