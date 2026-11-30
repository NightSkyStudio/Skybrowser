'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { discoverChromeExtensions, copyChromeExtension } = require('../src/main/chrome-extension-import');

function tempDir() { return fs.mkdtempSync(path.join(os.tmpdir(), 'chrome-extension-import-')); }
function extension(folder, { name = 'Example', version = '1.0', manifest_version = 3 } = {}) {
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'manifest.json'), JSON.stringify({ name, version, manifest_version }));
  fs.writeFileSync(path.join(folder, 'payload.js'), 'hello');
  return folder;
}

test('discovers the known Chrome User Data profiles and chooses highest numeric version', () => {
  const root = tempDir();
  const v2 = extension(path.join(root, 'Default', 'Extensions', 'abc', '2.0'), { version: '2.0' });
  extension(path.join(root, 'Default', 'Extensions', 'abc', '10.0'), { version: '10.0' });
  extension(path.join(root, 'Profile 2', 'Extensions', 'def', '1.2.3'), { version: '1.2.3' });
  extension(path.join(root, 'Other', 'Extensions', 'ignored', '9'), { version: '9' });
  const found = discoverChromeExtensions(root);
  assert.deepEqual(found.map(item => [item.id, item.version]), [['abc', '10.0'], ['def', '1.2.3']]);
  assert.notEqual(found[0].sourcePath, v2);
});

test('accepts a selected profile, direct Extensions root, and unpacked extension', () => {
  const root = tempDir();
  const profile = path.join(root, 'Profile 1');
  const extRoot = path.join(profile, 'Extensions');
  extension(path.join(extRoot, 'unpacked'), { version: '3.1' });
  assert.equal(discoverChromeExtensions(profile)[0].id, 'unpacked');
  assert.equal(discoverChromeExtensions(extRoot)[0].version, '3.1');
});

test('skips malformed, invalid, and unsupported manifests and does not recurse arbitrarily', () => {
  const root = path.join(tempDir(), 'Extensions');
  fs.mkdirSync(path.join(root, 'bad', '1'), { recursive: true });
  fs.writeFileSync(path.join(root, 'bad', '1', 'manifest.json'), '{');
  extension(path.join(root, 'unsupported', '1'), { manifest_version: 4 });
  extension(path.join(root, 'invalid', '1'), { version: 'latest' });
  extension(path.join(root, 'nested', '1', 'deep', '2'), { version: '2' });
  assert.deepEqual(discoverChromeExtensions(root), []);
});

test('copies content to deterministic sanitized destination and rejects missing manifests', () => {
  const root = tempDir();
  const sourcePath = extension(path.join(root, 'source'), { version: '1.4' });
  const targetRoot = path.join(root, 'output');
  const destination = copyChromeExtension({ id: '../../outside', version: 'bogus', sourcePath }, targetRoot);
  assert.equal(destination, path.join(targetRoot, '_.._outside', '1.4'));
  assert.equal(fs.readFileSync(path.join(destination, 'payload.js'), 'utf8'), 'hello');
  assert.equal(fs.existsSync(path.join(root, 'outside')), false);
  assert.throws(() => copyChromeExtension({ id: 'ok', sourcePath: path.join(root, 'missing') }, targetRoot), /source directory/);
});

test('equal versions use the newest directory mtime', () => {
  const root = path.join(tempDir(), 'Extensions');
  const older = extension(path.join(root, 'same', '1.0'));
  const newer = extension(path.join(root, 'same', '1.0-newer'), { version: '1.0' });
  const oldTime = new Date(100000);
  const newTime = new Date(200000);
  fs.utimesSync(older, oldTime, oldTime);
  fs.utimesSync(newer, newTime, newTime);
  assert.equal(discoverChromeExtensions(root)[0].sourcePath, newer);
});
