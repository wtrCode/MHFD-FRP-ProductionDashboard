import { hostedFeatureLayerOptions } from "./query.js?v=20261215";

// Convert reference-layer configuration into FeatureLayer options before loading.
export function overlayOptions(entries) {
  if (!Array.isArray(entries)) throw new Error("config.overlayLayers must be an array.");
  return entries.map((entry, index) => {
    const location = "config.overlayLayers[" + index + "]";
    if (!entry || typeof entry !== "object") throw new Error(location + " must contain overlay settings.");
    const options = hostedFeatureLayerOptions(entry.itemId);
    if (typeof entry.title !== "string" || !entry.title.trim()) throw new Error(location + " needs a non-empty title.");
    if (entry.layerId !== undefined && (!Number.isInteger(entry.layerId) || entry.layerId < 0)) throw new Error(location + ".layerId must be a non-negative integer.");
    if (entry.visible !== undefined && typeof entry.visible !== "boolean") throw new Error(location + ".visible must be true or false.");
    if (entry.opacity !== undefined && (typeof entry.opacity !== "number" || !Number.isFinite(entry.opacity) || entry.opacity < 0 || entry.opacity > 1)) throw new Error(location + ".opacity must be from 0 to 1.");
    return {
      ...options,
      ...(entry.layerId === undefined ? {} : { layerId: entry.layerId }),
      title: entry.title.trim(),
      visible: entry.visible ?? true,
      opacity: entry.opacity ?? 1,
      popupEnabled: false,
    };
  });
}

export async function loadOverlays(options, FeatureLayer, onError) {
  // Load independently so a failed overlay does not prevent the basin layer from rendering.
  // Promise.all retains the configured draw order even when loads finish out of order.
  const layers = await Promise.all(options.map(async (settings) => {
    try {
      const overlay = new FeatureLayer(settings);
      await overlay.load();
      return overlay;
    } catch (error) {
      onError(new Error('Overlay "' + settings.title + '" could not load. Check its item ID, sublayer ID, viewer access, and connection. ' + error.message, { cause: error }));
      return null;
    }
  }));
  return layers.filter(layer => layer !== null);
}
