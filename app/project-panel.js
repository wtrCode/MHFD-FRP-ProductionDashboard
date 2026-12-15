import { projectModel } from "./project-model.js?v=20261215-5";

// One reusable controller for map clicks, result clicks and search selection.
export function createProjectPanel({ getConfig, getLayer, getStatusLabel, onClose, onExpand }) {
  const $ = (id) => document.getElementById(id);
  let selected = null, expanded = false, returnFocus = null;
  const text = (id, value) => { $(id).textContent = String(value); };
  function showTab(name) {
    for (const tab of ["overview", "schedule"]) {
      $("tab-" + tab).setAttribute("aria-pressed", String(name === tab));
      $("pane-" + tab).hidden = name !== tab;
    }
  }
  function flip(open) {
    expanded = open;
    $("project-panel").classList.toggle("expanded", open);
    $("project-flipper").classList.toggle("flipped", open);
    // Keep the hidden card face out of keyboard navigation and the accessibility tree.
    $("project-front").inert = open; $("project-back").inert = !open;
    $("project-front").setAttribute("aria-hidden", String(open));
    $("project-back").setAttribute("aria-hidden", String(!open));
    onExpand(open);
    (open ? $("dashboard-name") : $("project-open")).focus({ preventScroll: true });
  }
  function close() {
    // Return keyboard focus to the map or result that opened the panel.
    selected = null; $("project-panel").hidden = true;
    onClose(); returnFocus?.focus?.({ preventScroll: true });
  }
  $("project-open").onclick = () => flip(true);
  $("project-back-button").onclick = () => flip(false);
  $("project-close").onclick = close;
  for (const tab of ["overview", "schedule"]) $("tab-" + tab).onclick = () => showTab(tab);
  $("project-panel").addEventListener("keydown", (event) => { if (event.key === "Escape") { event.preventDefault(); close(); } });
  return {
    close,
    get selected() { return selected; },
    get expanded() { return expanded; },
    show(feature, origin) {
      selected = feature; returnFocus = origin || document.activeElement;
      const model = projectModel(feature, getLayer(), getConfig(), getStatusLabel);
      for (const id of ["project-name", "dashboard-name"]) text(id, model.name);
      text("project-id", model.id); text("project-badge", model.status);
      text("project-summary", model.summary);
      // Rebuild with text nodes so source attributes are displayed, not interpreted as HTML.
      const details = $("detail-fields"); details.replaceChildren(); details.hidden = model.details.length === 0;
      for (const item of model.details) {
        const row = document.createElement("div"), label = document.createElement("dt"), value = document.createElement("dd");
        label.textContent = item.label; value.textContent = item.value; row.append(label, value); details.append(row);
      }
      const schedule = $("schedule-rows"); schedule.replaceChildren();
      for (const item of model.schedule) {
        const row = document.createElement("tr"), name = document.createElement("th"), date = document.createElement("td");
        row.classList.toggle("schedule-child", item.nested);
        name.scope = "row"; name.textContent = item.label; date.textContent = item.value; row.append(name, date); schedule.append(row);
      }
      showTab("overview"); $("project-panel").hidden = false; flip(false);
    },
  };
}
