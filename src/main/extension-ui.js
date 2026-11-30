'use strict';
const fs = require('fs');
const path = require('path');
const MIME_TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
function resolveExtensionFile(root, relativePath) {
  if (typeof relativePath !== 'string' || !relativePath.trim()) return null;
  const normalized = relativePath.split(/[?#]/, 1)[0].replace(/[\\]/g, '/').replace(/^\/+/, '');
  const base = path.resolve(root);
  const resolved = path.resolve(base, normalized);
  if (resolved !== base && !resolved.startsWith(`${base}${path.sep}`)) return null;
  try {
    const realBase = fs.realpathSync(base);
    const realFile = fs.realpathSync(resolved);
    if (realFile !== realBase && !realFile.startsWith(`${realBase}${path.sep}`)) return null;
    return fs.statSync(realFile).isFile() ? realFile : null;
  } catch { return null; }
}
function chooseIcon(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  const candidates = Object.entries(value)
    .filter(([size, file]) => /^\d+$/.test(size) && typeof file === 'string')
    .sort((a, b) => Number(b[0]) - Number(a[0]));
  return candidates[0]?.[1] || '';
}
function getExtensionUiInfo(extension) {
  const manifest = extension?.manifest || {};
  const action = manifest.action || manifest.browser_action || {};
  const popupPath = typeof action.default_popup === 'string' ? action.default_popup : '';
  const optionsPath = manifest.options_ui?.page || manifest.options_page || '';
  const iconPath = chooseIcon(action.default_icon) || chooseIcon(manifest.icons);
  const popupFile = resolveExtensionFile(extension.path, popupPath);
  const optionsFile = resolveExtensionFile(extension.path, optionsPath);
  const iconFile = resolveExtensionFile(extension.path, iconPath);
  let iconDataUrl = '';
  if (iconFile) {
    try {
      const stat = fs.statSync(iconFile);
      if (stat.size <= 256 * 1024) {
        const mime = MIME_TYPES[path.extname(iconFile).toLowerCase()];
        if (mime) iconDataUrl = `data:${mime};base64,${fs.readFileSync(iconFile).toString('base64')}`;
      }
    } catch { /* icon is optional */ }
  }
  return {
    hasPopup: !!popupFile,
    popupPath: popupFile ? popupPath.replace(/\\/g, '/') : '',
    hasOptions: !!optionsFile,
    optionsPath: optionsFile ? optionsPath.replace(/\\/g, '/') : '',
    iconDataUrl
  };
}
module.exports = { getExtensionUiInfo, resolveExtensionFile };
