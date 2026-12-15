import { createProjectPanel } from "./project-panel.js?v=20261215-5";
import { config } from "./config.js?v=20261215-5";
import { buildWhere, fieldName, hostedFeatureLayerOptions, statusMappings, sqlString, safeRead, validView } from "./query.js?v=20261215";
import { overlayOptions, loadOverlays } from "./overlays.js?v=20261215-2";
import { showWelcome } from "./welcome.js?v=20261215-2";

// The two views share a map and layer; revision counters discard stale asynchronous results.
const $ = (id) => document.getElementById(id);
let layer, view, baseWhere = "1=1", cardOutFields = [], ready = false, revision = 0, refreshTimer;
const statusValueByLabel = new Map(), statusLabelByValue = new Map();
let activeConfig = config;
let mapView, sceneView, layerView, sceneLayerView, highlight, mapModel, is3D = false, selectionRevision = 0, latestFeatures = [];
let watchStationary;
let basemaps, basemapRevision = 0;
let basemapChoice = "topographic";
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const panel = createProjectPanel({ getConfig: () => activeConfig, getLayer: () => layer, getStatusLabel: value => statusLabelByValue.get(String(value)) || value, onClose: () => { selectionRevision++; highlight?.remove(); highlight = null; if (view) view.padding = { right: 0 }; }, onExpand: expanded => { if (view) view.padding = { right: matchMedia("(min-width: 851px)").matches ? (expanded ? 465 : 350) : 0 }; } });
$("toggle-3d").onclick = () => switchView().catch(fail);
$("search").addEventListener("keydown", async (event) => { if (event.key === "Enter") { event.preventDefault(); await refresh(); if (latestFeatures.length === 1) selectProject(latestFeatures[0], $("search")).catch(fail); else message("Choose a project from the search results."); } });
const filters = { search: "", status: "", extentOnly: false };
let saved = {};
try { saved = safeRead(localStorage, config.storageKey); } catch { /* Private browser policy may block storage entirely. */ }
basemapChoice = ["topographic", "aerial"].includes(saved.basemap) ? saved.basemap : "topographic";
const basemapControls = [$("basemap-select"), $("scene-basemap-select")];
for (const control of basemapControls) {
  control.value = basemapChoice;
  control.onchange = () => changeBasemap(control.value).catch(fail);
}
async function changeBasemap(choice) {
  if (!ready) return;
  if (!basemaps[choice]) throw new Error("Choose Topographic or Aerial as the basemap.");
  const ticket = ++basemapRevision; // Only the most recent load may update the controls.
  for (const control of basemapControls) control.disabled = true;
  try {
    await basemaps[choice].load();
    if (ticket !== basemapRevision) return;
    mapModel.basemap = basemaps[choice];
    basemapChoice = choice;
    for (const control of basemapControls) control.value = choice;
  } catch (error) {
    if (ticket !== basemapRevision) return;
    for (const control of basemapControls) control.value = basemapChoice;
    throw new Error("The selected basemap could not load. The previous basemap is still available. " + error.message, { cause: error });
  } finally { if (ticket === basemapRevision) for (const control of basemapControls) control.disabled = false; }
}
function message(text, error = false) { $("status").textContent = text; $("status").dataset.error = String(error); }
function fail(error) { console.error(error); message(error.message || "Unable to load. Check your connection and access to the configured ArcGIS services.", true); $("retry").hidden = false; }
function overlayWarning(error) {
  console.error(error);
  const warning = document.createElement("p");
  warning.textContent = error.message + " Reload the page to retry.";
  $("overlay-warnings").append(warning); $("overlay-warnings").hidden = false;
}
$("mode").textContent = "ARCGIS ONLINE • HOSTED DATA";
$("source").textContent = "Basin data from the configured ArcGIS Online hosted feature layer.";
// Coalesce rapid filter and map-extent changes into one query.
function schedule() { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => refresh().catch(fail), 350); }
$("retry").onclick = () => location.reload();
const welcomeClosed = showWelcome({
  dialog: $("welcome-dialog"),
  continueButton: $("welcome-continue"),
  dismissButton: $("welcome-dismiss"),
  errorMessage: $("welcome-error"),
  storageKey: config.storageKey,
  getStorage: () => localStorage,
});
for (const value of config.statuses) { const option = document.createElement("option"); option.value = value; option.textContent = value; $("status-filter").append(option); }
filters.search = typeof saved.search === "string" ? saved.search.slice(0, 100) : "";
filters.status = config.statuses.includes(saved.status) ? saved.status : "";
filters.extentOnly = saved.extentOnly === true;
$("search").value = filters.search; $("status-filter").value = filters.status; $("extent-only").checked = filters.extentOnly;
$("search").oninput = (event) => { filters.search = event.target.value; schedule(); };
$("status-filter").onchange = (event) => { filters.status = event.target.value; schedule(); };
$("extent-only").onchange = (event) => { filters.extentOnly = event.target.checked; schedule(); };
$("refresh").onclick = () => { if (layer) layer.refresh(); schedule(); };
$("save").onclick = () => {
  if (!ready) return message("Wait for the map to finish loading.");
  const center = view.center;
  try { localStorage.setItem(config.storageKey, JSON.stringify({ ...filters, basemap: basemapChoice, center: [center.longitude, center.latitude], zoom: view.zoom })); message("Your filters and map view are saved in this browser."); }
  catch { message("This browser does not allow saving preferences.", true); }
};
$("reset").onclick = () => {
  panel.close();
  filters.search = ""; filters.status = ""; filters.extentOnly = false;
  $("search").value = ""; $("status-filter").value = ""; $("extent-only").checked = false;
  try { localStorage.removeItem(config.storageKey); } catch { /* Storage is optional. */ }
  if (ready) {
    view.goTo(config.home, { animate: false }).catch(fail);
    changeBasemap("topographic").catch(fail);
  }
  schedule();
};
// A modal welcome dialog would otherwise block the ArcGIS sign-in prompt.
await welcomeClosed;
const watchdog = setTimeout(() => { if (!ready) message("Still loading. Verify access to js.arcgis.com and your GIS services; use Retry if loading has stopped.", true); $("retry").hidden = ready; }, 25000);
try { await boot(); } catch (error) { fail(error); }

async function boot() {
  const overlays = overlayOptions(config.overlayLayers);
  await customElements.whenDefined("arcgis-map");
  const [esriConfig, FeatureLayer, Map, TileLayer, reactiveUtils, Basemap, OAuthInfo, identityManager] = await $arcgis.import([
    "@arcgis/core/config.js", "@arcgis/core/layers/FeatureLayer.js", "@arcgis/core/Map.js",
    "@arcgis/core/layers/TileLayer.js", "@arcgis/core/core/reactiveUtils.js", "@arcgis/core/Basemap.js",
    "@arcgis/core/identity/OAuthInfo.js", "@arcgis/core/identity/IdentityManager.js"
  ]);
  esriConfig.portalUrl = config.portalUrl;
  // Register before requesting secured layers; the callback returns the popup response to this page.
  if (config.oauthClientId) {
    identityManager.registerOAuthInfos([new OAuthInfo({
      appId: config.oauthClientId,
      portalUrl: config.portalUrl,
      popup: true,
      popupCallbackUrl: new URL("./oauth-callback.html", import.meta.url).href,
      flowType: "authorization-code"
    })]);
  }
  basemaps = {
    topographic: new Basemap({ title: "Topographic", baseLayers: [new TileLayer({ url: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer" })] }),
    aerial: new Basemap({ title: "Aerial", baseLayers: [new TileLayer({ url: "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer" })] }),
  };
  const mapElement = $("map");
  try { layer = new FeatureLayer(hostedFeatureLayerOptions(config.hostedFeatureLayerItemId)); }
  catch (error) {
    throw new Error("Replace hostedFeatureLayerItemId in app/config.js with the 32-character item ID of your hosted feature layer. " + error.message);
  }
  await layer.load();
  // Preserve any publisher-defined filter when applying dashboard filters.
  baseWhere = layer.definitionExpression || "1=1";
  mapElement.map = new Map({ basemap: basemaps.topographic, layers: [layer] });
  mapElement.center = config.home.center; mapElement.zoom = config.home.zoom;
  if (overlays.length) mapElement.map.layers.addMany(await loadOverlays(overlays, FeatureLayer, overlayWarning), 0);
  if (!Array.isArray(config.cardFields) || !Array.isArray(config.scheduleFields)) throw new Error("config.cardFields and config.scheduleFields must be arrays of { field, label } entries.");
  const activeFields = config.fields;
  for (const name of Object.values(activeFields)) {
    fieldName(name);
    if (!layer.fields.some((field) => field.name === name && field.type === "string")) throw new Error("Expected a string field named " + name + ". Update config.fields or adapt the queries for coded domains.");
  }
  const statusField = layer.fields.find((field) => field.name === activeFields.status);
  // Display domain labels while querying the stored status codes.
  for (const { label, value } of statusMappings(statusField, config.statuses)) {
    statusValueByLabel.set(label, value); statusLabelByValue.set(value, label);
  }
  const availableFields = new Set(layer.fields.map((field) => field.name));
  const metadataFields = [...config.cardFields, ...config.scheduleFields].map((item) => {
    if (!item || typeof item.field !== "string" || typeof item.label !== "string" || !item.label.trim()) {
      throw new Error("Each configured card field needs a field name and a non-empty label.");
    }
    const name = fieldName(item.field);
    if (!availableFields.has(name)) throw new Error("Configured card field not found in the hosted layer: " + name);
    return name;
  });
  activeConfig = config;
  // Request the same configured attributes for list and map selections.
  cardOutFields = [...new Set([layer.objectIdField, activeFields.name, activeFields.status, ...metadataFields.filter((name) => availableFields.has(name))])];
  if (!Number.isInteger(config.listLimit) || config.listLimit < 1 || config.listLimit > 100) throw new Error("listLimit must be from 1 to 100.");
  await mapElement.viewOnReady(); view = mapElement.view; mapView = view; mapModel = mapElement.map;
  mapView.popupEnabled = false; // Selection uses our card, rather than the default popup.
  bindMapSelection(mapView);
  layerView = await mapView.whenLayerView(layer);
  watchStationary = target => reactiveUtils.watch(() => target.stationary, stationary => { if (target === view && stationary && filters.extentOnly) schedule(); });
  watchStationary(mapView);
  $("toggle-3d").disabled = false;
  if (validView(saved)) await view.goTo({ center: saved.center, zoom: saved.zoom }, { animate: false });
  ready = true; clearTimeout(watchdog); $("retry").hidden = true;
  const initialBasemap = basemapChoice;
  basemapChoice = "topographic";
  for (const control of basemapControls) control.value = basemapChoice;
  if (initialBasemap !== basemapChoice) await changeBasemap(initialBasemap);
  else for (const control of basemapControls) control.disabled = false;
  await refresh();
}

async function refresh() {
  if (!ready) return;
  const ticket = ++revision;
  const where = buildWhere(activeConfig.fields, { ...filters, status: filters.status ? statusValueByLabel.get(filters.status) : "" }, baseWhere);
  layer.definitionExpression = where;
  message("Updating project counts…"); $("refresh").disabled = true;
  const makeQuery = () => { const query = layer.createQuery(); query.where = where; if (filters.extentOnly) { query.geometry = view.extent.clone(); query.spatialRelationship = "intersects"; } return query; };
  try {
    // Counts cover all matches; only the lowest object IDs are fetched for the capped list.
    const [total, ids, active, counts] = await Promise.all([
      layer.queryFeatureCount(makeQuery()), layer.queryObjectIds(makeQuery()),
      (() => { const query = makeQuery(); query.where = where + " AND " + activeConfig.fields.status + " = " + sqlString(statusValueByLabel.get(config.activeStatus)); return layer.queryFeatureCount(query); })(),
      Promise.all(config.statuses.map((label) => { const query = makeQuery(); query.where = where + " AND " + activeConfig.fields.status + " = " + sqlString(statusValueByLabel.get(label)); return layer.queryFeatureCount(query); }))
    ]);
    const selectedIds = (ids || []).sort((a,b) => a-b).slice(0, config.listLimit);
    let features = [];
    if (selectedIds.length) { const query = makeQuery(); query.objectIds = selectedIds; query.outFields = cardOutFields; query.returnGeometry = true; const result = await layer.queryFeatures(query); features = result.features; }
    if (ticket !== revision) return; // A newer refresh superseded these results.
    latestFeatures = features;
    $("total").textContent = total.toLocaleString(); $("active").textContent = active.toLocaleString();
    $("chart").replaceChildren();
    const accounted = counts.reduce((sum, n) => sum + n, 0);
    const categories = [...config.statuses.map((name, i) => [name, counts[i]]), ...(total > accounted ? [["Other / no status", total - accounted]] : [])];
    for (const [name, count] of categories) {
      const label = document.createElement("div"); label.className = "bar-label";
      const text = document.createElement("span"); text.textContent = name;
      const number = document.createElement("span"); number.textContent = count.toLocaleString(); label.append(text, number);
      const track = document.createElement("div"); track.className = "bar-track"; track.setAttribute("aria-hidden", "true");
      const fill = document.createElement("div"); fill.className = "bar-fill"; fill.style.width = (total ? count / total * 100 : 0) + "%"; track.append(fill);
      $("chart").append(label, track);
    }
    $("results").replaceChildren();
    features.sort((a,b) => a.attributes[layer.objectIdField]-b.attributes[layer.objectIdField]);
    for (const feature of features) {
      const li = document.createElement("li"), button = document.createElement("button"), name = document.createElement("strong"), status = document.createElement("small");
      name.textContent = feature.attributes[activeConfig.fields.name] || "Unnamed project"; status.textContent = statusLabelByValue.get(String(feature.attributes[activeConfig.fields.status])) || feature.attributes[activeConfig.fields.status] || "No status";
      button.append(name, status); button.onclick = () => selectProject(feature, button).catch(fail); li.append(button); $("results").append(li);
    }
    $("list-note").textContent = total ? "" : "No projects match. Clear filters or move the map.";
    $("list-note").hidden = total > 0;
    message("Updated " + new Date().toLocaleTimeString() + (filters.extentOnly ? " • Counts limited to map extent." : "")); $("retry").hidden = true;
  } catch(error) { if (ticket === revision) { $("total").textContent = "—"; $("active").textContent = "—"; $("chart").replaceChildren(); $("results").replaceChildren(); latestFeatures = []; $("list-note").textContent = "Query failed. Previous results were cleared."; $("list-note").hidden = false; fail(error); } }
  finally { if (ticket === revision) $("refresh").disabled = false; }
}


// All selection entry points use this function: map click, list click, or Enter.
async function selectProject(feature, origin) {
  if (!ready) return;
  const ticket = ++selectionRevision; // Ignore interrupted navigation from an older selection.
  highlight?.remove(); highlight = null;
  panel.show(feature, origin);
  const targetLayerView = is3D ? sceneLayerView : layerView;
  if (targetLayerView) highlight = targetLayerView.highlight(feature.attributes[layer.objectIdField]);
  try { await locateProject(feature); }
  catch (error) { if (ticket === selectionRevision && error.name !== "AbortError") throw error; }
}
async function locateProject(feature) {
  const options = { animate: !reduceMotion(), duration: 850 };
  if (is3D) await view.goTo({ target: feature.geometry, scale: 45000, tilt: 60 }, options);
  else if (feature.geometry.type === "point") await view.goTo({ target: feature.geometry, zoom: 12 }, options);
  else await view.goTo(feature.geometry, options);
}
function bindMapSelection(target) {
  target.on("click", async event => {
    if (target !== view) return;
    const ticket = ++selectionRevision;
    try {
      const response = await target.hitTest(event, { include: layer });
      if (ticket !== selectionRevision || target !== view) return; // The selection or active view changed.
      const graphic = response.results.find(result => result.graphic?.layer === layer)?.graphic;
      if (graphic) {
        // Fetch attributes/geometry from the layer, not a potentially generalized hit graphic.
        const query = layer.createQuery(); query.objectIds = [graphic.attributes[layer.objectIdField]];
        query.outFields = cardOutFields; query.returnGeometry = true;
        const result = await layer.queryFeatures(query);
        if (ticket === selectionRevision && result.features[0]) await selectProject(result.features[0], $(is3D ? "scene" : "map"));
      }
    } catch(error) { if (error.name !== "AbortError") fail(error); }
  });
}
async function switchView() {
  if (!ready) return;
  const button = $("toggle-3d"); button.disabled = true; selectionRevision++;
  try {
    highlight?.remove(); highlight = null;
    if (!is3D) {
      const scene = $("scene");
      scene.hidden = false; $("map").hidden = true;
      if (!sceneView) {
        await customElements.whenDefined("arcgis-scene");
        // Reuse layers/filters; terrain comes from the configured elevation ground.
        mapModel.ground = config.ground || "world-elevation";
        scene.map = mapModel;
        await scene.viewOnReady(); sceneView = scene.view; sceneView.popupEnabled = false;
        sceneLayerView = await sceneView.whenLayerView(layer); bindMapSelection(sceneView); watchStationary(sceneView);
      }
      await sceneView.goTo({ center: [mapView.center.longitude, mapView.center.latitude], scale: mapView.scale || 500000, tilt: 55 }, { animate: false });
      view = sceneView; is3D = true;
    } else {
      $("map").hidden = false; $("scene").hidden = true;
      await mapView.goTo({ center: [sceneView.center.longitude, sceneView.center.latitude], scale: sceneView.scale }, { animate: false });
      view = mapView; is3D = false;
    }
    button.textContent = is3D ? "2D map" : "3D terrain"; button.setAttribute("aria-pressed", String(is3D));
    $("map-tag").textContent = is3D ? "3D terrain • Drag to explore elevation" : "2D overview • Click a project to explore";
    if (panel.selected) {
      view.padding = { right: matchMedia("(min-width: 851px)").matches ? (panel.expanded ? 465 : 350) : 0 };
      highlight = (is3D ? sceneLayerView : layerView).highlight(panel.selected.attributes[layer.objectIdField]);
      await locateProject(panel.selected);
    }
    schedule();
  } catch(error) {
    // Retain a usable 2D view if the terrain/scene fails to initialize.
    $("map").hidden = false; $("scene").hidden = true; view = mapView; is3D = false;
    button.textContent = "3D terrain"; button.setAttribute("aria-pressed", "false");
    $("map-tag").textContent = "2D overview • Click a project to explore";
    throw new Error("3D view could not load. The 2D map is available. " + error.message);
  } finally { button.disabled = false; }
}
