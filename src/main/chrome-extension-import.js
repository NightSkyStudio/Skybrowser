'use strict';

const fs = require('node:fs');
const path = require('node:path');

function readCandidate(directory, id, mtime) {
  const manifestPath = path.join(directory, 'manifest.json');
  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) return null;
    if (typeof manifest.name !== 'string' || !manifest.name.trim()) return null;
    if (typeof manifest.version !== 'string' || !/^\d+(?:\.\d+)*$/.test(manifest.version)) return null;
    if (manifest.manifest_version !== 2 && manifest.manifest_version !== 3) return null;
    return { id, version: manifest.version, name: manifest.name, sourcePath: directory, manifest, _mtime: mtime };
  } catch (_) {
    return null;
  }
}

function versionParts(version) {
  return version.split('.').map(part => BigInt(part));
}

function compareVersions(left, right) {
  const a = versionParts(left);
  const b = versionParts(right);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const av = a[i] || 0n;
    const bv = b[i] || 0n;
    if (av !== bv) return av > bv ? 1 : -1;
  }
  return 0;
}

function isDirectory(location) {
  try { return fs.statSync(location).isDirectory(); } catch (_) { return false; }
}

function discoverChromeExtensions(selectedFolder) {
  if (typeof selectedFolder !== 'string' || !selectedFolder) return [];
  const selected = path.resolve(selectedFolder);
  const roots = [];
  if (path.basename(selected).toLowerCase() === 'extensions' && isDirectory(selected)) {
    roots.push(selected);
  } else if (isDirectory(path.join(selected, 'Extensions'))) {
    roots.push(path.join(selected, 'Extensions'));
  } else if (isDirectory(selected)) {
    // Chrome User Data: inspect only the known profile names and their Extensions roots.
    let entries = [];
    try { entries = fs.readdirSync(selected, { withFileTypes: true }); } catch (_) {}
    for (const entry of entries) {
      if (entry.isDirectory() && (entry.name === 'Default' || /^Profile \d+$/.test(entry.name) || entry.name === 'Guest Profile')) {
        const extensionRoot = path.join(selected, entry.name, 'Extensions');
        if (isDirectory(extensionRoot)) roots.push(extensionRoot);
      }
    }
  }

  const bestById = new Map();
  for (const root of roots) {
    let ids = [];
    try { ids = fs.readdirSync(root, { withFileTypes: true }); } catch (_) {}
    for (const idEntry of ids) {
      if (!idEntry.isDirectory()) continue;
      const idPath = path.join(root, idEntry.name);
      let idStat;
      try { idStat = fs.statSync(idPath); } catch (_) { continue; }
      let candidates = [];
      // An unpacked extension is recognized at exactly the ID directory level.
      const direct = readCandidate(idPath, idEntry.name, idStat.mtimeMs);
      if (direct) candidates.push(direct);
      // Installed extensions have exactly one version-directory level beneath their ID.
      let versions = [];
      try { versions = fs.readdirSync(idPath, { withFileTypes: true }); } catch (_) {}
      for (const versionEntry of versions) {
        if (!versionEntry.isDirectory()) continue;
        const versionPath = path.join(idPath, versionEntry.name);
        let stat;
        try { stat = fs.statSync(versionPath); } catch (_) { continue; }
        const candidate = readCandidate(versionPath, idEntry.name, stat.mtimeMs);
        if (candidate) candidates.push(candidate);
      }
      for (const candidate of candidates) {
        const current = bestById.get(candidate.id);
        const comparison = current ? compareVersions(candidate.version, current.version) : 1;
        if (!current || comparison > 0 || (comparison === 0 && candidate._mtime > current._mtime)) {
          bestById.set(candidate.id, candidate);
        }
      }
    }
  }
  return [...bestById.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(({ _mtime, ...candidate }) => candidate);
}

function safeSegment(value, fallback) {
  const sanitized = String(value).replace(/[^a-zA-Z0-9._-]/g, '_').replace(/^\.+/, '');
  return sanitized && sanitized !== '.' && sanitized !== '..' ? sanitized : fallback;
}

function copyChromeExtension(candidate, targetRoot) {
  if (!candidate || typeof candidate !== 'object' || typeof candidate.sourcePath !== 'string') {
    throw new TypeError('A candidate with a sourcePath is required');
  }
  if (typeof targetRoot !== 'string' || !targetRoot) throw new TypeError('A targetRoot is required');
  const source = path.resolve(candidate.sourcePath);
  if (!isDirectory(source)) throw new Error('Extension source directory does not exist');
  const manifestPath = path.join(source, 'manifest.json');
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')); } catch (_) { throw new Error('Extension manifest is missing or invalid'); }
  if (!manifest || typeof manifest !== 'object' || typeof manifest.name !== 'string' || !manifest.name.trim() ||
      typeof manifest.version !== 'string' || !/^\d+(?:\.\d+)*$/.test(manifest.version) ||
      (manifest.manifest_version !== 2 && manifest.manifest_version !== 3)) {
    throw new Error('Extension manifest is missing or invalid');
  }
  const id = safeSegment(candidate.id, 'extension');
  const version = safeSegment(manifest.version, '0');
  const root = path.resolve(targetRoot);
  const destination = path.resolve(root, id, version);
  if (destination === root || !destination.startsWith(root + path.sep)) throw new Error('Unsafe destination');
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.cpSync(source, destination, { recursive: true, errorOnExist: false, force: true });
  return destination;
}

module.exports = { discoverChromeExtensions, copyChromeExtension };
