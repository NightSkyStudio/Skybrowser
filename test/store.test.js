'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Store } = require('../src/main/store');
function tempDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'skybrowser-store-')); }
test('persists extension pins and removes the pin when the extension is removed', (t) => {
  const dir = tempDir();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const extensionPath = path.join(dir, 'extension');
  const store = new Store(path.join(dir, 'profile'));
  store.addExtension(extensionPath);
  assert.equal(store.isExtensionPinned(extensionPath), false);
  store.setExtensionPinned(extensionPath, true);
  store.flush();
  const restored = new Store(path.join(dir, 'profile'));
  assert.equal(restored.isExtensionPinned(extensionPath), true);
  restored.setExtensionPinned(extensionPath, false);
  assert.equal(restored.isExtensionPinned(extensionPath), false);
  restored.setExtensionPinned(extensionPath, true);
  restored.removeExtension(extensionPath);
  restored.flush();
  assert.equal(new Store(path.join(dir, 'profile')).isExtensionPinned(extensionPath), false);
});
test('loads existing profile data without a pinnedExtensions field', (t) => {
  const dir = tempDir();
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'nickbrowser-data.json'), JSON.stringify({ extensions: ['/example/addon'], disabledExtensions: [] }));
  const store = new Store(dir);
  assert.deepEqual(store.extensions, ['/example/addon']);
  assert.equal(store.isExtensionPinned('/example/addon'), false);
});
