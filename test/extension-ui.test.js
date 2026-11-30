'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { getExtensionUiInfo, resolveExtensionFile } = require('../src/main/extension-ui');
function tempDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'skybrowser-extension-ui-')); }
test('detects static action popup, options page, and supported image icon', () => {
  const root = tempDir();
  fs.mkdirSync(path.join(root, 'ui'));
  fs.writeFileSync(path.join(root, 'ui', 'popup.html'), '<h1>Popup</h1>');
  fs.writeFileSync(path.join(root, 'ui', 'options.html'), '<h1>Options</h1>');
  fs.writeFileSync(path.join(root, 'icon.svg'), '<svg xmlns="http://www.w3.org/2000/svg"/>');
  const info = getExtensionUiInfo({ path: root, manifest: {
    manifest_version: 3,
    action: { default_popup: 'ui/popup.html?from=toolbar', default_icon: { '16': 'icon.svg' } },
    options_ui: { page: 'ui/options.html', open_in_tab: true }
  } });
  assert.equal(info.hasPopup, true);
  assert.equal(info.popupPath, 'ui/popup.html?from=toolbar');
  assert.equal(info.hasOptions, true);
  assert.equal(info.optionsPath, 'ui/options.html');
  assert.match(info.iconDataUrl, /^data:image\/svg\+xml;base64,/);
});
test('supports legacy browser_action popup and rejects paths outside extension root', () => {
  const root = tempDir();
  const outside = path.join(path.dirname(root), `${path.basename(root)}-outside.html`);
  fs.writeFileSync(outside, 'outside');
  fs.writeFileSync(path.join(root, 'popup.html'), 'popup');
  assert.equal(resolveExtensionFile(root, '../' + path.basename(outside)), null);
  assert.equal(getExtensionUiInfo({ path: root, manifest: { browser_action: { default_popup: 'popup.html' }, options_page: '../outside.html' } }).hasPopup, true);
  assert.equal(getExtensionUiInfo({ path: root, manifest: { browser_action: { default_popup: 'popup.html' }, options_page: '../outside.html' } }).hasOptions, false);
  fs.rmSync(outside, { force: true });
});
test('does not advertise missing popup files or unsupported icon types', () => {
  const root = tempDir();
  const info = getExtensionUiInfo({ path: root, manifest: { action: { default_popup: 'missing.html', default_icon: 'missing.ico' } } });
  assert.equal(info.hasPopup, false);
  assert.equal(info.hasOptions, false);
  assert.equal(info.iconDataUrl, '');
});
