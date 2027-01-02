/** True when a row has any validation message. */
export const hasValidationError = validation =>
  Boolean(
    validation &&
      (validation.quantityUsed || validation.quantityWasted || validation.quantityTogether),
  );

/**
 * Removes entries typed against stock that has since changed (for example, a purchase was
 * approved in another tab) and returns their material names, so nothing is checked or saved
 * against the old stock. Entries whose stock is unchanged are kept.
 */
export function dropStaleEntries(materials, updatedRecords, validations) {
  const stockById = new Map(materials.map(m => [m._id, m.stockAvailable]));
  const staleNames = [];
  Object.keys(updatedRecords).forEach(id => {
    const record = updatedRecords[id];
    const current = stockById.get(id);
    if (current === undefined || current === record?.material?.stockAvailable) return;
    staleNames.push(record?.material?.itemType?.name || 'a material');
    delete updatedRecords[id];
    delete validations[id];
  });
  return staleNames;
}

/** Clears all entered values (e.g. after they were submitted successfully). */
export function clearEntries(updatedRecords, validations) {
  Object.keys(updatedRecords).forEach(id => delete updatedRecords[id]);
  Object.keys(validations).forEach(id => delete validations[id]);
}
