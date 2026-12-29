const OBJECT_ID_REGEX = /^[a-f\d]{24}$/i;
const VILLAGE_SUFFIX = 'village';

export const normalizeVillageName = value => {
  const name = String(value || '').trim();
  let end = name.length;

  while (end > VILLAGE_SUFFIX.length) {
    const suffixStart = end - VILLAGE_SUFFIX.length;
    if (
      name[suffixStart - 1].trim() !== '' ||
      name.slice(suffixStart, end).toLowerCase() !== VILLAGE_SUFFIX
    ) {
      break;
    }

    end = suffixStart - 1;
    while (end > 0 && name[end - 1].trim() === '') {
      end -= 1;
    }
  }

  return name.slice(0, end).toLowerCase();
};

export const getVillageId = value => {
  const id = typeof value === 'string' ? value : value?._id;
  return typeof id === 'string' && OBJECT_ID_REGEX.test(id) ? id.toLowerCase() : null;
};

export const getVillageName = value => {
  if (typeof value === 'string') return getVillageId(value) ? '' : value;
  return typeof value?.name === 'string' ? value.name : '';
};

export const resolveVillage = (villages, selectedValue) => {
  if (!selectedValue) return null;
  const id = getVillageId(selectedValue);
  if (id) return villages.find(village => village.id === id) || null;

  const name = normalizeVillageName(selectedValue);
  const matches = villages.filter(village => normalizeVillageName(village.name) === name);
  return matches.length === 1 ? matches[0] : null;
};

export const buildApiFilters = (villageId, dateRange) => {
  const filters = {};
  if (villageId) filters.village = villageId;
  if (dateRange.startDate) filters.availableFrom = dateRange.startDate;
  if (dateRange.endDate) filters.availableTo = dateRange.endDate;
  return filters;
};

export const filterItemsByVillage = (items, selectedVillage) => {
  if (!selectedVillage) return items;
  const selectedName = normalizeVillageName(selectedVillage.name);
  return items.filter(item => {
    const id = getVillageId(item.village);
    if (id) return id === selectedVillage.id;
    return (
      Boolean(selectedName) && normalizeVillageName(getVillageName(item.village)) === selectedName
    );
  });
};
