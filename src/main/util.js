'use strict';

const { searchUrl } = require('../shared/search');

const INTERNAL_PAGES = ['newtab', 'history', 'bookmarks', 'downloads', 'settings', 'homelab'];

const INTERNAL_TITLES = {
  newtab: 'Neuer Tab',
  history: 'Verlauf',
  bookmarks: 'Lesezeichen',
  downloads: 'Downloads',
  settings: 'Einstellungen',
  homelab: 'Mein Homelab'
};

/**
 * Turns whatever the user typed into a navigable URL or a search query.
 * Returns null for unsupported schemes (e.g. "ftp:" is fine, "javascript:" is not).
 */
function toUrl(input, engineKey) {
  const raw = String(input == null ? '' : input).trim();
  if (!raw) return null;

  if (/^nick:\/\//i.test(raw)) return raw;

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) {
    if (/^(https?|file|view-source):/i.test(raw)) return raw;
    return null;
  }

  if (/^localhost(:\d+)?([/?#]|$)/i.test(raw)) return 'http://' + raw;
  if (/^\d{1,3}(\.\d{1,3}){3}(:\d+)?([/?#]|$)/.test(raw)) return 'http://' + raw;

  const hasSpace = /\s/.test(raw);
  const looksLikeDomain = /^[\w-]+(\.[\w-]+)+(:\d+)?([/?#].*)?$/.test(raw);
  if (!hasSpace && looksLikeDomain) return 'https://' + raw;

  return searchUrl(raw, engineKey);
}

function parseInternal(url) {
  const match = String(url || '').match(/^nick:\/\/([a-z]+)(?:[/?#].*)?$/i);
  if (!match) return null;
  const aliases = {
    verlauf: 'history',
    lesezeichen: 'bookmarks',
    einstellungen: 'settings',
    downloads: 'downloads',
    newtab: 'newtab',
    'neuer-tab': 'newtab',
    homelab: 'homelab',
    server: 'homelab',
    homelab: 'homelab',
    server: 'homelab',
    homelab: 'homelab',
    server: 'homelab'
  };
  const name = match[1].toLowerCase();
  if (aliases[name]) return aliases[name];
  if (INTERNAL_PAGES.includes(name)) return name;
  return null;
}

function internalUrl(page) {
  return 'nick://' + page;
}

function prettyUrl(url) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    return host + parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return url;
  }
}

module.exports = {
  INTERNAL_PAGES,
  INTERNAL_TITLES,
  toUrl,
  parseInternal,
  internalUrl,
  prettyUrl
};
