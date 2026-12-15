// Build ArcGIS query expressions from validated field names and escaped string values.
export function sqlString(value) { return "'" + String(value).replaceAll("'", "''") + "'"; }
export function fieldName(value) {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) throw new Error("Use a simple field name, not a field alias: " + value);
  return value;
}
export function hostedFeatureLayerOptions(itemId) {
  if (typeof itemId !== "string" || !/^[0-9a-f]{32}$/i.test(itemId)) {
    throw new Error("Use the 32-character item ID of a hosted feature layer.");
  }
  return { portalItem: { id: itemId } };
}
export function statusMappings(field, statuses) {
  // A coded domain may store codes that differ from the labels shown in the UI.
  const codedValues = field?.domain?.codedValues;
  return statuses.map((label) => {
    const codedValue = codedValues?.find((item) => String(item.name) === label || String(item.code) === label);
    if (codedValues?.length && !codedValue) {
      throw new Error("Status \"" + label + "\" does not match a label or code in the coded-value domain for " + field.name + ".");
    }
    return { label: codedValue ? String(codedValue.name) : label, value: codedValue ? String(codedValue.code) : label };
  });
}
export function buildWhere(fields, filters, base = "1=1") {
  const name = fieldName(fields.name), status = fieldName(fields.status);
  const clauses = ["(" + (base || "1=1") + ")"]; // Keep the layer's original restriction.
  if (filters.status) clauses.push(status + " = " + sqlString(filters.status));
  // % and _ have SQL LIKE wildcard meaning. Apostrophes are escaped.
  if (filters.search.trim()) clauses.push("UPPER(" + name + ") LIKE " + sqlString("%" + filters.search.trim().toUpperCase() + "%"));
  return clauses.join(" AND ");
}
export function safeRead(storage, key) {
  // Saved preferences are optional and may be malformed or unavailable.
  try { const value = JSON.parse(storage.getItem(key)); return value && typeof value === "object" ? value : {}; }
  catch { return {}; }
}
export function validView(value) {
  return Array.isArray(value?.center) && value.center.length === 2 && value.center.every(Number.isFinite)
    && Math.abs(value.center[0]) <= 180 && Math.abs(value.center[1]) <= 90
    && Number.isFinite(value.zoom) && value.zoom >= 0 && value.zoom <= 24;
}
