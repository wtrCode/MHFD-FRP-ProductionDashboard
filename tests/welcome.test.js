import test from 'node:test';
import assert from 'node:assert/strict';
import { showWelcome } from '../app/welcome.js';

function setup(getStorage) {
  const dialog = { open: false, addEventListener(name, callback) { this.closeListener = callback; }, showModal() { this.open = true; }, close() { this.open = false; this.closeListener(); } };
  const settings = {
    dialog, continueButton: {}, dismissButton: {}, errorMessage: { hidden: true },
    storageKey: 'test-dashboard', getStorage,
  };
  showWelcome(settings);
  return settings;
}

test('welcome completion waits for the dialog to close, including Escape', async () => {
  const dialog = { open: false, addEventListener(name, callback) { this.onClose = callback; }, showModal() { this.open = true; } };
  const storage = { getItem: () => null };
  let closed = false;
  const completion = showWelcome({ dialog, continueButton: {}, dismissButton: {}, errorMessage: {}, storageKey: 'test', getStorage: () => storage }).then(() => { closed = true; });
  await Promise.resolve();
  assert.equal(closed, false);
  dialog.open = false;
  dialog.onClose();
  await completion;
  assert.equal(closed, true);
});

test('welcome appears until explicitly dismissed and does not change saved map state', () => {
  const values = new Map([['test-dashboard', '{"zoom":8}']]);
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) };
  const first = setup(() => storage);
  assert.equal(first.dialog.open, true);
  first.continueButton.onclick();
  assert.equal(first.dialog.open, false);
  assert.equal(values.has('test-dashboard:welcome-dismissed'), false);
  const next = setup(() => storage);
  assert.equal(next.dialog.open, true);
  next.dismissButton.onclick();
  assert.equal(next.dialog.open, false);
  assert.equal(values.get('test-dashboard:welcome-dismissed'), 'true');
  assert.equal(values.get('test-dashboard'), '{"zoom":8}');
  assert.equal(setup(() => storage).dialog.open, false);
  values.delete('test-dashboard');
  assert.equal(setup(() => storage).dialog.open, false);
});

test('blocked storage reports errors and still allows continuing', () => {
  const errors = [];
  const original = console.error;
  console.error = error => errors.push(error);
  try {
    for (const getStorage of [
      () => { throw new Error('Storage access blocked'); },
      () => ({ getItem: () => null, setItem: () => { throw new Error('Storage write blocked'); } }),
    ]) {
      const welcome = setup(getStorage);
      assert.equal(welcome.dialog.open, true);
      welcome.dismissButton.onclick();
      assert.equal(welcome.dialog.open, true);
      assert.equal(welcome.errorMessage.hidden, false);
      assert.match(welcome.errorMessage.textContent, /cannot save/);
      welcome.continueButton.onclick();
      assert.equal(welcome.dialog.open, false);
    }
    assert.equal(errors.length, 3);
  } finally { console.error = original; }
});
