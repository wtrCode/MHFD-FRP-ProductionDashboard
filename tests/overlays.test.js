import test from 'node:test';
import assert from 'node:assert/strict';
import { overlayOptions, loadOverlays } from '../app/overlays.js';

const entry = { itemId: '5d231ae6a912412eb77158fa0fff4e82', layerId: 0, title: 'MHFD Boundary' };

test('overlay configuration preserves ordering, visibility, sublayer zero and opacity', () => {
  const options = overlayOptions([entry, { ...entry, title: 'Second overlay', visible: false, opacity: 0.4 }]);
  assert.deepEqual(options[0], { portalItem: { id: entry.itemId }, layerId: 0, title: entry.title, visible: true, opacity: 1, popupEnabled: false });
  assert.equal(options[1].title, 'Second overlay');
  assert.equal(options[1].visible, false);
  assert.equal(options[1].opacity, 0.4);
  assert.equal(Object.hasOwn(overlayOptions([{ itemId: entry.itemId, title: entry.title }])[0], 'layerId'), false);
  assert.deepEqual(overlayOptions([]), []);
});

test('invalid overlay configuration reports errors rather than skipping entries', () => {
  assert.throws(() => overlayOptions(null), /must be an array/);
  assert.throws(() => overlayOptions([null]), /overlay settings/);
  for (const invalid of [
    { itemId: 'invalid' }, { title: '' }, { layerId: -1 }, { layerId: '0' },
    { visible: 'true' }, { opacity: -0.1 }, { opacity: 1.1 }, { opacity: NaN }, { opacity: '0.5' },
  ]) assert.throws(() => overlayOptions([{ ...entry, ...invalid }]));
});

test('overlay loading preserves configuration order and reports failed layers explicitly', async () => {
  const warnings = [];
  const options = overlayOptions([entry, { ...entry, title: 'Failed overlay' }, { ...entry, title: 'Last overlay' }]);
  class FeatureLayer {
    constructor(settings) { Object.assign(this, settings); }
    async load() {
      if (this.title === 'Failed overlay') throw new Error('HTTP 403');
      if (this.title === entry.title) await new Promise(resolve => setTimeout(resolve, 10));
    }
  }
  const layers = await loadOverlays(options, FeatureLayer, error => warnings.push(error));
  assert.deepEqual(layers.map(layer => layer.title), [entry.title, 'Last overlay']);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0].message, /Failed overlay.*could not load.*HTTP 403/);
  assert.equal(warnings[0].cause.message, 'HTTP 403');
});
