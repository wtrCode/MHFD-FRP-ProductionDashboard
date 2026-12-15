export function formatScheduleDate(value) {
  if (value === null || value === undefined || value === "") return "Not scheduled";
  // The source uses September 9, 9999 as a placeholder rather than a real milestone.
  if (typeof value === "string" && /^9\/9\/9999$|^9999-09-09(?:$|T)/.test(value.trim())) return "TBD";
  let date;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    // Parse date-only values in local time to avoid shifting the displayed calendar day.
    const [year, month, day] = value.split("-").map(Number);
    date = new Date(year, month - 1, day);
  } else {
    date = value instanceof Date ? value : new Date(value);
  }
  if (!Number.isFinite(date.getTime())) return "Not scheduled";
  if (date.getFullYear() === 9999 && date.getMonth() === 8 && date.getDate() === 9) return "TBD";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

// Translate feature attributes into the display model used by the project panel.
export function projectModel(feature, layer, config, getStatusLabel = value => value) {
  const attrs = feature.attributes || {};
  const rawStatus = attrs[config.fields.status];
  const status = rawStatus ? getStatusLabel(rawStatus) : "No status";
  const id = attrs[layer.objectIdField];
  const details = (config.cardFields || []).map(({ field, label }) => ({
    label,
    value: attrs[field] === null || attrs[field] === undefined || attrs[field] === "" ? "Not provided" : String(attrs[field]),
  }));
  const schedule = (config.scheduleFields || []).map(({ field, label, nested }) => ({
    label,
    value: formatScheduleDate(attrs[field]),
    nested: nested === true,
  }));
  return {
    id: id ?? "Not available",
    name: attrs[config.fields.name] || "Unnamed project",
    status,
    details,
    schedule,
    summary: "Explore this project's information and schedule.",
  };
}
