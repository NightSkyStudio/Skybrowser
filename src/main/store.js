'use strict';

const fs = require('fs');
const path = require('path');

const DEFAULT_SETTINGS = {
  theme: 'dark',
  searchEngine: 'duckduckgo',
  spellCheckerLanguage: 'de-DE',
  homepage: 'https://www.google.com',
  startup: 'restore',
  tabSleepMinutes: 15,
  blockAds: true,
  blockThirdPartyCookies: true,
  showBookmarksBar: true,
  askDownloadPath: false,
  animations: true,
  homelabBaseUrl: '',
  homelabServices: [],
  newTabBackground: 'stars',
  homelabLayout: 'portrait',
  homelabSide: 'right'
};

const HISTORY_LIMIT = 6000;

function uid(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

class Store {
  constructor(dir) {
    this.dir = dir;
    this.file = path.join(dir, 'nickbrowser-data.json');
    this.data = {
      settings: { ...DEFAULT_SETTINGS },
      bookmarks: [],
      history: [],
      extensions: [],
      disabledExtensions: [],
      pinnedExtensions: [],
      session: null
    };
    this.timer = null;
    this.load();
  }

  load() {
    try {
      const raw = fs.readFileSync(this.file, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.settings && typeof parsed.settings === 'object') {
          const settings = { ...parsed.settings };
          const hadLegacyUserName = Object.hasOwn(settings, 'userName');
          delete settings.userName;
          this.data.settings = { ...DEFAULT_SETTINGS, ...settings };
          if (hadLegacyUserName) this.scheduleSave();
          if (this.data.settings.startup === 'newtab') this.data.settings.startup = 'restore';
        }
        if (Array.isArray(parsed.bookmarks)) {
          this.data.bookmarks = parsed.bookmarks.filter((b) => b && b.url);
        }
        if (Array.isArray(parsed.history)) {
          this.data.history = parsed.history.filter((h) => h && h.url).slice(0, HISTORY_LIMIT);
        }
        if (Array.isArray(parsed.extensions)) {
          this.data.extensions = [...new Set(parsed.extensions.filter((item) => typeof item === 'string'))];
        }
        if (Array.isArray(parsed.disabledExtensions)) {
          this.data.disabledExtensions = [...new Set(parsed.disabledExtensions.filter((item) => typeof item === 'string'))];
        }
        if (Array.isArray(parsed.pinnedExtensions)) {
          this.data.pinnedExtensions = [...new Set(parsed.pinnedExtensions.filter((item) => typeof item === 'string').map((item) => path.resolve(item)))];
        }
        this.data.session = parsed.session || null;
      }
    } catch {
      /* first start – nothing to load */
    }
  }

  scheduleSave() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush(), 350);
  }

  flush() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      const tmp = this.file + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
      fs.renameSync(tmp, this.file);
    } catch (err) {
      console.error('[SkyBrowser] Speichern fehlgeschlagen:', err);
    }
  }

  get settings() {
    return this.data.settings;
  }

  setSettings(patch) {
    Object.assign(this.data.settings, patch || {});
    this.scheduleSave();
    return this.data.settings;
  }

  get bookmarks() {
    return this.data.bookmarks;
  }

  isBookmarked(url) {
    return this.data.bookmarks.some((b) => b.url === url);
  }

  addBookmark({ url, title }) {
    if (!url) return null;
    const existing = this.data.bookmarks.find((b) => b.url === url);
    if (existing) return existing;
    const bookmark = {
      id: uid('b'),
      url,
      title: (title || url).slice(0, 300),
      added: Date.now()
    };
    this.data.bookmarks.unshift(bookmark);
    this.scheduleSave();
    return bookmark;
  }

  updateBookmark(id, patch) {
    const bookmark = this.data.bookmarks.find((b) => b.id === id);
    if (!bookmark) return null;
    if (patch.title != null) bookmark.title = String(patch.title).slice(0, 300);
    if (patch.url) bookmark.url = String(patch.url);
    this.scheduleSave();
    return bookmark;
  }

  removeBookmark(id) {
    const before = this.data.bookmarks.length;
    this.data.bookmarks = this.data.bookmarks.filter((b) => b.id !== id);
    if (this.data.bookmarks.length !== before) this.scheduleSave();
    return before !== this.data.bookmarks.length;
  }

  get history() {
    return this.data.history;
  }

  addHistory(url, title) {
    if (!/^https?:/i.test(String(url || ''))) return;
    const history = this.data.history;
    const now = Date.now();
    if (history[0] && history[0].url === url) {
      history[0].time = now;
      if (title) history[0].title = title;
    } else {
      history.unshift({ url, title: (title || url).slice(0, 300), time: now });
      if (history.length > HISTORY_LIMIT) history.length = HISTORY_LIMIT;
    }
    this.scheduleSave();
  }

  updateHistoryTitle(url, title) {
    const entry = this.data.history.find((h) => h.url === url);
    if (entry && title) {
      entry.title = String(title).slice(0, 300);
      this.scheduleSave();
    }
  }

  removeHistory(time) {
    const before = this.data.history.length;
    this.data.history = this.data.history.filter((h) => h.time !== Number(time));
    if (this.data.history.length !== before) this.scheduleSave();
  }

  clearHistory() {
    this.data.history = [];
    this.scheduleSave();
  }

  get session() {
    return this.data.session;
  }

  setSession(session) {
    this.data.session = session;
    this.scheduleSave();
  }

  get extensions() {
    return [...this.data.extensions];
  }

  addExtension(extensionPath) {
    if (!this.data.extensions.includes(extensionPath)) {
      this.data.extensions.push(extensionPath);
      this.scheduleSave();
    }
  }

  get disabledExtensions() {
    return [...this.data.disabledExtensions];
  }

  isExtensionPinned(extensionPath) {
    const resolved = path.resolve(extensionPath);
    return this.data.pinnedExtensions.some((item) => path.resolve(item) === resolved);
  }

  setExtensionPinned(extensionPath, pinned) {
    const resolved = path.resolve(extensionPath);
    this.data.pinnedExtensions = this.data.pinnedExtensions.filter((item) => path.resolve(item) !== resolved);
    if (pinned) this.data.pinnedExtensions.push(resolved);
    this.scheduleSave();
    return !!pinned;
  }

  setExtensionEnabled(extensionPath, enabled) {
    const disabled = new Set(this.data.disabledExtensions);
    if (enabled) disabled.delete(extensionPath);
    else disabled.add(extensionPath);
    this.data.disabledExtensions = [...disabled];
    this.scheduleSave();
  }

  removeExtension(extensionPath) {
    const before = this.data.extensions.length;
    this.data.extensions = this.data.extensions.filter((item) => item !== extensionPath);
    this.data.disabledExtensions = this.data.disabledExtensions.filter((item) => item !== extensionPath);
    this.data.pinnedExtensions = this.data.pinnedExtensions.filter((item) => path.resolve(item) !== path.resolve(extensionPath));
    if (before !== this.data.extensions.length) this.scheduleSave();
  }
}

module.exports = { Store, DEFAULT_SETTINGS };
