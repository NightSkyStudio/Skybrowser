'use strict';

const { WebContentsView, Menu, shell, dialog, clipboard, app } = require('electron');
const path = require('path');
const {
  INTERNAL_TITLES,
  toUrl,
  parseInternal,
  internalUrl,
  prettyUrl
} = require('./util');
const { searchUrl, SEARCH_ENGINES } = require('../shared/search');

let tabSeq = 0;
const DEFAULT_CHROME_HEIGHT = 128;
const SNAP_LAYOUTS = Object.freeze({
  'two-columns': { columns: 2, rows: 1, count: 2, label: '2 Tabs nebeneinander' },
  'two-rows': { columns: 1, rows: 2, count: 2, label: '2 Tabs übereinander' },
  'four-grid': { columns: 2, rows: 2, count: 4, label: '4 Tabs (2 × 2)' },
  'six-grid': { columns: 3, rows: 2, count: 6, label: '6 Tabs (3 × 2)' }
});

const PERMISSION_LABELS = {
  media: 'Kamera und Mikrofon',
  geolocation: 'deinen Standort',
  notifications: 'Benachrichtigungen senden',
  'clipboard-read': 'die Zwischenablage lesen',
  'display-capture': 'den Bildschirm teilen',
  midi: 'MIDI-Geräte verwenden',
  midiSysex: 'MIDI-Geräte verwenden',
  hid: 'HID-Geräte verwenden',
  serial: 'serielle Geräte verwenden',
  usb: 'USB-Geräte verwenden',
  bluetooth: 'Bluetooth-Geräte verwenden',
  'idle-detection': 'deinen Aktivitätsstatus erkennen'
};

class BrowserController {
  constructor(win, options) {
    this.win = win;
    this.store = options.store;
    this.session = options.session;
    this.isPrivate = !!options.isPrivate;
    this.downloads = options.downloads;
    this.opts = options;

    this.tabs = [];
    this.activeId = null;
    this.currentView = null;
    this.snapLayout = 'single';
    this.snapTabIds = [];
    this.activePaneIndex = 0;
    this.layoutViews = [];
    this.attachedViews = new Set();
    this.chromeHeight = DEFAULT_CHROME_HEIGHT;
    this.footerHeight = 26;
    this.closedTabs = [];
    this.zoomLevel = 0;
    this.findText = '';
    this.destroyed = false;
    this.memorySaverTimer = setInterval(() => this.sleepInactiveTabs(), 60_000);
    this.memorySaverTimer.unref?.();

    win.on('resize', () => this.layout());
    win.on('maximize', () => this.layout());
    win.on('unmaximize', () => this.layout());
    win.on('enter-full-screen', () => this.layout());
    win.on('leave-full-screen', () => this.layout());
    win.on('closed', () => this.destroy());
  }

  /* ---------------------------------------------------------------- state */

  get activeTab() {
    return this.tabs.find((tab) => tab.id === this.activeId) || null;
  }

  get settings() {
    return this.store.settings;
  }

  send(channel, payload) {
    if (!this.win.isDestroyed()) {
      this.win.webContents.send(channel, payload);
    }
  }

  toast(message, type = 'info') {
    this.send('browser:event', { type: 'toast', message, kind: type });
  }

  getState() {
    const tab = this.activeTab;
    return {
      tabs: this.tabs.map((t) => ({
        id: t.id,
        title: t.title,
        url: t.url,
        favicon: t.favicon,
        loading: t.loading,
        internal: t.internal,
        audible: !!t.audible,
        sleeping: !!t.sleeping,
        pinned: !!t.pinned,
        canGoBack: t.canGoBack,
        canGoForward: t.canGoForward
      })),
      activeId: this.activeId,
      splitTabId: this.snapLayout === 'two-columns' ? this.snapTabIds[1] || null : null,
      splitSide: 'left',
      snapLayout: this.snapLayout,
      snapTabIds: [...this.snapTabIds],
      activePaneIndex: this.activePaneIndex,
      settings: this.settings,
      extensions: this.opts.getExtensions ? this.opts.getExtensions() : [],
      bookmarks: this.store.bookmarks,
      downloads: this.downloads ? this.downloads.getList() : [],
      blocked: this.opts.getBlockedCount ? this.opts.getBlockedCount() : 0,
      isPrivate: this.isPrivate,
      zoom: Math.round(Math.pow(1.2, this.zoomLevel) * 100),
      url: tab ? tab.url : '',
      title: tab ? tab.title : 'SkyBrowser',
      internal: tab ? tab.internal : null,
      loading: tab ? tab.loading : false,
      canGoBack: tab ? tab.canGoBack : false,
      canGoForward: tab ? tab.canGoForward : false,
      searchEngines: Object.entries(SEARCH_ENGINES).map(([key, value]) => ({ key, name: value.name })),
      version: app.getVersion()
    };
  }

  emitState() {
    if (this.destroyed) return;
    this.send('browser:state', this.getState());
    const tab = this.activeTab;
    const title = tab && tab.title ? tab.title : 'SkyBrowser';
    this.win.setTitle(`${title} – SkyBrowser`);
  }

  /* ----------------------------------------------------------------- tabs */

  init(initialTabs, activeIndex = 0, splitIndex = -1, splitSide = 'left', initialSnapLayout = 'single', initialSnapIndices = [], initialActivePaneIndex = 0) {
    const list = Array.isArray(initialTabs) && initialTabs.length ? initialTabs : [{ internal: 'newtab' }];
    for (const item of list) {
      this.createTab({
        url: item.url,
        internal: item.internal,
        pinned: !!item.pinned,
        deferLoad: true,
        activate: false,
        silent: true
      });
    }
    this.tabs.sort((a, b) => Number(b.pinned) - Number(a.pinned));
    const tab = this.tabs[Math.min(Math.max(0, activeIndex), this.tabs.length - 1)] || this.tabs[0];
    if (tab) this.activateTab(tab, true);
    const layout = SNAP_LAYOUTS[initialSnapLayout];
    const restoredTabs = layout && Array.isArray(initialSnapIndices)
      ? initialSnapIndices.map((index) => this.tabs[Number(index)]).filter((item) => item && !item.internal && item.url).slice(0, layout.count)
      : [];
    if (layout && restoredTabs.length === layout.count) {
      this.snapLayout = initialSnapLayout;
      this.snapTabIds = restoredTabs.map((item) => item.id);
      this.activePaneIndex = Math.max(0, Math.min(Number(initialActivePaneIndex) || 0, this.snapTabIds.length - 1));
      if (!this.snapTabIds.includes(this.activeId)) this.activeId = this.snapTabIds[this.activePaneIndex];
      for (const item of restoredTabs) {
        if (!item.view) this.navigateTab(item, item.url);
      }
      this.attachActiveView();
    } else {
      const secondary = this.tabs[Number(splitIndex)];
      if (secondary && tab && secondary.id !== tab.id && !secondary.internal) {
        this.snapLayout = 'two-columns';
        this.snapTabIds = splitSide === 'right' ? [secondary.id, tab.id] : [tab.id, secondary.id];
        this.activePaneIndex = this.snapTabIds.indexOf(tab.id);
        if (!secondary.view && secondary.url) this.navigateTab(secondary, secondary.url);
        this.attachActiveView();
      }
    }
    this.emitState();
  }

  createTab({ url, internal, pinned = false, deferLoad = false, activate = true, background = false, silent = false } = {}) {
    const tab = {
      id: ++tabSeq,
      url: '',
      title: 'Neuer Tab',
      favicon: null,
      loading: false,
      internal: internal || null,
      view: null,
      canGoBack: false,
      canGoForward: false,
      audible: false,
      sleeping: false,
      backgroundedAt: background ? Date.now() : null,
      pinned: !!pinned,
      zoomLevel: this.zoomLevel
    };
    this.tabs.push(tab);

    if (internal) {
      tab.url = internalUrl(internal);
      tab.title = INTERNAL_TITLES[internal] || 'Seite';
    }

    if (url) {
      if (deferLoad || background) {
        tab.url = url;
        tab.title = prettyUrl(url);
      } else {
        this.navigateTab(tab, url);
      }
    }

    if (activate && !background) {
      this.activateTab(tab);
    }

    if (!silent) {
      this.emitState();
      this.opts.scheduleSessionSave?.();
    }
    return tab;
  }

  activateTab(tab, silent = false) {
    if (!tab) return;
    const previous = this.activeTab;
    if (this.snapLayout !== 'single' && !tab.internal && tab.url) {
      let paneIndex = this.snapTabIds.indexOf(tab.id);
      if (paneIndex === -1) {
        paneIndex = Math.max(0, Math.min(this.activePaneIndex, this.snapTabIds.length - 1));
        const replaced = this.tabs.find((item) => item.id === this.snapTabIds[paneIndex]);
        if (replaced && replaced.id !== tab.id) replaced.backgroundedAt = Date.now();
        this.snapTabIds[paneIndex] = tab.id;
      }
      if (previous && previous.id !== tab.id) previous.backgroundedAt = Date.now();
      this.activePaneIndex = paneIndex;
      this.activeId = tab.id;
      tab.backgroundedAt = null;
      tab.sleeping = false;
      if (!tab.view) {
        this.navigateTab(tab, tab.url);
        return;
      }
      this.attachActiveView();
      tab.view.webContents.focus();
      if (!silent) {
        this.emitState();
        this.opts.scheduleSessionSave?.();
      }
      return;
    }
    if (this.snapLayout !== 'single') {
      this.snapLayout = 'single';
      this.snapTabIds = [];
      this.activePaneIndex = 0;
    }
    if (previous && previous.id !== tab.id) previous.backgroundedAt = Date.now();
    this.activeId = tab.id;
    tab.backgroundedAt = null;
    tab.sleeping = false;
    if (!tab.internal && tab.url && !tab.view) {
      this.navigateTab(tab, tab.url);
      return;
    }
    this.attachActiveView();
    if (tab.internal) {
      this.win.webContents.focus();
    } else if (tab.view) {
      tab.view.webContents.focus();
    }
    if (!silent) {
      this.emitState();
      this.opts.scheduleSessionSave?.();
    }
  }

  activateTabById(id) {
    const tab = this.tabs.find((t) => t.id === Number(id));
    if (tab) this.activateTab(tab);
  }

  getTabSleepMinutes() {
    const minutes = Number(this.settings.tabSleepMinutes);
    return [0, 5, 15, 30].includes(minutes) ? minutes : 15;
  }

  sleepInactiveTabs() {
    if (this.destroyed) return;
    const minutes = this.getTabSleepMinutes();
    if (minutes <= 0) return;

    const cutoff = Date.now() - minutes * 60_000;
    let changed = false;
    for (const tab of this.tabs) {
      if (!tab.view || tab.internal || tab.pinned || tab.id === this.activeId || this.snapTabIds.includes(tab.id)) continue;
      if (tab.audible || tab.loading || !tab.backgroundedAt || tab.backgroundedAt > cutoff) continue;
      const wc = tab.view.webContents;
      if (wc && !wc.isDestroyed() && typeof wc.isCurrentlyAudible === 'function' && wc.isCurrentlyAudible()) continue;

      tab.sleeping = true;
      this.destroyTab(tab);
      tab.loading = false;
      tab.canGoBack = false;
      tab.canGoForward = false;
      changed = true;
    }

    if (changed) {
      this.emitState();
      this.opts.scheduleSessionSave?.();
    }
  }

  closeTab(id) {
    const index = this.tabs.findIndex((t) => t.id === Number(id));
    if (index === -1) return;
    const tab = this.tabs[index];
    if (tab.pinned) {
      this.toast('Dieser Tab ist angeheftet. Löse ihn zuerst über das Tab-Menü.');
      return;
    }

    if (tab.internal !== 'newtab' || tab.view) {
      this.closedTabs.push({ url: tab.url, internal: tab.internal });
      if (this.closedTabs.length > 25) this.closedTabs.shift();
    }

    this.tabs.splice(index, 1);
    const paneIndex = this.snapTabIds.indexOf(tab.id);
    if (paneIndex !== -1) {
      this.snapTabIds.splice(paneIndex, 1);
      const layout = SNAP_LAYOUTS[this.snapLayout];
      const replacements = this.tabs.filter((item) => !item.internal && item.url && !this.snapTabIds.includes(item.id));
      while (layout && this.snapTabIds.length < layout.count && replacements.length) {
        this.snapTabIds.push(replacements.shift().id);
      }
      if (layout && this.snapTabIds.length < layout.count) {
        const count = this.snapTabIds.length;
        this.snapLayout = count >= 4 ? 'four-grid' : count >= 2 ? 'two-columns' : 'single';
        if (this.snapLayout === 'four-grid') this.snapTabIds = this.snapTabIds.slice(0, 4);
        else if (this.snapLayout === 'two-columns') this.snapTabIds = this.snapTabIds.slice(0, 2);
        else this.snapTabIds = [];
      }
      if (paneIndex < this.activePaneIndex) this.activePaneIndex -= 1;
      this.activePaneIndex = Math.max(0, Math.min(this.activePaneIndex, this.snapTabIds.length - 1));
    }
    this.destroyTab(tab);

    if (this.activeId === tab.id) {
      const next = this.tabs[Math.min(index, this.tabs.length - 1)];
      if (next) {
        this.activateTab(next, true);
        if (next.internal) this.win.webContents.focus();
        else next.view?.webContents.focus();
      } else {
        this.createTab({ internal: 'newtab' });
        return;
      }
    }

    this.attachActiveView();
    this.emitState();
    this.opts.scheduleSessionSave?.();
  }

  closeOtherTabs(id) {
    const keep = this.tabs.find((t) => t.id === Number(id));
    if (!keep) return;
    for (const tab of [...this.tabs]) {
      if (tab.id !== keep.id && !tab.pinned) {
        this.tabs.splice(this.tabs.indexOf(tab), 1);
        this.destroyTab(tab);
      }
    }
    this.snapLayout = 'single';
    this.snapTabIds = [];
    this.activePaneIndex = 0;
    this.activateTab(keep);
  }

  duplicateTab(id) {
    const tab = this.tabs.find((t) => t.id === Number(id));
    if (!tab) return;
    this.createTab({ url: tab.internal ? null : tab.url, internal: tab.internal });
  }

  moveTab(id, toIndex) {
    const from = this.tabs.findIndex((t) => t.id === Number(id));
    if (from === -1) return;
    const [tab] = this.tabs.splice(from, 1);
    const target = Math.max(0, Math.min(Number(toIndex), this.tabs.length));
    const pinnedCount = this.tabs.filter((item) => item.pinned).length;
    this.tabs.splice(tab.pinned ? Math.min(target, pinnedCount) : Math.max(target, pinnedCount), 0, tab);
    this.emitState();
    this.opts.scheduleSessionSave?.();
  }

  toggleTabPin(id) {
    const tab = this.tabs.find((item) => item.id === Number(id));
    if (!tab) return false;
    tab.pinned = !tab.pinned;
    this.tabs.sort((a, b) => Number(b.pinned) - Number(a.pinned));
    this.emitState();
    this.opts.scheduleSessionSave?.();
    this.toast(tab.pinned ? 'Tab angeheftet' : 'Tab gelöst');
    return true;
  }

  cycleTab(direction) {
    if (this.tabs.length < 2) return;
    const index = this.tabs.findIndex((t) => t.id === this.activeId);
    const next = (index + direction + this.tabs.length) % this.tabs.length;
    this.activateTab(this.tabs[next]);
  }

  reopenClosedTab() {
    const entry = this.closedTabs.pop();
    if (!entry) {
      this.toast('Keine zuletzt geschlossene Registerkarte');
      return;
    }
    this.createTab({ url: entry.internal ? null : entry.url, internal: entry.internal });
  }

  destroyTab(tab) {
    if (!tab.view) return;
    if (this.attachedViews.has(tab.view)) {
      try { this.win.contentView.removeChildView(tab.view); } catch { /* window may already be gone */ }
      this.attachedViews.delete(tab.view);
    }
    if (this.currentView === tab.view) this.currentView = null;
    try {
      tab.view.webContents.close();
    } catch {
      /* already destroyed */
    }
    tab.view = null;
  }

  /* ------------------------------------------------------------- web view */

  ensureView(tab) {
    if (tab.view) return tab.view;

    const view = new WebContentsView({
      webPreferences: {
        session: this.session,
        autoplayPolicy: 'user-gesture-required',
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        webviewTag: false,
        spellcheck: true,
        safeDialogs: true,
        backgroundThrottling: true
      }
    });
    tab.view = view;
    view.setBackgroundColor('#ffffff');

    const wc = view.webContents;
    try {
      wc.setZoomLevel(tab.zoomLevel || 0);
    } catch {
      /* ignore */
    }

    wc.setWindowOpenHandler((details) => this.handleWindowOpen(tab, details));

    wc.on('focus', () => {
      if (this.snapLayout === 'single') return;
      const paneIndex = this.snapTabIds.indexOf(tab.id);
      if (paneIndex === -1 || this.activeId === tab.id) return;
      const previous = this.activeTab;
      if (previous) previous.backgroundedAt = Date.now();
      this.activeId = tab.id;
      this.activePaneIndex = paneIndex;
      tab.backgroundedAt = null;
      this.emitState();
      this.opts.scheduleSessionSave?.();
    });

    wc.on('did-start-loading', () => {
      tab.loading = true;
      this.emitState();
    });

    wc.on('did-stop-loading', () => {
      tab.loading = false;
      this.refreshNav(tab);
      this.emitState();
    });

    wc.on('did-navigate', (event, url) => {
      tab.url = url;
      tab.internal = null;
      tab.favicon = null;
      this.refreshNav(tab);
      if (!this.isPrivate) {
        this.store.addHistory(url, tab.title);
        this.send('browser:event', { type: 'history-changed' });
      }
      this.emitState();
      this.opts.scheduleSessionSave?.();
    });

    wc.on('did-navigate-in-page', (event, url, isMainFrame) => {
      if (!isMainFrame) return;
      tab.url = url;
      this.refreshNav(tab);
      if (!this.isPrivate) {
        this.store.addHistory(url, tab.title);
        this.send('browser:event', { type: 'history-changed' });
      }
      this.emitState();
    });

    wc.on('page-title-updated', (event, title) => {
      event.preventDefault();
      tab.title = title || tab.title;
      if (!this.isPrivate) this.store.updateHistoryTitle(tab.url, tab.title);
      this.emitState();
    });

    wc.on('page-favicon-updated', (event, favicons) => {
      if (Array.isArray(favicons) && favicons.length) {
        tab.favicon = favicons[0];
        this.emitState();
      }
    });

    wc.on('did-fail-load', (event, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return;
      tab.loading = false;
      this.emitState();
      if (errorCode !== -20) {
        this.toast(`Seite konnte nicht geladen werden: ${errorDescription || 'Netzwerkfehler'}`, 'error');
      }
    });

    wc.on('update-target-url', (event, url) => {
      this.send('browser:event', { type: 'status', text: url || '' });
    });

    wc.on('context-menu', (event, params) => this.showContextMenu(tab, wc, params));

    wc.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      if (this.handleShortcut(input)) event.preventDefault();
    });

    wc.on('found-in-page', (event, result) => {
      this.send('browser:event', {
        type: 'find-result',
        active: result.activeMatchOrdinal,
        matches: result.matches,
        final: result.finalUpdate
      });
    });

    wc.on('enter-html-full-screen', () => {
      this.win.setFullScreen(true);
    });
    wc.on('leave-html-full-screen', () => {
      this.win.setFullScreen(false);
    });

    wc.on('audio-state-changed', (event) => {
      tab.audible = !!event.audible;
      this.emitState();
    });

    wc.on('will-prevent-unload', (event) => {
      if (tab.sleeping) {
        event.preventDefault();
        return;
      }
      const choice = dialog.showMessageBoxSync(this.win, {
        type: 'question',
        buttons: ['Bleiben', 'Seite verlassen'],
        defaultId: 0,
        cancelId: 0,
        title: 'Seite verlassen?',
        message: 'Die Seite möchte das Verlassen verhindern.',
        detail: 'Eventuell gehen Eingaben verloren.'
      });
      if (choice === 1) event.preventDefault();
    });

    wc.on('render-process-gone', () => {
      this.toast('Die Seite ist abgestürzt. Lade sie neu, um es erneut zu versuchen.', 'error');
      tab.loading = false;
      this.emitState();
    });

    wc.on('did-create-window', (child) => {
      try {
        child.setMenuBarVisibility(false);
        child.webContents.setWindowOpenHandler(() => ({ action: 'allow' }));
      } catch {
        /* ignore */
      }
    });

    return view;
  }

  handleWindowOpen(tab, details) {
    const { url, disposition } = details;
    if (!/^(https?|file):/i.test(url)) {
      if (/^(mailto|tel):/i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    }
    if (disposition === 'save-to-disk') {
      tab.view?.webContents.downloadURL(url);
      return { action: 'deny' };
    }
    if (disposition === 'new-window' || disposition === 'other') {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 1024,
          height: 720,
          autoHideMenuBar: true,
          backgroundColor: '#0b0d12',
          webPreferences: {
            session: this.session,
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true
          }
        }
      };
    }
    this.createTab({ url, activate: disposition !== 'background-tab', background: disposition === 'background-tab' });
    return { action: 'deny' };
  }

  attachActiveView() {
    const tab = this.activeTab;
    const primary = tab && tab.view ? tab.view : null;
    const paneTabs = this.snapLayout === 'single'
      ? [tab].filter(Boolean)
      : this.snapTabIds.map((id) => this.tabs.find((item) => item.id === id)).filter((item) => item && item.view);
    const desired = new Set(paneTabs.map((item) => item.view).filter(Boolean));
    for (const view of [...this.attachedViews]) {
      if (!desired.has(view)) {
        try { this.win.contentView.removeChildView(view); } catch { /* ignore */ }
        this.attachedViews.delete(view);
      }
    }
    for (const view of desired) {
      if (!this.attachedViews.has(view)) {
        try { this.win.contentView.addChildView(view); this.attachedViews.add(view); } catch { /* ignore */ }
      }
    }
    this.currentView = primary;
    this.layoutViews = paneTabs.map((item) => item.view).filter(Boolean);
    this.layout();
  }

  layout() {
    if (this.win.isDestroyed()) return;
    const [width, height] = this.win.getContentSize();
    const top = Math.max(0, Math.round(this.chromeHeight));
    const footer = Math.max(0, Math.round(this.footerHeight));
    const y = top;
    const contentHeight = Math.max(0, height - top - footer);
    const config = SNAP_LAYOUTS[this.snapLayout];
    if (config && this.layoutViews.length) {
      const gap = 4;
      const cellWidth = Math.max(0, Math.floor((width - gap * (config.columns - 1)) / config.columns));
      const cellHeight = Math.max(0, Math.floor((contentHeight - gap * (config.rows - 1)) / config.rows));
      this.layoutViews.forEach((view, index) => {
        const column = index % config.columns;
        const row = Math.floor(index / config.columns);
        const x = column * (cellWidth + gap);
        const cellY = y + row * (cellHeight + gap);
        view.setBounds({
          x,
          y: cellY,
          width: column === config.columns - 1 ? Math.max(0, width - x) : cellWidth,
          height: row === config.rows - 1 ? Math.max(0, y + contentHeight - cellY) : cellHeight
        });
      });
    } else if (this.currentView) {
      this.currentView.setBounds({ x: 0, y, width: Math.max(0, width), height: contentHeight });
    }
  }

  setSnapLayout(layoutKey) {
    if (layoutKey === 'single') {
      this.snapLayout = 'single';
      this.snapTabIds = [];
      this.activePaneIndex = 0;
      this.attachActiveView();
      this.emitState();
      this.opts.scheduleSessionSave?.();
      return true;
    }
    const layout = SNAP_LAYOUTS[layoutKey];
    if (!layout) return false;
    const active = this.activeTab;
    const candidates = [active, ...this.tabs.filter((item) => item.id !== this.activeId)]
      .filter((item) => item && !item.internal && item.url);
    if (candidates.length < layout.count) {
      this.toast(`Für dieses Layout brauchst du ${layout.count} geöffnete Webseiten-Tabs.`);
      return false;
    }
    const selected = candidates.slice(0, layout.count);
    for (const oldId of this.snapTabIds) {
      if (!selected.some((item) => item.id === oldId)) {
        const oldTab = this.tabs.find((item) => item.id === oldId);
        if (oldTab) oldTab.backgroundedAt = Date.now();
      }
    }
    this.snapLayout = layoutKey;
    this.snapTabIds = selected.map((item) => item.id);
    this.activePaneIndex = 0;
    this.activeId = selected[0].id;
    for (const item of selected) {
      item.backgroundedAt = null;
      item.sleeping = false;
      if (!item.view) this.navigateTab(item, item.url);
    }
    this.attachActiveView();
    this.emitState();
    this.opts.scheduleSessionSave?.();
    return true;
  }

  splitWithTab(id, sourceId = null, side = 'left') {
    const tab = this.tabs.find((item) => item.id === Number(id));
    const active = sourceId == null ? this.activeTab : this.tabs.find((item) => item.id === Number(sourceId));
    if (!tab || !active || tab.id === active.id) return false;
    if (tab.internal || active.internal) {
      this.toast('Für die geteilte Ansicht müssen beide Tabs Webseiten geöffnet haben.');
      return false;
    }
    const previous = this.activeTab;
    if (previous && previous.id !== active.id) previous.backgroundedAt = Date.now();
    this.activeId = active.id;
    active.backgroundedAt = null;
    active.sleeping = false;
    tab.backgroundedAt = null;
    tab.sleeping = false;
    if (!active.view && active.url) this.navigateTab(active, active.url);
    if (!tab.view && tab.url) this.navigateTab(tab, tab.url);
    this.snapLayout = 'two-columns';
    this.snapTabIds = side === 'right' ? [tab.id, active.id] : [active.id, tab.id];
    this.activePaneIndex = this.snapTabIds.indexOf(active.id);
    this.attachActiveView();
    this.emitState();
    this.opts.scheduleSessionSave?.();
    return true;
  }

  closeSplit() {
    return this.setSnapLayout('single');
  }


  /* ------------------------------------------------------------ navigation */

  navigateTab(tab, input) {
    if (!tab) return;
    tab.sleeping = false;
    const raw = String(input || '').trim();
    if (!raw) return;

    const internal = parseInternal(raw);
    if (internal) {
      this.openInternalInTab(tab, internal);
      return;
    }

    const url = toUrl(raw, this.settings.searchEngine);
    if (!url) {
      this.toast('Diese Adresse kann nicht geöffnet werden.', 'error');
      return;
    }

    tab.internal = null;
    tab.url = url;
    tab.title = prettyUrl(url);
    tab.favicon = null;
    tab.loading = true;
    tab.canGoBack = false;
    tab.canGoForward = false;

    const view = this.ensureView(tab);
    if (this.activeId === tab.id) {
      this.attachActiveView();
      view.webContents.focus();
    }

    view.webContents.loadURL(url).catch(() => {
      /* did-fail-load reports the details */
    });

    this.emitState();
    this.opts.scheduleSessionSave?.();
  }

  navigateActive(input) {
    const tab = this.activeTab;
    if (!tab) return;
    this.navigateTab(tab, input);
  }

  openInternalInTab(tab, page) {
    if (!tab) return;
    if (tab.view) {
      this.destroyTab(tab);
    }
    tab.internal = page;
    tab.url = internalUrl(page);
    tab.title = INTERNAL_TITLES[page] || 'Seite';
    tab.favicon = null;
    tab.loading = false;
    tab.canGoBack = false;
    tab.canGoForward = false;
    if (this.activeId === tab.id) {
      this.attachActiveView();
      this.win.webContents.focus();
    }
    this.emitState();
    this.opts.scheduleSessionSave?.();
  }

  openInternal(page) {
    if (!page) return;
    const current = this.activeTab;
    if (page === 'newtab') {
      this.createTab({ internal: 'newtab' });
      return;
    }
    if (current && current.internal === 'newtab') {
      this.openInternalInTab(current, page);
      return;
    }
    const existing = this.tabs.find((t) => t.internal === page);
    if (existing) {
      this.activateTab(existing);
      return;
    }
    this.createTab({ internal: page });
  }

  goBack() {
    const wc = this.activeTab && this.activeTab.view && this.activeTab.view.webContents;
    if (wc && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack();
  }

  goForward() {
    const wc = this.activeTab && this.activeTab.view && this.activeTab.view.webContents;
    if (wc && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward();
  }

  reload(ignoreCache = false) {
    const tab = this.activeTab;
    if (!tab) return;
    if (tab.internal) {
      this.send('browser:event', { type: 'reload-internal' });
      return;
    }
    if (!tab.view) return;
    if (ignoreCache) tab.view.webContents.reloadIgnoringCache();
    else tab.view.webContents.reload();
  }

  stop() {
    const tab = this.activeTab;
    if (tab && tab.view) tab.view.webContents.stop();
  }

  home() {
    const homepage = this.settings.homepage;
    if (!homepage || homepage === 'nick://newtab' || homepage === 'newtab') {
      this.openInternal('newtab');
      return;
    }
    this.navigateActive(homepage);
  }

  refreshNav(tab) {
    const wc = tab.view && tab.view.webContents;
    if (!wc) return;
    try {
      tab.canGoBack = wc.navigationHistory.canGoBack();
      tab.canGoForward = wc.navigationHistory.canGoForward();
    } catch {
      tab.canGoBack = false;
      tab.canGoForward = false;
    }
  }

  /* -------------------------------------------------------------- bookmarks */

  currentBookmark() {
    const tab = this.activeTab;
    if (!tab || tab.internal || !/^https?:/i.test(tab.url || '')) return null;
    return this.store.bookmarks.find((b) => b.url === tab.url) || null;
  }

  toggleBookmark() {
    const tab = this.activeTab;
    if (!tab || tab.internal || !/^https?:/i.test(tab.url || '')) {
      this.toast('Diese Seite kann nicht als Lesezeichen gespeichert werden.');
      return { bookmarked: false };
    }
    const existing = this.currentBookmark();
    if (existing) {
      this.store.removeBookmark(existing.id);
      this.toast('Lesezeichen entfernt');
      this.opts.broadcast?.();
      return { bookmarked: false };
    }
    this.store.addBookmark({ url: tab.url, title: tab.title });
    this.toast('Lesezeichen hinzugefügt');
    this.opts.broadcast?.();
    return { bookmarked: true };
  }

  /* ---------------------------------------------------------------- zoom */

  zoomBy(delta) {
    this.setZoomLevel(this.zoomLevel + delta);
  }

  resetZoom() {
    this.setZoomLevel(0);
  }

  setZoomLevel(level) {
    const clamped = Math.max(-3, Math.min(3, Math.round(level * 2) / 2));
    this.zoomLevel = clamped;
    const tab = this.activeTab;
    if (tab) {
      tab.zoomLevel = clamped;
      if (tab.view) tab.view.webContents.setZoomLevel(clamped);
    }
    this.toast(`Zoom: ${Math.round(Math.pow(1.2, clamped) * 100)} %`);
    this.emitState();
  }

  /* ---------------------------------------------------------------- find */

  find(text, forward = true, findNext = false) {
    const tab = this.activeTab;
    if (!tab || !tab.view) return;
    const wc = tab.view.webContents;
    if (!text) {
      wc.stopFindInPage('clearSelection');
      return;
    }
    this.findText = text;
    wc.findInPage(text, { forward, findNext });
  }

  stopFind() {
    const tab = this.activeTab;
    if (tab && tab.view) tab.view.webContents.stopFindInPage('clearSelection');
  }

  /* ------------------------------------------------------------- printing */

  printPage() {
    const tab = this.activeTab;
    if (tab && tab.view) tab.view.webContents.print({ printBackground: true });
    else this.toast('Drucken ist auf internen Seiten nicht verfügbar.');
  }

  async savePage() {
    const tab = this.activeTab;
    if (!tab || !tab.view) return;
    const name = (tab.title || 'Seite').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 80);
    const result = await dialog.showSaveDialog(this.win, {
      title: 'Seite speichern',
      defaultPath: path.join(app.getPath('downloads'), `${name}.html`),
      filters: [{ name: 'Webseite', extensions: ['html'] }]
    });
    if (result.canceled || !result.filePath) return;
    try {
      await tab.view.webContents.savePage(result.filePath, 'HTMLComplete');
      this.toast('Seite gespeichert');
    } catch {
      this.toast('Seite konnte nicht gespeichert werden.', 'error');
    }
  }

  toggleDevTools() {
    const tab = this.activeTab;
    if (!tab || !tab.view) return;
    const wc = tab.view.webContents;
    if (wc.isDevToolsOpened()) wc.closeDevTools();
    else wc.openDevTools({ mode: 'detach' });
  }

  /* ------------------------------------------------------------- shortcuts */

  handleShortcut(input) {
    const key = String(input.key || '').toLowerCase();
    const ctrl = input.control || input.meta;
    const shift = input.shift;

    if (ctrl && !input.alt) {
      if (key === 't') {
        if (shift) this.reopenClosedTab();
        else this.newTabPage();
        return true;
      }
      if (key === 'w') {
        this.closeTab(this.activeId);
        return true;
      }
      if (key === 'n') {
        this.opts.openWindow?.({ isPrivate: !!shift });
        return true;
      }
      if (key === 'l') {
        this.send('browser:event', { type: 'focus-address' });
        this.win.webContents.focus();
        return true;
      }
      if (key === 'r') {
        this.reload(!!shift);
        return true;
      }
      if (key === 'd') {
        this.toggleBookmark();
        return true;
      }
      if (key === 'h') {
        this.openInternal('history');
        return true;
      }
      if (key === 'j') {
        this.openInternal('downloads');
        return true;
      }
      if (key === ',') {
        this.openInternal('settings');
        return true;
      }
      if (key === 'f') {
        this.send('browser:event', { type: 'find-open' });
        return true;
      }
      if (key === 'p') {
        this.printPage();
        return true;
      }
      if (key === 's') {
        this.savePage();
        return true;
      }
      if (key === '=' || key === '+') {
        this.zoomBy(0.5);
        return true;
      }
      if (key === '-') {
        this.zoomBy(-0.5);
        return true;
      }
      if (key === '0') {
        this.resetZoom();
        return true;
      }
      if (key === 'tab' || key === 'pagedown') {
        this.cycleTab(shift ? -1 : 1);
        return true;
      }
      if (key === 'pageup') {
        this.cycleTab(-1);
        return true;
      }
      if (key === 'delete' && shift) {
        this.send('browser:event', { type: 'clear-data' });
        return true;
      }
      if (key === 'i' && shift) {
        this.toggleDevTools();
        return true;
      }
      if (key === 'f5') {
        this.reload(true);
        return true;
      }
    }

    if (key === 'f5') {
      this.reload(!!shift);
      return true;
    }
    if (key === 'f11') {
      this.win.setFullScreen(!this.win.isFullScreen());
      return true;
    }
    if (key === 'f12') {
      this.toggleDevTools();
      return true;
    }
    if (input.alt && key === 'arrowleft') {
      this.goBack();
      return true;
    }
    if (input.alt && key === 'arrowright') {
      this.goForward();
      return true;
    }
    if (key === 'escape') {
      if (this.activeTab && this.activeTab.loading) {
        this.stop();
        return true;
      }
      this.send('browser:event', { type: 'escape' });
      return false;
    }
    return false;
  }

  /* ----------------------------------------------------------- context menu */

  showContextMenu(tab, wc, params) {
    const template = [];

    if (params.linkURL) {
      template.push({
        label: 'Link in neuem Tab öffnen',
        click: () => this.createTab({ url: params.linkURL })
      });
      template.push({
        label: 'Link in privatem Fenster öffnen',
        click: () => this.opts.openWindow?.({ url: params.linkURL, isPrivate: true })
      });
      template.push({ type: 'separator' });
      template.push({
        label: 'Linkadresse kopieren',
        click: () => clipboard.writeText(params.linkURL)
      });
    }

    if (params.mediaType === 'image' && params.srcURL) {
      template.push({
        label: 'Bild in neuem Tab öffnen',
        click: () => this.createTab({ url: params.srcURL })
      });
      template.push({
        label: 'Bild speichern unter…',
        click: () => wc.downloadURL(params.srcURL)
      });
      template.push({
        label: 'Bildadresse kopieren',
        click: () => clipboard.writeText(params.srcURL)
      });
      template.push({ type: 'separator' });
    }

    if (params.isEditable) {
      template.push({ role: 'undo', label: 'Rückgängig' });
      template.push({ role: 'redo', label: 'Wiederholen' });
      template.push({ type: 'separator' });
      template.push({ role: 'cut', label: 'Ausschneiden' });
      template.push({ role: 'copy', label: 'Kopieren' });
      template.push({ role: 'paste', label: 'Einfügen' });
      template.push({ role: 'selectAll', label: 'Alles auswählen' });
    } else if (params.selectionText) {
      const snippet = params.selectionText.trim().slice(0, 28);
      template.push({ role: 'copy', label: 'Kopieren' });
      template.push({
        label: `Nach „${snippet}${params.selectionText.trim().length > 28 ? '…' : ''}“ suchen`,
        click: () => this.createTab({ url: searchUrl(params.selectionText, this.settings.searchEngine) })
      });
    }

    if (template.length) template.push({ type: 'separator' });

    template.push({
      label: 'Zurück',
      enabled: !!(tab && tab.canGoBack),
      click: () => this.goBack()
    });
    template.push({
      label: 'Vorwärts',
      enabled: !!(tab && tab.canGoForward),
      click: () => this.goForward()
    });
    template.push({ label: 'Neu laden', click: () => this.reload(false) });
    template.push({ type: 'separator' });
    template.push({
      label: 'Seitenquelltext anzeigen',
      enabled: !!(tab && tab.url && /^https?:/i.test(tab.url)),
      click: () => this.createTab({ url: 'view-source:' + tab.url })
    });
    template.push({ label: 'Seite speichern unter…', click: () => this.savePage() });
    template.push({ label: 'Drucken…', click: () => this.printPage() });
    template.push({ type: 'separator' });
    template.push({
      label: 'Untersuchen',
      click: () => wc.inspectElement(params.x, params.y)
    });

    Menu.buildFromTemplate(template).popup({ window: this.win });
  }

  /* ---------------------------------------------------------------- menus */

  newTabPage() {
    this.createTab({ internal: 'newtab' });
    this.send('browser:event', { type: 'focus-address' });
  }

  showAppMenu(msg) {
    const zoom = Math.round(Math.pow(1.2, this.zoomLevel) * 100);
    const hasPage = !!(this.activeTab && this.activeTab.view);
    const template = [
      { label: 'Neue Registerkarte', accelerator: 'CmdOrCtrl+T', click: () => this.newTabPage() },
      { label: 'Neues Fenster', accelerator: 'CmdOrCtrl+N', click: () => this.opts.openWindow?.({}) },
      { label: 'Neues privates Fenster', accelerator: 'CmdOrCtrl+Shift+N', click: () => this.opts.openWindow?.({ isPrivate: true }) },
      { type: 'separator' },
      { label: 'Verlauf', accelerator: 'CmdOrCtrl+H', click: () => this.openInternal('history') },
      { label: 'Lesezeichen', click: () => this.openInternal('bookmarks') },
      { label: 'Mein Homelab', click: () => this.openInternal('homelab') },
      { label: 'Downloads', accelerator: 'CmdOrCtrl+J', click: () => this.openInternal('downloads') },
      { type: 'separator' },
      { label: 'Vergrößern', click: () => this.zoomBy(0.5) },
      { label: 'Verkleinern', click: () => this.zoomBy(-0.5) },
      { label: `Zoom zurücksetzen (${zoom} %)`, enabled: this.zoomLevel !== 0, click: () => this.resetZoom() },
      { type: 'separator' },
      { label: 'Auf der Seite suchen…', accelerator: 'CmdOrCtrl+F', enabled: hasPage, click: () => this.send('browser:event', { type: 'find-open' }) },
      { label: 'Drucken…', accelerator: 'CmdOrCtrl+P', enabled: hasPage, click: () => this.printPage() },
      { label: 'Seite speichern unter…', accelerator: 'CmdOrCtrl+S', enabled: hasPage, click: () => this.savePage() },
      { label: 'Entwicklertools', accelerator: 'F12', enabled: hasPage, click: () => this.toggleDevTools() },
      { type: 'separator' },
      { label: 'Einstellungen', click: () => this.openInternal('settings') },
      { label: 'Browserdaten löschen…', accelerator: 'CmdOrCtrl+Shift+Delete', click: () => this.confirmClearData() },
      { type: 'separator' },
      { label: 'Beenden', click: () => app.quit() }
    ];
    Menu.buildFromTemplate(template).popup({ window: this.win, x: Math.round(msg.x || 0), y: Math.round(msg.y || 0) });
  }

  showSplitMenu(msg) {
    const pageCount = this.tabs.filter((tab) => !tab.internal && tab.url).length;
    const template = [
      { label: 'Ein Tab', type: 'radio', checked: this.snapLayout === 'single', click: () => this.setSnapLayout('single') },
      { type: 'separator' },
      ...Object.entries(SNAP_LAYOUTS).map(([key, layout]) => ({
        label: layout.label,
        type: 'radio',
        checked: this.snapLayout === key,
        enabled: pageCount >= layout.count,
        click: () => this.setSnapLayout(key)
      })),
      { type: 'separator' },
      { label: 'Hinweis: Tabs werden in ihrer Leisten-Reihenfolge angeordnet.', enabled: false }
    ];
    Menu.buildFromTemplate(template).popup({ window: this.win, x: Math.round(msg.x || 0), y: Math.round(msg.y || 0) });
  }

  showTabMenu(msg) {
    const tab = this.tabs.find((item) => item.id === Number(msg.id));
    if (!tab) return;
    Menu.buildFromTemplate([
      { label: tab.pinned ? 'Tab lösen' : 'Tab anheften', click: () => this.toggleTabPin(tab.id) },
      { type: 'separator' },
      { label: 'Neu laden', enabled: !tab.internal, click: () => this.reload(false) },
      { label: 'Tab duplizieren', click: () => this.duplicateTab(tab.id) },
      { type: 'separator' },
      { label: 'Snap-Layout beenden', enabled: this.snapLayout !== 'single', click: () => this.closeSplit() },
      { type: 'separator' },
      { label: 'Andere Tabs schließen', enabled: this.tabs.length > 1, click: () => this.closeOtherTabs(tab.id) },
      { label: 'Tab schließen', accelerator: 'CmdOrCtrl+W', enabled: !tab.pinned, click: () => this.closeTab(tab.id) }
    ]).popup({ window: this.win, x: Math.round(msg.x || 0), y: Math.round(msg.y || 0) });
  }

  showBookmarkMenu(msg) {
    const bookmark = this.store.bookmarks.find((item) => item.id === msg.id);
    if (!bookmark) return;
    Menu.buildFromTemplate([
      { label: 'In neuem Tab öffnen', click: () => this.createTab({ url: bookmark.url }) },
      { label: 'In privatem Fenster öffnen', click: () => this.opts.openWindow?.({ url: bookmark.url, isPrivate: true }) },
      { type: 'separator' },
      { label: 'Bearbeiten…', click: () => this.send('browser:event', { type: 'edit-bookmark', id: bookmark.id }) },
      {
        label: 'Entfernen',
        click: () => {
          this.store.removeBookmark(bookmark.id);
          this.opts.broadcast?.();
        }
      }
    ]).popup({ window: this.win, x: Math.round(msg.x || 0), y: Math.round(msg.y || 0) });
  }

  showSiteMenu(msg) {
    const tab = this.activeTab;
    if (!tab || tab.internal || !tab.url) {
      this.openInternal('settings');
      return;
    }
    let host = '';
    try {
      host = new URL(tab.url).hostname;
    } catch {
      host = tab.url;
    }
    const secure = /^https:/i.test(tab.url);
    Menu.buildFromTemplate([
      { label: host, enabled: false },
      { label: secure ? 'Verbindung ist sicher (HTTPS)' : 'Keine sichere Verbindung (HTTP)', enabled: false },
      { type: 'separator' },
      { label: 'Adresse kopieren', click: () => clipboard.writeText(tab.url) },
      { label: 'Website-Daten löschen…', click: () => this.confirmSiteData(host) },
      { type: 'separator' },
      { label: 'Einstellungen', click: () => this.openInternal('settings') }
    ]).popup({ window: this.win, x: Math.round(msg.x || 0), y: Math.round(msg.y || 0) });
  }

  confirmClearData() {
    const choice = dialog.showMessageBoxSync(this.win, {
      type: 'warning',
      buttons: ['Abbrechen', 'Alles löschen'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      title: 'Browserdaten löschen',
      message: 'Verlauf, Cookies und Cache löschen?',
      detail: 'Diese Aktion kann nicht rückgängig gemacht werden.'
    });
    if (choice === 1) this.clearData('all');
  }

  confirmSiteData(host) {
    const choice = dialog.showMessageBoxSync(this.win, {
      type: 'warning',
      buttons: ['Abbrechen', 'Löschen'],
      defaultId: 0,
      cancelId: 0,
      noLink: true,
      title: 'Website-Daten löschen',
      message: `Daten von ${host} löschen?`,
      detail: 'Cookies und lokaler Speicher dieser Website werden entfernt.'
    });
    if (choice === 1) this.handleAction('site-data-clear', {});
  }

  /* ---------------------------------------------------------------- actions */

  async handleAction(type, msg = {}) {
    switch (type) {
      case 'get-state':
        return this.getState();

      case 'app-info':
        return {
          version: app.getVersion(),
          electron: process.versions.electron,
          chrome: process.versions.chrome,
          node: process.versions.node,
          platform: process.platform
        };

      case 'tab-new':
        this.createTab({
          url: msg.url,
          internal: msg.url ? null : 'newtab',
          background: !!msg.background
        });
        if (!msg.url && !msg.background) this.send('browser:event', { type: 'focus-address' });
        return true;

      case 'tab-close':
        this.closeTab(msg.id);
        return true;

      case 'tab-select':
        this.activateTabById(msg.id);
        return true;

      case 'tab-move':
        this.moveTab(msg.id, msg.index);
        return true;

      case 'tab-pin-toggle':
        return this.toggleTabPin(msg.id);

      case 'split-drag-drop':
        return this.splitWithTab(msg.targetId, msg.sourceId, msg.side);

      case 'tab-duplicate':
        this.duplicateTab(msg.id);
        return true;

      case 'tab-close-others':
        this.closeOtherTabs(msg.id);
        return true;

      case 'tab-reopen':
        this.reopenClosedTab();
        return true;

      case 'tab-cycle':
        this.cycleTab(Number(msg.direction) || 1);
        return true;

      case 'show-split-menu':
        this.showSplitMenu(msg);
        return true;

      case 'split-close':
        this.closeSplit();
        return true;

      case 'focus-page': {
        const tab = this.activeTab;
        if (tab && tab.view) tab.view.webContents.focus();
        else this.win.webContents.focus();
        return true;
      }

      case 'navigate':
        this.navigateActive(msg.url);
        return true;

      case 'go-back':
        this.goBack();
        return true;

      case 'go-forward':
        this.goForward();
        return true;

      case 'reload':
        this.reload(!!msg.ignoreCache);
        return true;

      case 'stop':
        this.stop();
        return true;

      case 'home':
        this.home();
        return true;

      case 'open-internal':
        this.openInternal(msg.page);
        return true;

      case 'bookmark-toggle':
        return this.toggleBookmark();

      case 'bookmark-add': {
        const bookmark = this.store.addBookmark({ url: msg.url, title: msg.title });
        this.opts.broadcast?.();
        return bookmark;
      }

      case 'bookmark-update':
        this.store.updateBookmark(msg.id, { title: msg.title, url: msg.url });
        this.opts.broadcast?.();
        return true;

      case 'bookmark-remove':
        this.store.removeBookmark(msg.id);
        this.opts.broadcast?.();
        return true;

      case 'bookmarks-list':
        return this.store.bookmarks;

      case 'history-list':
        return this.store.history;

      case 'history-remove':
        this.store.removeHistory(msg.time);
        this.opts.broadcast?.();
        return true;

      case 'history-clear':
        this.store.clearHistory();
        this.opts.broadcast?.();
        return true;

      case 'settings-set':
        this.store.setSettings(msg.patch);
        this.opts.broadcast?.();
        return this.store.settings;

      case 'extensions-list':
        return this.opts.getExtensions ? this.opts.getExtensions() : [];

      case 'extension-open':
        return this.opts.openExtension ? this.opts.openExtension(msg.id) : { ok: false, error: 'Erweiterungen sind in diesem Fenster nicht verfügbar.' };

      case 'extension-options':
        return this.opts.openExtensionOptions ? this.opts.openExtensionOptions(msg.id) : { ok: false, error: 'Erweiterungen sind in diesem Fenster nicht verfügbar.' };

      case 'extension-pin':
        return this.opts.setExtensionPinned ? this.opts.setExtensionPinned(msg.id, !!msg.pinned) : { ok: false, error: 'Erweiterungen sind in diesem Fenster nicht verfügbar.' };

      case 'extension-add':
        return this.opts.addExtension ? this.opts.addExtension() : { ok: false, error: 'Erweiterungen sind in diesem Fenster nicht verfügbar.' };

      case 'extension-import-chrome':
        return this.opts.importChromeExtensions ? this.opts.importChromeExtensions() : { ok: false, error: 'Chrome-Erweiterungsimport ist nicht verfügbar.' };

      case 'extension-toggle':
        return this.opts.setExtensionEnabled ? this.opts.setExtensionEnabled(msg.id, !!msg.enabled) : { ok: false, error: 'Erweiterungen sind in diesem Fenster nicht verfügbar.' };

      case 'extension-remove':
        return this.opts.removeExtension ? this.opts.removeExtension(msg.id) : false;

      case 'passwords-list':
        return this.opts.listPasswords ? this.opts.listPasswords() : { entries: [], error: 'Passwortspeicher ist nicht verfügbar.' };

      case 'passwords-for-active-site': {
        if (this.isPrivate) return { entries: [], error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' };
        let origin = '';
        try { origin = new URL(this.activeTab?.view?.webContents?.getURL() || '').origin; } catch { /* internal or invalid URL */ }
        if (!origin || origin === 'null') return { entries: [], error: 'Auf dieser Seite können keine Passwörter verwendet werden.' };
        return this.opts.passwordsForOrigin ? this.opts.passwordsForOrigin(origin) : { entries: [], error: 'Passwortspeicher ist nicht verfügbar.' };
      }

      case 'password-import':
        return this.isPrivate ? { ok: false, error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : this.opts.importPasswords ? this.opts.importPasswords() : { ok: false, error: 'Passwortspeicher ist nicht verfügbar.' };

      case 'password-delete':
        return this.isPrivate ? { ok: false, error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : this.opts.deletePassword ? this.opts.deletePassword(msg.id) : { ok: false, error: 'Passwortspeicher ist nicht verfügbar.' };

      case 'password-copy':
        return this.isPrivate ? { ok: false, error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : this.opts.copyPassword ? this.opts.copyPassword(msg.id) : { ok: false, error: 'Passwortspeicher ist nicht verfügbar.' };

      case 'password-fill':
        return this.isPrivate ? { ok: false, error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : this.opts.fillPassword ? this.opts.fillPassword(this.activeTab, msg.id) : { ok: false, error: 'Passwortspeicher ist nicht verfügbar.' };

      case 'clear-data':
        await this.clearData(msg.what);
        return true;

      case 'site-data-clear': {
        const tab = this.activeTab;
        if (tab && tab.url) {
          try {
            const origin = new URL(tab.url).origin;
            await this.session.clearStorageData({
              origin,
              storages: ['cookies', 'localstorage', 'indexdb', 'websql', 'serviceworkers', 'cachestorage']
            });
            this.toast('Website-Daten gelöscht');
            if (tab.view) tab.view.webContents.reload();
          } catch {
            this.toast('Daten konnten nicht gelöscht werden.', 'error');
          }
        }
        return true;
      }

      case 'download-action':
        this.downloads?.action(msg.op, msg.id);
        return true;

      case 'downloads-list':
        return this.downloads ? this.downloads.getList() : [];

      case 'downloads-folder':
        this.downloads?.openFolder();
        return true;

      case 'find':
        this.find(msg.text, msg.forward !== false, !!msg.findNext);
        return true;

      case 'find-stop':
        this.stopFind();
        return true;

      case 'zoom':
        if (msg.reset) this.resetZoom();
        else this.zoomBy(Number(msg.delta) || 0.5);
        return true;

      case 'set-chrome-height':
        this.chromeHeight = Math.max(0, Number(msg.height) || DEFAULT_CHROME_HEIGHT);
        this.footerHeight = Math.max(0, Number(msg.footer) || 0);
        this.layout();
        return true;

      case 'print':
        this.printPage();
        return true;

      case 'save-page':
        await this.savePage();
        return true;

      case 'devtools':
        this.toggleDevTools();
        return true;

      case 'show-app-menu':
        this.showAppMenu(msg);
        return true;

      case 'show-tab-menu':
        this.showTabMenu(msg);
        return true;

      case 'show-bookmark-menu':
        this.showBookmarkMenu(msg);
        return true;

      case 'show-site-menu':
        this.showSiteMenu(msg);
        return true;

      case 'new-window':
        this.opts.openWindow?.({ url: msg.url });
        return true;

      case 'new-private-window':
        this.opts.openWindow?.({ url: msg.url, isPrivate: true });
        return true;

      case 'open-external':
        if (msg.url) shell.openExternal(msg.url);
        return true;

      case 'copy-url': {
        const tab = this.activeTab;
        if (tab) clipboard.writeText(tab.url);
        return true;
      }

      case 'quit':
        app.quit();
        return true;

      default:
        return null;
    }
  }

  async clearData(what) {
    const storages = ['cookies', 'localstorage', 'indexdb', 'websql', 'serviceworkers', 'cachestorage'];
    if (what === 'history' || what === 'all') {
      this.store.clearHistory();
      this.opts.broadcast?.();
      this.send('browser:event', { type: 'history-changed' });
    }
    if (what === 'cookies' || what === 'all') {
      await this.session.clearStorageData({ storages });
    }
    if (what === 'cache' || what === 'all') {
      await this.session.clearCache();
    }
    this.toast(
      what === 'history'
        ? 'Verlauf gelöscht'
        : what === 'cookies'
          ? 'Cookies und Website-Daten gelöscht'
          : what === 'cache'
            ? 'Cache geleert'
            : 'Browserdaten gelöscht'
    );
    this.send('browser:event', { type: 'data-cleared', what });
  }

  /* --------------------------------------------------------------- cleanup */

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    if (this.memorySaverTimer) clearInterval(this.memorySaverTimer);
    for (const tab of this.tabs) {
      if (tab.view) {
        try {
          tab.view.webContents.close();
        } catch {
          /* ignore */
        }
        tab.view = null;
      }
    }
    this.tabs = [];
    this.currentView = null;
  }
}

module.exports = { BrowserController, PERMISSION_LABELS };
