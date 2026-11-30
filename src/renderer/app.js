'use strict';

(() => {
  const api = window.nick;
  if (!api) {
    document.body.innerHTML =
      '<div style="padding:40px;font:14px system-ui">Die Browser-Schnittstelle konnte nicht geladen werden.</div>';
    return;
  }

  /* --------------------------------------------------------------- helpers */

  const $ = (id) => document.getElementById(id);

  const ICONS = {
    plus: '<path d="M5 12h14M12 5v14"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    'arrow-left': '<path d="M19 12H5M12 19l-7-7 7-7"/>',
    'arrow-right': '<path d="M5 12h14M12 5l7 7-7 7"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
    home: '<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
    star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14 2 9.27l6.91-1.01z"/>',
    'star-filled': '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87L18.18 22 12 18.56 5.82 22 7 14.14 2 9.27l6.91-1.01z"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>',
    dots: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    history: '<path d="M3 3v5h5"/><path d="M3.05 13A9 9 0 1 0 6 5.3L3 8"/><path d="M12 7v5l4 2"/>',
    bookmark: '<path d="M19 21l-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
    settings:
      '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/>',
    external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6"/><path d="M10 14 21 3"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    volume: '<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/>',
    mask: '<path d="M2 11h20"/><path d="M4 11l2-5h12l2 5"/><circle cx="7" cy="16" r="3"/><circle cx="17" cy="16" r="3"/><path d="M10 16h4"/>',
    print: '<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    puzzle: '<path d="M19 13h-2a2 2 0 1 0-4 0v2H9v-4H7a2 2 0 1 1 0-4h2V3h4v2a2 2 0 1 0 4 0V3h2z"/><path d="M19 13v6H9v-4H7a2 2 0 1 1 0-4h2"/>',
    'chevron-up': '<path d="m18 15-6-6-6 6"/>',
    'chevron-down': '<path d="m6 9 6 6 6-6"/>',
    pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
    play: '<path d="m6 3 14 9-14 9z"/>',
    pin: '<path d="m16 3 5 5-4 1-4 4v5l-2 2-2-7-7-2 2-2h5l4-4z"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    key: '<circle cx="8" cy="15" r="5"/><path d="m11.5 11.5 9-9M17 6l2 2M14 9l2 2"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    power: '<path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><path d="M12 2v10"/>',
    'zoom-in': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M11 8v6M8 11h6"/>',
    'zoom-out': '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3M8 11h6"/>',
    split: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
    server: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M11 6.5h6M11 17.5h6"/>',
    split: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16"/>',
    server: '<rect x="3" y="3" width="18" height="7" rx="2"/><rect x="3" y="14" width="18" height="7" rx="2"/><path d="M7 6.5h.01M7 17.5h.01M11 6.5h6M11 17.5h6"/>'
  };

  function icon(name, size = 18) {
    const fill = name === 'star-filled' ? 'currentColor' : 'none';
    return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }

  function colorFor(text) {
    let hash = 0;
    const str = String(text || '');
    for (let i = 0; i < str.length; i += 1) hash = (hash * 31 + str.charCodeAt(i)) % 360;
    return `linear-gradient(135deg, hsl(${hash} 68% 54%), hsl(${(hash + 38) % 360} 68% 44%))`;
  }

  function hostOf(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return '';
    }
  }

  function letterAvatar(url, small = false) {
    const host = hostOf(url);
    const letter = (host || '?').charAt(0).toUpperCase();
    return `<span class="favicon${small ? ' small' : ''}" style="background:${colorFor(url || host)}">${escapeHtml(letter)}</span>`;
  }

  function formatBytes(bytes) {
    const value = Number(bytes) || 0;
    if (value < 1024) return `${value} B`;
    const units = ['KB', 'MB', 'GB', 'TB'];
    let size = value / 1024;
    let index = 0;
    while (size >= 1024 && index < units.length - 1) {
      size /= 1024;
      index += 1;
    }
    return `${size.toFixed(size >= 10 ? 0 : 1)} ${units[index]}`;
  }

  function timeString(date = new Date()) {
    return date.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  }

  function greeting() {
    const hour = new Date().getHours();
    if (hour < 5) return 'Gute Nacht';
    if (hour < 11) return 'Guten Morgen';
    if (hour < 18) return 'Hallo';
    return 'Guten Abend';
  }

  function normalizeUrl(input) {
    const raw = String(input || '').trim();
    if (!raw) return null;
    if (/^(https?|nick):\/\//i.test(raw)) return raw;
    if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(raw)) return 'https://' + raw;
    return null;
  }

  /* ----------------------------------------------------------------- state */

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
    homelabBaseUrl: '',
    homelabServices: [],
    homelabLayout: 'portrait',
    homelabSide: 'right'
  };

  const INTERNAL_COLORS = {
    newtab: 'linear-gradient(135deg,#6366f1,#22d3ee)',
    history: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
    bookmarks: 'linear-gradient(135deg,#f59e0b,#ef4444)',
    downloads: 'linear-gradient(135deg,#10b981,#22d3ee)',
    settings: 'linear-gradient(135deg,#64748b,#94a3b8)',
    homelab: 'linear-gradient(135deg,#06b6d4,#6366f1)'
  };

  const INTERNAL_ICONS = {
    newtab: 'globe',
    history: 'history',
    bookmarks: 'bookmark',
    downloads: 'download',
    settings: 'settings',
    homelab: 'server'
  };

  const INTERNAL_TITLES = {
    newtab: 'Neuer Tab',
    history: 'Verlauf',
    bookmarks: 'Lesezeichen',
    downloads: 'Downloads',
    settings: 'Einstellungen',
    homelab: 'Mein Homelab'
  };

  const INTERNAL_ALIASES = {
    newtab: 'newtab',
    history: 'verlauf',
    bookmarks: 'lesezeichen',
    downloads: 'downloads',
    settings: 'einstellungen',
    homelab: 'homelab'
  };

  const DEFAULT_QUICK_LINKS = [
    { name: 'Google', url: 'https://www.google.com' },
    { name: 'YouTube', url: 'https://www.youtube.com' },
    { name: 'Wikipedia', url: 'https://de.wikipedia.org' },
    { name: 'GitHub', url: 'https://github.com' },
    { name: 'Reddit', url: 'https://www.reddit.com' },
    { name: 'Amazon', url: 'https://www.amazon.de' },
    { name: 'Netflix', url: 'https://www.netflix.com' },
    { name: 'Twitch', url: 'https://www.twitch.tv' }
  ];

  const state = {
    tabs: [],
    activeId: null,
    snapLayout: 'single',
    snapTabIds: [],
    activePaneIndex: 0,
    extensions: [],
    settings: { ...DEFAULT_SETTINGS },
    bookmarks: [],
    downloads: [],
    blocked: 0,
    isPrivate: false,
    zoom: 100,
    url: '',
    title: '',
    internal: null,
    loading: false,
    canGoBack: false,
    canGoForward: false,
    version: '1.0.0',
    searchEngines: [],
    info: null,
    update: {
      status: 'loading',
      message: 'Update-Status wird geladen.',
      version: null,
      percent: 0
    }
  };

  const ui = {
    addressFocused: false,
    suggestionsOpen: false,
    sugItems: [],
    sugIndex: -1,
    internalPage: null,
    historyCache: null,
    findOpen: false,
    findTimer: null,
    statusTimer: null,
    hoverUrl: '',
    toastUntil: 0,
    dragTabId: null,
    lastChrome: -1,
    lastFooter: -1,
    heightFrame: null,
    pageToken: 0,
    bookmarkModalOpen: false,
    settingsCategory: 'general',
    extensionMenuOpen: false
  };

  let els = {};

  /* ------------------------------------------------------------- bootstrap */

  function init() {
    els = {
      chrome: $('chrome'),
      footer: $('footer'),
      tabs: $('tabs'),
      newTab: $('btn-new-tab'),
      brand: $('brand'),
      privatePill: $('private-pill'),
      back: $('btn-back'),
      forward: $('btn-forward'),
      reload: $('btn-reload'),
      home: $('btn-home'),
      address: $('address'),
      addressInput: $('address-input'),
      siteIcon: $('site-icon'),
      bookmark: $('btn-bookmark'),
      extensionControls: $('extension-controls'),
      extensionPinned: $('extension-pinned'),
      extensionMenuButton: $('extension-menu-button'),
      extensionMenu: $('extension-menu'),
      passwords: $('btn-passwords'),
      downloads: $('btn-downloads'),
      layout: $('btn-layout'),
      dlBadge: $('dl-badge'),
      menu: $('btn-menu'),
      bookmarksbar: $('bookmarksbar'),
      suggestions: $('suggestions'),
      progress: $('progress'),
      internal: $('internal'),
      findbar: $('findbar'),
      findInput: $('find-input'),
      findCount: $('find-count'),
      findPrev: $('find-prev'),
      findNext: $('find-next'),
      findClose: $('find-close'),
      statusText: $('status-text'),
      statusBlocked: $('status-blocked'),
      blockedIcon: $('blocked-icon'),
      blockedCount: $('blocked-count'),
      statusZoom: $('status-zoom'),
      statusDownload: $('status-download'),
      modalRoot: $('modal-root')
    };

    els.newTab.innerHTML = icon('plus', 18);
    els.back.innerHTML = icon('arrow-left', 18);
    els.forward.innerHTML = icon('arrow-right', 18);
    els.reload.innerHTML = icon('refresh', 18);
    els.home.innerHTML = icon('home', 18);
    els.bookmark.innerHTML = icon('star', 17);
    els.passwords.innerHTML = icon('key', 17);
    els.layout.innerHTML = icon('split', 18);
    els.menu.innerHTML = icon('dots', 18);
    els.downloads.insertAdjacentHTML('afterbegin', icon('download', 18));
    els.findPrev.innerHTML = icon('chevron-up', 16);
    els.findNext.innerHTML = icon('chevron-down', 16);
    els.findClose.innerHTML = icon('x', 16);
    $('find-icon').innerHTML = icon('search', 15);
    els.blockedIcon.innerHTML = icon('shield', 12);

    bindStaticEvents();
    bindPageEvents();

    api.onState(applyState);
    api.onEvent(handleEvent);

    const observer = new ResizeObserver(() => scheduleHeightReport());
    observer.observe(els.chrome);
    observer.observe(els.footer);

    api.action('get-state').then(applyState);
    api.action('app-info').then((info) => {
      if (info) {
        state.info = info;
        updateAbout();
      }
    });
    api.action('update-status').then((update) => {
      if (update) {
        state.update = update;
        updateAbout();
      }
    });

    setInterval(tickClock, 60000);
    scheduleHeightReport();
  }

  function applyState(next) {
    if (!next) return;
    const previousActive = state.activeId;
    const previousSettings = state.settings;

    state.tabs = Array.isArray(next.tabs) ? next.tabs : [];
    state.activeId = next.activeId;
    state.splitTabId = next.splitTabId || null;
    state.snapLayout = next.snapLayout || 'single';
    state.snapTabIds = Array.isArray(next.snapTabIds) ? next.snapTabIds : [];
    state.activePaneIndex = Number(next.activePaneIndex) || 0;
    state.extensions = Array.isArray(next.extensions) ? next.extensions : [];
    state.settings = { ...DEFAULT_SETTINGS, ...(next.settings || {}) };
    state.bookmarks = Array.isArray(next.bookmarks) ? next.bookmarks : [];
    state.downloads = Array.isArray(next.downloads) ? next.downloads : [];
    state.blocked = Number(next.blocked) || 0;
    state.isPrivate = !!next.isPrivate;
    state.zoom = Number(next.zoom) || 100;
    state.url = next.url || '';
    state.title = next.title || '';
    state.internal = next.internal || null;
    state.loading = !!next.loading;
    state.canGoBack = !!next.canGoBack;
    state.canGoForward = !!next.canGoForward;
    state.version = next.version || state.version;
    state.searchEngines = Array.isArray(next.searchEngines) ? next.searchEngines : state.searchEngines;

    if (previousActive !== state.activeId) {
      closeFind(true);
      hideSuggestions();
    }

    if (previousSettings && previousSettings.theme !== state.settings.theme) {
      document.body.dataset.theme = resolveTheme();
    }

    render();
  }

  function resolveTheme() {
    if (state.settings.theme === 'system') {
      return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    }
    return state.settings.theme === 'light' ? 'light' : 'dark';
  }

  function activeTab() {
    return state.tabs.find((tab) => tab.id === state.activeId) || null;
  }

  function render() {
    document.body.dataset.theme = resolveTheme();
    document.body.classList.toggle('private', state.isPrivate);
    els.privatePill.classList.toggle('hidden', !state.isPrivate);
    renderTabs();
    renderToolbar();
    renderBookmarksBar();
    renderInternal();
    renderStatus();
  }

  /* ------------------------------------------------------------------ tabs */

  function faviconHTML(tab) {
    if (tab.internal) {
      return `<span class="favicon" style="background:${INTERNAL_COLORS[tab.internal] || INTERNAL_COLORS.newtab}">${icon(INTERNAL_ICONS[tab.internal] || 'globe', 11)}</span>`;
    }
    if (tab.favicon) {
      return `<img src="${escapeAttr(tab.favicon)}" alt="" draggable="false">`;
    }
    return letterAvatar(tab.url);
  }

  function renderTabs() {
    const seen = new Set();

    state.tabs.forEach((tab, index) => {
      seen.add(tab.id);
      let el = els.tabs.querySelector(`.tab[data-id="${tab.id}"]`);
      if (!el) {
        el = document.createElement('div');
        el.className = 'tab';
        el.dataset.id = String(tab.id);
        el.draggable = true;
        el.innerHTML = `<span class="tab-fav"></span><span class="tab-label"></span><span class="tab-audio"></span><button class="tab-pin" title="Tab anheften" aria-label="Tab anheften">${icon('pin', 12)}</button><button class="tab-close" title="Tab schließen">${icon('x', 13)}</button>`;

        el.addEventListener('click', (event) => {
          if (event.target.closest('.tab-close')) return;
          api.action('tab-select', { id: tab.id });
        });
        el.addEventListener('auxclick', (event) => {
          if (event.button === 1) api.action('tab-close', { id: tab.id });
        });
        el.querySelector('.tab-close').addEventListener('click', (event) => {
          event.stopPropagation();
          api.action('tab-close', { id: tab.id });
        });
        el.querySelector('.tab-pin').addEventListener('click', (event) => {
          event.stopPropagation();
          api.action('tab-pin-toggle', { id: tab.id });
        });
        el.addEventListener('contextmenu', (event) => {
          event.preventDefault();
          showTabMenu(event, tab.id);
        });
        el.addEventListener('dragstart', (event) => {
          ui.dragTabId = tab.id;
          el.classList.add('dragging');
          try {
            event.dataTransfer.effectAllowed = 'move';
            event.dataTransfer.setData('text/plain', String(tab.id));
          } catch {
            /* ignore */
          }
        });
        el.addEventListener('dragover', (event) => {
          if (ui.dragTabId == null || Number(el.dataset.id) === Number(ui.dragTabId)) return;
          event.preventDefault();
          event.stopPropagation();
          const rect = el.getBoundingClientRect();
          const side = event.clientX < rect.left + rect.width / 2 ? 'left' : 'right';
          el.classList.toggle('drop-target-left', side === 'left');
          el.classList.toggle('drop-target-right', side === 'right');
          if (event.dataTransfer) event.dataTransfer.dropEffect = 'link';
        });
        el.addEventListener('dragleave', () => el.classList.remove('drop-target-left', 'drop-target-right'));
        el.addEventListener('drop', (event) => {
          if (ui.dragTabId == null || Number(el.dataset.id) === Number(ui.dragTabId)) return;
          event.preventDefault();
          event.stopPropagation();
          const rect = el.getBoundingClientRect();
          const side = event.clientX < rect.left + rect.width / 2 ? 'left' : 'right';
          api.action('split-drag-drop', { sourceId: ui.dragTabId, targetId: Number(el.dataset.id), side });
          el.classList.remove('drop-target-left', 'drop-target-right');
          ui.dragTabId = null;
        });
        el.addEventListener('dragend', () => {
          el.classList.remove('dragging');
          ui.dragTabId = null;
        });
      }

      el.classList.toggle('active', tab.id === state.activeId);
      el.classList.toggle('loading', !!tab.loading);
      el.classList.toggle('pinned', !!tab.pinned);
      el.classList.toggle('sleeping', !!tab.sleeping);
      const pinButton = el.querySelector('.tab-pin');
      pinButton.title = tab.pinned ? 'Tab lösen' : 'Tab anheften';
      pinButton.classList.toggle('active', !!tab.pinned);
      el.querySelector('.tab-close').disabled = !!tab.pinned;

      const label = el.querySelector('.tab-label');
      const title = tab.title || 'Neuer Tab';
      if (label.textContent !== title) label.textContent = title;
      el.title = tab.sleeping ? `${title}\nTab schläft – beim Anklicken wird die Seite neu geladen.` : tab.url ? `${title}\n${tab.url}` : title;

      const fav = el.querySelector('.tab-fav');
      const favKey = tab.internal ? `i:${tab.internal}` : tab.favicon ? `f:${tab.favicon}` : `l:${tab.url}`;
      if (fav.dataset.key !== favKey) {
        fav.dataset.key = favKey;
        fav.innerHTML = faviconHTML(tab);
        const img = fav.querySelector('img');
        if (img) {
          img.addEventListener('error', () => {
            fav.innerHTML = letterAvatar(tab.url);
            fav.dataset.key = '';
          });
        }
      }

      const audio = el.querySelector('.tab-audio');
      const audioKey = tab.audible ? '1' : '0';
      if (audio.dataset.key !== audioKey) {
        audio.dataset.key = audioKey;
        audio.innerHTML = tab.audible ? icon('volume', 12) : '';
      }

      const current = els.tabs.children[index];
      if (current !== el) els.tabs.insertBefore(el, current || null);
    });

    for (const el of [...els.tabs.children]) {
      if (!seen.has(Number(el.dataset.id))) el.remove();
    }
  }

  function showTabMenu(event, id) {
    api.action('show-tab-menu', { id, x: Math.round(event.clientX), y: Math.round(event.clientY) });
  }

  /* --------------------------------------------------------------- toolbar */

  function displayUrl(tab) {
    if (!tab) return '';
    if (tab.internal === 'newtab') return '';
    if (tab.internal) return `nick://${INTERNAL_ALIASES[tab.internal] || tab.internal}`;
    return tab.url || '';
  }

  function siteIconName(tab) {
    if (!tab) return 'globe';
    if (tab.internal) return INTERNAL_ICONS[tab.internal] || 'globe';
    if (/^https:/i.test(tab.url || '')) return 'lock';
    return 'globe';
  }

  function isBookmarked() {
    const tab = activeTab();
    return !!(tab && tab.url && state.bookmarks.some((b) => b.url === tab.url));
  }

  function renderToolbar() {
    const tab = activeTab();
    els.passwords.classList.toggle('hidden', state.isPrivate);
    els.passwords.disabled = state.isPrivate || !tab || !!tab.internal || !/^https?:/i.test(tab.url || '');
    els.back.disabled = !state.canGoBack;
    els.forward.disabled = !state.canGoForward;
    els.reload.innerHTML = icon(state.loading ? 'x' : 'refresh', 18);
    els.reload.title = state.loading ? 'Laden stoppen (Esc)' : 'Neu laden (Strg+R)';
    els.progress.classList.toggle('loading', !!state.loading);

    if (!ui.addressFocused) {
      els.addressInput.value = displayUrl(tab);
    }

    els.siteIcon.innerHTML = icon(siteIconName(tab), 16);
    els.siteIcon.classList.toggle('insecure', !!tab && !tab.internal && !/^https:/i.test(tab.url || ''));
    els.bookmark.innerHTML = icon(isBookmarked() ? 'star-filled' : 'star', 17);
    els.bookmark.classList.toggle('active', isBookmarked());

    renderExtensionToolbar();
    const activeDownloads = state.downloads.filter((d) => d.state === 'progressing').length;
    els.dlBadge.textContent = String(activeDownloads);
    els.dlBadge.classList.toggle('hidden', activeDownloads === 0);
  }

  function renderExtensionToolbar() {
    if (state.isPrivate) {
      els.extensionControls.classList.add('hidden');
      els.extensionMenu.classList.add('hidden');
      return;
    }
    const extensions = state.extensions.filter((item) => item.loaded);
    const pinned = extensions.filter((item) => item.pinned);
    els.extensionControls.classList.toggle('hidden', extensions.length === 0);
    const visual = (item) => item.iconDataUrl ? `<img src="${escapeAttr(item.iconDataUrl)}" alt="">` : icon('puzzle', 16);
    els.extensionPinned.innerHTML = pinned.map((item) => {
      const title = item.hasPopup ? `${item.name} – Pop-up öffnen` : `${item.name} – Erweiterungsoptionen oder Funktionen anzeigen`;
      return `<button class="extension-icon" type="button" data-extension-open="${escapeAttr(item.id)}" title="${escapeAttr(title)}" aria-label="${escapeAttr(title)}">${visual(item)}</button>`;
    }).join('');
    els.extensionMenuButton.innerHTML = `${icon('puzzle', 16)}${icon('chevron-down', 12)}`;
    els.extensionMenuButton.setAttribute('aria-expanded', String(ui.extensionMenuOpen));
    els.extensionMenu.classList.toggle('hidden', !ui.extensionMenuOpen);
    els.extensionMenu.innerHTML = extensions.length ? extensions.map((item) => {
      const description = item.hasPopup ? 'Pop-up öffnen' : item.hasOptions ? 'Optionen öffnen' : 'Kein statisches Pop-up';
      const pinLabel = item.pinned ? 'Von der Symbolleiste lösen' : 'An Symbolleiste anheften';
      return `<div class="extension-menu-row" role="none"><button class="extension-menu-launch" type="button" role="menuitem" data-extension-open="${escapeAttr(item.id)}" title="${escapeAttr(description)}">${visual(item)}<span class="extension-menu-label"><b>${escapeHtml(item.name)}</b><small>${escapeHtml(description)}</small></span></button><button class="extension-pin${item.pinned ? ' active' : ''}" type="button" role="menuitemcheckbox" data-extension-pin="${escapeAttr(item.id)}" aria-checked="${String(item.pinned)}" aria-label="${escapeAttr(pinLabel)}" aria-pressed="${String(item.pinned)}" title="${escapeAttr(pinLabel)}">${icon('pin', 15)}</button></div>`;
    }).join('') : '<div class="extension-menu-empty">Noch keine aktiven Erweiterungen. Füge sie in den Einstellungen hinzu.</div>';
  }
  /* ------------------------------------------------------------- bookmarks */

  function renderBookmarksBar() {
    if (ui.suggestionsOpen) {
      els.bookmarksbar.classList.add('hidden');
      return;
    }
    if (!state.settings.showBookmarksBar) {
      els.bookmarksbar.classList.add('hidden');
      els.bookmarksbar.innerHTML = '';
      return;
    }
    els.bookmarksbar.classList.remove('hidden');

    if (!state.bookmarks.length) {
      els.bookmarksbar.innerHTML = `<div class="bm-empty">${icon('bookmark', 13)}<span>Noch keine Lesezeichen – klicke auf den Stern in der Adressleiste.</span></div>`;
      return;
    }

    const chips = state.bookmarks
      .slice(0, 28)
      .map(
        (bookmark) => `<button class="bm-chip" data-bookmark="${escapeAttr(bookmark.id)}" data-url="${escapeAttr(bookmark.url)}" title="${escapeAttr(bookmark.title)}">${letterAvatar(bookmark.url, true)}<span>${escapeHtml(bookmark.title)}</span></button>`
      )
      .join('');

    els.bookmarksbar.innerHTML = `${chips}<button class="icon-btn tiny bm-add" data-act="bookmark-new" title="Lesezeichen verwalten">${icon('plus', 14)}</button>`;
  }

  /* ------------------------------------------------------------ suggestions */

  function engineLabel(key) {
    const engine = state.searchEngines.find((item) => item.key === key);
    return engine ? engine.name : 'Suche';
  }

  function getHistoryCache() {
    if (ui.historyCache) return Promise.resolve(ui.historyCache);
    return api.action('history-list').then((list) => {
      ui.historyCache = Array.isArray(list) ? list : [];
      return ui.historyCache;
    });
  }

  function buildSuggestions() {
    const query = els.addressInput.value.trim();
    if (!query) {
      hideSuggestions();
      return;
    }

    const items = [];
    const lower = query.toLowerCase();
    const looksLikeUrl = /^https?:\/\//i.test(query) || (!/\s/.test(query) && /^[\w-]+(\.[\w-]+)+/.test(query));

    if (looksLikeUrl) {
      items.push({ kind: 'url', icon: 'globe', title: query, sub: 'Webseite öffnen', url: query });
    }
    items.push({
      kind: 'search',
      icon: 'search',
      title: `„${query}“ suchen`,
      sub: engineLabel(state.settings.searchEngine),
      url: query
    });

    getHistoryCache().then((history) => {
      if (els.addressInput.value.trim() !== query) return;
      const seen = new Set(items.map((item) => item.url));
      for (const entry of [...state.bookmarks, ...history]) {
        if (items.length >= 8) break;
        if (!entry || !entry.url || seen.has(entry.url)) continue;
        if ((entry.title || '').toLowerCase().includes(lower) || entry.url.toLowerCase().includes(lower)) {
          seen.add(entry.url);
          items.push({
            kind: entry.id ? 'bookmark' : 'history',
            icon: entry.id ? 'bookmark' : 'clock',
            title: entry.title || entry.url,
            sub: entry.url,
            url: entry.url
          });
        }
      }

      for (const key of ['history', 'bookmarks', 'downloads', 'settings', 'homelab']) {
        const title = INTERNAL_TITLES[key];
        if (title.toLowerCase().includes(lower)) {
          items.push({ kind: 'internal', icon: INTERNAL_ICONS[key], title, sub: `nick://${INTERNAL_ALIASES[key]}`, page: key });
        }
      }

      ui.sugItems = items.slice(0, 10);
      ui.sugIndex = -1;
      renderSuggestions();
    });
  }

  function renderSuggestions() {
    if (!ui.sugItems.length) {
      hideSuggestions();
      return;
    }
    const kindLabels = { url: 'Webseite', search: 'Suchen', history: 'Verlauf', bookmark: 'Lesezeichen', internal: 'Seite' };
    const visibleIndex = ui.sugIndex >= 0 ? ui.sugIndex : 0;
    const visibleItem = ui.sugItems[visibleIndex];
    els.suggestions.innerHTML = [visibleItem]
      .map(
        (item, index) => `<div class="sug-item active" data-sug="${visibleIndex}">
          <span class="sug-icon">${icon(item.icon, 15)}</span>
          <div class="sug-text"><span class="sug-title">${escapeHtml(item.title)}</span><span class="sug-sub">${escapeHtml(item.sub || '')}</span></div>
          <span class="sug-kind">${kindLabels[item.kind] || ''} · ${visibleIndex + 1}/${ui.sugItems.length}</span>
        </div>`
      )
      .join('');
    els.suggestions.classList.add('open');
    ui.suggestionsOpen = true;
    scheduleHeightReport();
  }

  function hideSuggestions() {
    if (!ui.suggestionsOpen) return;
    ui.suggestionsOpen = false;
    ui.sugItems = [];
    ui.sugIndex = -1;
    els.suggestions.classList.remove('open');
    els.suggestions.innerHTML = '';
    renderBookmarksBar();
    scheduleHeightReport();
  }

  function chooseSuggestion(index) {
    const item = ui.sugItems[index];
    if (!item) return;
    hideSuggestions();
    els.addressInput.blur();
    if (item.kind === 'internal') api.action('open-internal', { page: item.page });
    else api.action('navigate', { url: item.url });
  }

  /* ----------------------------------------------------------------- status */

  function renderStatus() {
    els.blockedCount.textContent = String(state.blocked);
    els.statusBlocked.title = `${state.blocked} blockierte Anfragen in dieser Sitzung. Klicken für Erklärung.`;
    els.statusZoom.textContent = `${state.zoom} %`;
    els.statusZoom.classList.toggle('hidden', state.zoom === 100);

    const activeDownload = state.downloads.find((item) => item.state === 'progressing');
    if (activeDownload) {
      const percent = activeDownload.total > 0 ? Math.min(100, Math.floor((activeDownload.received / activeDownload.total) * 100)) : 0;
      els.statusDownload.innerHTML = `${icon('download', 12)}<span>${percent} %</span>`;
      els.statusDownload.classList.remove('hidden');
    } else {
      els.statusDownload.classList.add('hidden');
    }

    updateStatusText();
  }

  function updateStatusText() {
    if (Date.now() < ui.toastUntil) return;
    els.statusText.textContent = ui.hoverUrl || '';
    els.statusText.className = 'status-left';
  }

  function toast(message, kind = 'info') {
    els.statusText.textContent = message;
    els.statusText.className = `status-left ${kind === 'error' ? 'error' : 'toast'}`;
    ui.toastUntil = Date.now() + 3200;
    if (ui.statusTimer) clearTimeout(ui.statusTimer);
    ui.statusTimer = setTimeout(() => {
      ui.toastUntil = 0;
      updateStatusText();
    }, 3200);
  }

  /* ---------------------------------------------------------- chrome height */

  function scheduleHeightReport() {
    if (ui.heightFrame) return;
    ui.heightFrame = requestAnimationFrame(() => {
      ui.heightFrame = null;
      reportChromeHeight();
    });
  }

  function reportChromeHeight() {
    if (!els.chrome || !els.footer) return;
    const chromeHeight = Math.round(els.chrome.getBoundingClientRect().height);
    const footerHeight = Math.round(els.footer.getBoundingClientRect().height);
    if (chromeHeight === ui.lastChrome && footerHeight === ui.lastFooter) return;
    ui.lastChrome = chromeHeight;
    ui.lastFooter = footerHeight;
    api.action('set-chrome-height', { height: chromeHeight, footer: footerHeight });
  }

  /* --------------------------------------------------------- internal pages */

  function renderInternal(force = false) {
    const tab = activeTab();
    const page = tab && tab.internal ? tab.internal : null;

    if (!page) {
      els.internal.classList.add('hidden');
      if (ui.internalPage) {
        els.internal.innerHTML = '';
        ui.internalPage = null;
      }
      return;
    }

    els.internal.classList.remove('hidden');
    if (page !== ui.internalPage || force) {
      ui.internalPage = page;
      els.internal.innerHTML = pageHTML(page);
      els.internal.scrollTop = 0;
      afterPageRender(page);
    }

    if (page === 'bookmarks') renderBookmarksGrid();
    if (page === 'downloads') renderDownloadsPage();
    updatePageDynamic(page);
  }

  function pageHTML(page) {
    switch (page) {
      case 'newtab':
        return newtabHTML();
      case 'history':
        return historyHTML();
      case 'bookmarks':
        return bookmarksHTML();
      case 'downloads':
        return downloadsHTML();
      case 'settings':
        return settingsHTML();
      case 'homelab':
        return homelabHTML();
      default:
        return '<div class="page"><div class="empty">Seite nicht gefunden.</div></div>';
    }
  }

  function newtabHTML() {
    const links = getQuickLinks();
    const background = ['stars', 'aurora', 'plain'].includes(state.settings.newTabBackground) ? state.settings.newTabBackground : 'stars';
    return `<div class="nt" data-background="${background}">
      <div class="nt-glow"></div>
      <div class="nt-glow secondary"></div>
      <div class="nt-wrap">
        <div class="nt-clock" id="nt-clock">${timeString()}</div>
        <h1 class="nt-title">${greeting()}</h1>
        <p class="nt-sub">${state.isPrivate ? 'Privater Modus – besuchte Seiten werden nicht im Verlauf gespeichert.' : 'Was möchtest du heute entdecken?'}</p>
        <form class="nt-search" id="nt-search-form" autocomplete="off">
          <span class="search-ic">${icon('search', 20)}</span>
          <input id="nt-search-input" placeholder="Suchen oder Webseite eingeben" spellcheck="false" autocomplete="off">
          <kbd>Enter</kbd>
        </form>
        <div class="nt-links">${links.map(quickLinkHTML).join('')}<a class="nt-tile" href="#" data-url="nick://homelab" title="Eigene Links zu Unraid, Docker-Containern und VMs"><span class="tile-icon" style="background:linear-gradient(135deg,#06b6d4,#6366f1)">${icon('server', 20)}</span><span>Mein Homelab</span></a></div>
        <div class="nt-foot">
          <button class="nt-shield" data-act="blocked-info" title="Erklärung: Was bedeutet diese Zahl?">${icon('shield', 16)}<span><b id="nt-blocked">${state.blocked}</b> Werbe- &amp; Tracker-Anfragen blockiert</span><span class="info-mark">ⓘ</span></button>
          <button class="ghost-btn" data-act="quick-edit">${icon('edit', 14)} Verknüpfungen anpassen</button>
        </div>
      </div>
    </div>`;
  }

  function quickLinkHTML(link) {
    const letter = String(link.name || '?').trim().charAt(0).toUpperCase();
    return `<a class="nt-tile" href="#" data-url="${escapeAttr(link.url)}" title="${escapeAttr(link.url)}"><span class="tile-icon" style="background:${colorFor(link.url)}">${escapeHtml(letter)}</span><span>${escapeHtml(link.name)}</span></a>`;
  }

  function historyHTML() {
    return `<div class="page" data-page="history">
      <header class="page-head">
        <div><h1>Verlauf</h1><p class="page-sub"><span id="hist-count">…</span> · wird nur lokal auf diesem Gerät gespeichert</p></div>
        <div class="page-actions">
          <div class="search-field">${icon('search', 15)}<input id="hist-q" placeholder="Verlauf durchsuchen" autocomplete="off"></div>
          <button class="btn danger" data-act="hist-clear">${icon('trash', 15)} Verlauf löschen</button>
        </div>
      </header>
      <div class="hist-list" id="hist-list"><div class="empty">Lade Verlauf…</div></div>
    </div>`;
  }

  function bookmarksHTML() {
    return `<div class="page" data-page="bookmarks">
      <header class="page-head">
        <div><h1>Lesezeichen</h1><p class="page-sub"><span id="bm-count">${state.bookmarks.length}</span> gespeichert</p></div>
        <div class="page-actions">
          <div class="search-field">${icon('search', 15)}<input id="bm-q" placeholder="Lesezeichen durchsuchen" autocomplete="off"></div>
          <button class="btn primary" data-act="bookmark-new">${icon('plus', 15)} Neues Lesezeichen</button>
        </div>
      </header>
      <div class="bm-grid" id="bm-grid"></div>
    </div>`;
  }

  function downloadsHTML() {
    return `<div class="page" data-page="downloads">
      <header class="page-head">
        <div><h1>Downloads</h1><p class="page-sub">Dateien werden im Download-Ordner gespeichert</p></div>
        <div class="page-actions">
          <button class="btn" data-act="dl-folder">${icon('folder', 15)} Ordner öffnen</button>
          <button class="btn ghost" data-act="dl-clear">Abgeschlossene entfernen</button>
        </div>
      </header>
      <div id="dl-list"></div>
    </div>`;
  }

  function homelabHTML() {
    const base = state.settings.homelabBaseUrl || '';
    const services = Array.isArray(state.settings.homelabServices) ? state.settings.homelabServices : [];
    const layout = state.settings.homelabLayout === 'normal' ? 'normal' : 'portrait';
    const side = state.settings.homelabSide === 'left' ? 'left' : 'right';
    const tiles = services.map((item, index) => `<a class="homelab-tile" data-open-newtab="true" data-url="${escapeAttr(item.url)}" href="#"><span class="homelab-icon">${icon('server', 20)}</span><b>${escapeHtml(item.name || 'Dienst')}</b><span class="homelab-url">${escapeHtml(item.url)}</span><button class="homelab-remove" data-act="homelab-remove" data-index="${index}" title="Link entfernen">${icon('x', 14)}</button></a>`).join('');
    return `<div class="page homelab-page" data-page="homelab" data-layout="${layout}" data-side="${side}">
      <header class="page-head"><div><h1>Mein Homelab</h1><p class="page-sub">Deine privaten Links zu Unraid, Docker-Diensten und virtuellen Maschinen. Dienste öffnen in einem eigenen Tab.</p></div><div class="page-actions"><label class="homelab-control">Ansicht<select class="select" data-setting="homelabLayout"><option value="normal" ${layout === 'normal' ? 'selected' : ''}>Normal</option><option value="portrait" ${layout === 'portrait' ? 'selected' : ''}>Hochkant</option></select></label><label class="homelab-control">Position<select class="select" data-setting="homelabSide"><option value="left" ${side === 'left' ? 'selected' : ''}>Links</option><option value="right" ${side === 'right' ? 'selected' : ''}>Rechts</option></select></label><button class="btn primary" data-act="homelab-add">${icon('plus', 15)} Dienst hinzufügen</button></div></header>
      <section class="card homelab-config"><h2>Unraid-Server</h2><div class="row"><div><div class="row-label">Adresse der Unraid-Weboberfläche</div><p class="row-desc">Zum Beispiel http://192.168.1.20 oder https://unraid.mein-netzwerk.de. Die Adresse wird lokal gespeichert.</p></div><div class="row-control"><input class="text-input" data-setting="homelabBaseUrl" value="${escapeAttr(base)}" placeholder="http://192.168.1.20" spellcheck="false"></div></div>${base ? `<div class="row"><div><div class="row-label">Unraid öffnen</div><p class="row-desc">Öffnet die angegebene Adresse in einem Browser-Tab.</p></div><div class="row-control"><button class="btn" data-act="homelab-open-base">${icon('external', 15)} Unraid öffnen</button></div></div>` : ''}</section>
      <section class="card"><h2>Deine Dienste</h2><p class="row-desc">Füge Weboberflächen für Docker-Container oder VMs hinzu. Nutze die lokale Netzwerkadresse samt Port, z. B. http://192.168.1.20:8080.</p><div class="homelab-grid">${tiles || '<div class="empty">Noch keine Dienste angeheftet. Klicke auf „Dienst hinzufügen“.</div>'}</div></section>
      <p class="page-sub homelab-warning">Sicherheit: Speichere hier keine Passwörter oder API-Schlüssel. Nutze für den Fernzugriff bevorzugt VPN und HTTPS. Das Eintragen von Links verändert keine Unraid-, Docker- oder VM-Einstellungen.</p>
    </div>`;
  }

  function switchHTML(key, checked) {
    return `<label class="switch"><input type="checkbox" data-setting="${key}" ${checked ? 'checked' : ''}><span class="track"><span class="thumb"></span></span></label>`;
  }

  function settingsHTML() {
    const settings = state.settings;
    const engines = state.searchEngines.length
      ? state.searchEngines
      : [
          { key: 'duckduckgo', name: 'DuckDuckGo' },
          { key: 'google', name: 'Google' },
          { key: 'bing', name: 'Bing' },
          { key: 'ecosia', name: 'Ecosia' },
          { key: 'startpage', name: 'Startpage' },
          { key: 'brave', name: 'Brave Search' },
          { key: 'qwant', name: 'Qwant' }
        ];

    return `<div class="page settings-page" data-page="settings">
      <header class="page-head"><div><h1>Einstellungen</h1><p class="page-sub">SkyBrowser ${escapeHtml(state.version)} · Browserdaten und Einstellungen bleiben lokal</p></div></header>
      <nav class="settings-nav" aria-label="Einstellungsbereiche">${[
        ['general', 'Start & Suche'], ['appearance', 'Darstellung'], ['privacy', 'Datenschutz'],
        ['downloads', 'Downloads'], ['accessibility', 'Bedienungshilfe'], ['system', 'System & Daten'], ['extensions', 'Erweiterungen'], ['passwords', 'Passwörter'], ['about', 'Über SkyBrowser']
      ].map(([key, label], index) => `<button class="settings-nav-item${index === 0 ? ' active' : ''}" data-act="settings-category" data-category="${key}">${label}</button>`).join('')}</nav>

      <section class="card settings-section" data-settings-section="general"><h2>Start &amp; Suche</h2>
        <div class="row"><div><div class="row-label">Startseite</div><p class="row-desc">Öffnet sich über den Home-Button.</p></div><div class="row-control"><input class="text-input" data-setting="homepage" value="${escapeAttr(settings.homepage)}" spellcheck="false"></div></div>
        <div class="row"><div><div class="row-label">Suchmaschine</div><p class="row-desc">Wird verwendet, wenn du einen Suchbegriff eingibst.</p></div><div class="row-control"><select class="select" data-setting="searchEngine">${engines.map((engine) => `<option value="${escapeAttr(engine.key)}" ${engine.key === settings.searchEngine ? 'selected' : ''}>${escapeHtml(engine.name)}</option>`).join('')}</select></div></div>
        <div class="row"><div><div class="row-label">Rechtschreibprüfung</div><p class="row-desc">Sprache für die Rechtschreibprüfung in Texteingabefeldern. Die verfügbaren Wörterbücher hängen von der Systeminstallation ab.</p></div><div class="row-control"><select class="select" data-setting="spellCheckerLanguage">${[['de-DE','Deutsch'],['en-US','English (US)'],['en-GB','English (UK)'],['fr-FR','Français'],['es-ES','Español']].map(([code, label]) => `<option value="${code}" ${settings.spellCheckerLanguage === code ? 'selected' : ''}>${label}</option>`).join('')}</select></div></div>
        <div class="row"><div><div class="row-label">Beim Start</div><p class="row-desc">Eine gespeicherte Sitzung wird immer wiederhergestellt. Diese Auswahl gilt nur, wenn noch keine Sitzung gespeichert ist.</p></div><div class="row-control"><select class="select" data-setting="startup">
          <option value="newtab" ${settings.startup === 'newtab' ? 'selected' : ''}>Neue Tab-Seite</option>
          <option value="homepage" ${settings.startup === 'homepage' ? 'selected' : ''}>Startseite</option>
          <option value="restore" ${settings.startup === 'restore' ? 'selected' : ''}>Zuletzt geöffnete Tabs</option>
        </select></div></div>
        <div class="row"><div><div class="row-label">RAM sparen</div><p class="row-desc">Entlädt inaktive Tabs nach der gewählten Zeit. Aktive, ladende, angeheftete, geteilte oder hörbare Tabs bleiben geöffnet. Beim Öffnen lädt die Seite neu; ungespeicherte Eingaben oder flüchtiger Seitenzustand können verloren gehen.</p></div><div class="row-control"><select class="select" data-setting="tabSleepMinutes"><option value="5" ${Number(settings.tabSleepMinutes) === 5 ? 'selected' : ''}>5 Minuten</option><option value="15" ${Number(settings.tabSleepMinutes) === 15 ? 'selected' : ''}>15 Minuten</option><option value="30" ${Number(settings.tabSleepMinutes) === 30 ? 'selected' : ''}>30 Minuten</option><option value="0" ${Number(settings.tabSleepMinutes) === 0 ? 'selected' : ''}>Aus</option></select></div></div>
      </section>

      <section class="card settings-section hidden" data-settings-section="appearance"><h2>Darstellung</h2>
        <div class="row"><div><div class="row-label">Design</div><p class="row-desc">Dunkel, hell oder passend zum System.</p></div><div class="row-control"><select class="select" data-setting="theme">
          <option value="system" ${settings.theme === 'system' ? 'selected' : ''}>System</option>
          <option value="dark" ${settings.theme === 'dark' ? 'selected' : ''}>Dunkel</option>
          <option value="light" ${settings.theme === 'light' ? 'selected' : ''}>Hell</option>
        </select></div></div>
        <div class="row"><div><div class="row-label">Startseiten-Hintergrund</div><p class="row-desc">Der Sternenhimmel ist die Voreinstellung. Die Auswahl wird lokal gespeichert.</p></div><div class="row-control"><select class="select" data-setting="newTabBackground">
          <option value="stars" ${settings.newTabBackground === 'stars' ? 'selected' : ''}>Sternenhimmel</option>
          <option value="aurora" ${settings.newTabBackground === 'aurora' ? 'selected' : ''}>Nordlicht</option>
          <option value="plain" ${settings.newTabBackground === 'plain' ? 'selected' : ''}>Schlicht dunkel</option>
        </select></div></div>
        <div class="row"><div><div class="row-label">Lesezeichenleiste anzeigen</div></div><div class="row-control">${switchHTML('showBookmarksBar', settings.showBookmarksBar)}</div></div>
      </section>

      <section class="card settings-section hidden" data-settings-section="privacy"><h2>Datenschutz &amp; Sicherheit</h2>
        <div class="row"><div><div class="row-label">Werbung &amp; Tracker blockieren</div><p class="row-desc">Blockiert bekannte Werbe-, Analyse- und Tracking-Domains, bevor sie laden.</p></div><div class="row-control">${switchHTML('blockAds', settings.blockAds)}</div></div>
        <div class="row"><div><div class="row-label">Cookies von Drittanbietern blockieren</div><p class="row-desc">Verhindert, dass fremde Websites dich über Cookies verfolgen.</p></div><div class="row-control">${switchHTML('blockThirdPartyCookies', settings.blockThirdPartyCookies)}</div></div>
      </section>

      <section class="card settings-section hidden" data-settings-section="downloads"><h2>Downloads</h2>
        <div class="row"><div><div class="row-label">Downloads</div><p class="row-desc">Bei jedem Download nach dem Speicherort fragen.</p></div><div class="row-control">${switchHTML('askDownloadPath', settings.askDownloadPath)}</div></div>
        <div class="row"><div><div class="row-label">Download-Übersicht</div><p class="row-desc">Abgeschlossene und laufende Downloads verwalten.</p></div><div class="row-control"><button class="btn" data-act="open-downloads">Downloads öffnen</button></div></div>
      </section>

      <section class="card settings-section hidden" data-settings-section="accessibility"><h2>Bedienungshilfe</h2>
        <div class="row"><div><div class="row-label">Seitenzoom</div><p class="row-desc">Vergrößert oder verkleinert Webseiten. Der Zoom wird über die Zoom-Anzeige unten rechts zurückgesetzt.</p></div><div class="row-control"><button class="btn" data-act="page-zoom-out">−</button><button class="btn" data-act="page-zoom-in">+</button><button class="btn" data-act="page-zoom-reset">Zurücksetzen</button></div></div>
      </section>

      <section class="card settings-section hidden" data-settings-section="system"><h2>System &amp; Browserdaten</h2>
        <div class="row"><div><div class="row-label">Verlauf</div><p class="row-desc">Alle besuchten Seiten entfernen.</p></div><div class="row-control"><button class="btn" data-act="clear-history">Löschen</button></div></div>
        <div class="row"><div><div class="row-label">Cookies &amp; Website-Daten</div><p class="row-desc">Meldet dich von Websites ab und entfernt lokale Daten.</p></div><div class="row-control"><button class="btn" data-act="clear-cookies">Löschen</button></div></div>
        <div class="row"><div><div class="row-label">Cache</div><p class="row-desc">Zwischengespeicherte Dateien freigeben.</p></div><div class="row-control"><button class="btn" data-act="clear-cache">Leeren</button></div></div>
        <div class="row"><div><div class="row-label">Alle Daten löschen</div><p class="row-desc">Verlauf, Cookies und Cache auf einmal entfernen.</p></div><div class="row-control"><button class="btn danger" data-act="clear-all">Alles löschen</button></div></div>
      </section>

      <section class="card settings-section hidden" data-settings-section="extensions"><h2>Erweiterungen</h2>
        <p class="row-desc extension-note">Alle aktiven Erweiterungen findest du im Erweiterungsmenü neben der Adressleiste. Dort kannst du auswählen, welche Symbole angeheftet angezeigt werden. Statische Pop-ups lassen sich öffnen; dynamische chrome.action-/browserAction-Aufrufe und manche andere Chrome-APIs unterstützt Electron nicht. Lade nur Erweiterungen, denen du vertraust; sie können Webseiteninhalte lesen und verändern.</p>
        ${state.isPrivate ? '<div class="empty extension-empty">Erweiterungen lassen sich nicht im privaten Fenster verwalten.</div>' : `<div class="extension-list">${state.extensions.length ? state.extensions.map((extension) => `<div class="extension-row"><div class="extension-info"><b>${escapeHtml(extension.name)}</b><span>${extension.loaded ? `Aktiv · Version ${escapeHtml(extension.version)}${extension.hasPopup ? ' · Pop-up' : ' · kein statisches Pop-up'}` : `Inaktiv${extension.error ? ` · ${escapeHtml(extension.error)}` : ''}`}</span></div><div class="row-control">${extension.loaded && extension.hasOptions ? `<button class="btn small" data-act="extension-options" data-id="${escapeAttr(extension.id)}">Optionen</button>` : ''}<button class="btn small" data-act="extension-toggle" data-id="${escapeAttr(extension.id)}" data-enabled="${extension.loaded ? 'false' : 'true'}">${extension.loaded ? 'Deaktivieren' : 'Aktivieren'}</button><button class="btn small danger" data-act="extension-remove" data-id="${escapeAttr(extension.id)}">Entfernen</button></div></div>`).join('') : '<div class="empty extension-empty">Noch keine Erweiterungen hinzugefügt.</div>'}</div><div class="extension-actions"><button class="btn primary extension-add" data-act="extension-add">Entpackten Erweiterungsordner hinzufügen</button><button class="btn" data-act="extension-import-chrome">Aus Chrome-Profil übernehmen</button></div>`}
        <p class="row-desc">Erweiterungen bleiben lokal auf diesem Gerät und werden beim Start erneut geladen. Der Chrome Web Store und .crx-Dateien werden nicht unterstützt.</p>
      </section>

      <section class="card settings-section hidden" data-settings-section="passwords"><h2>Passwörter</h2>
        <p class="row-desc">Exportiere in Chrome die Passwörter als CSV und wähle die Datei hier aus. SkyBrowser speichert die Zugangsdaten verschlüsselt mit dem Windows-Benutzerkonto. Das schützt nicht vor Programmen, die bereits unter deinem Windows-Konto laufen.</p>
        <p class="row-desc">Die CSV-Datei enthält Passwörter im Klartext: teile sie nicht und lösche sie nach dem Import. Passkeys werden nicht übernommen.</p>
        ${state.isPrivate ? '<div class="empty extension-empty">Der Passwortspeicher ist im privaten Fenster nicht verfügbar.</div>' : `<div class="password-actions"><button class="btn primary" data-act="password-import">Chrome-CSV importieren</button></div><p class="row-desc" id="password-storage-status" aria-live="polite"></p><div class="password-list" id="password-list"><div class="empty extension-empty">Lade Passwörter …</div></div>`}
        <p class="row-desc">Der Import umfasst Passwörter, nicht Passkeys. SkyBrowser füllt Zugangsdaten nur nach einem Klick für exakt passende Websites aus und sendet das Formular nicht automatisch ab. Auf unverschlüsselten HTTP-Seiten erscheint eine zusätzliche Warnung.</p>
      </section>

      <section class="card settings-section hidden" data-settings-section="about"><h2>Über SkyBrowser</h2>
        <div class="row"><div><div class="about-line"><b>SkyBrowser ${escapeHtml(state.version)}</b><br>Ein schneller, privater Browser auf Basis von Chromium.<br><span id="about-versions"></span></div><p class="row-desc" id="about-update-status" aria-live="polite">${escapeHtml(state.update.message)}</p></div><div class="row-control"><button class="btn" data-act="update-check" id="update-check">Auf Updates prüfen</button><button class="btn primary hidden" data-act="update-install" id="update-install">Jetzt neu starten &amp; installieren</button><button class="btn ghost" data-act="about-details">Details</button></div></div>
      </section>
    </div>`;
  }

  function afterPageRender(page) {
    if (page === 'history') loadHistory();
    if (page === 'bookmarks') renderBookmarksGrid();
    if (page === 'downloads') renderDownloadsPage();
    if (page === 'settings') {
      applySettingsCategory();
      updateAbout();
      if (ui.settingsCategory === 'passwords') refreshPasswords();
    }
  }

  function applySettingsCategory() {
    if (ui.internalPage !== 'settings') return;
    els.internal.querySelectorAll('[data-settings-section]').forEach((section) => {
      section.classList.toggle('hidden', section.dataset.settingsSection !== ui.settingsCategory);
    });
    els.internal.querySelectorAll('.settings-nav-item').forEach((button) => {
      button.classList.toggle('active', button.dataset.category === ui.settingsCategory);
    });
  }

  function refreshExtensions() {
    api.action('extensions-list').then((extensions) => {
      state.extensions = Array.isArray(extensions) ? extensions : [];
      if (ui.internalPage === 'settings') renderInternal(true);
    });
  }

  function refreshPasswords() {
    api.action('passwords-list').then((result) => {
      const status = $('password-storage-status');
      const list = $('password-list');
      if (!status || !list) return;
      const entries = Array.isArray(result?.entries) ? result.entries : [];
      status.textContent = result?.error || `${entries.length} gespeicherte Zugangsdaten · verschlüsselt auf diesem Gerät`;
      list.innerHTML = entries.length ? entries.map((entry) => `<div class="password-row"><div class="password-info"><b>${escapeHtml(entry.name || entry.origin)}</b><span>${escapeHtml(entry.origin)} · ${escapeHtml(entry.username || 'ohne Benutzername')}</span></div><div class="row-control"><button class="btn small" data-act="password-copy" data-id="${escapeAttr(entry.id)}">Passwort kopieren</button><button class="btn small danger" data-act="password-delete" data-id="${escapeAttr(entry.id)}">Entfernen</button></div></div>`).join('') : '<div class="empty extension-empty">Noch keine Passwörter importiert.</div>';
    }).catch(() => {
      const status = $('password-storage-status');
      if (status) status.textContent = 'Der verschlüsselte Passwortspeicher konnte nicht geöffnet werden.';
    });
  }

  function openPasswordPicker(entries) {
    const tab = activeTab();
    let host = 'diese Website';
    try { host = new URL(tab?.url || '').host || host; } catch { /* invalid or internal page */ }
    const body = entries.map((entry) => `<button class="password-pick" type="button" data-password-fill="${escapeAttr(entry.id)}"><b>${escapeHtml(entry.name || entry.origin)}</b><span>${escapeHtml(entry.username || 'Ohne Benutzername')}</span></button>`).join('');
    openModal({
      title: `Passwort für ${host}`,
      body: `<p>Wähle einen Eintrag für diese Website. SkyBrowser prüft die genaue Website-Adresse erneut, bevor es etwas ausfüllt.</p><div class="password-pick-list">${body}</div>`,
      confirmText: 'Schließen',
      cancelText: 'Abbrechen',
      onMount: (root) => root.querySelectorAll('[data-password-fill]').forEach((button) => {
        button.addEventListener('click', async () => {
          const result = await api.action('password-fill', { id: button.dataset.passwordFill });
          if (result?.ok) {
            root.querySelector('[data-modal="cancel"]').click();
            toast('Passwort ausgefüllt. Das Formular wurde nicht abgeschickt.');
          } else if (result?.error) toast(result.error, 'error');
        });
      })
    });
  }

  function updatePageDynamic(page) {
    if (page === 'newtab') {
      const blocked = $('nt-blocked');
      if (blocked) blocked.textContent = String(state.blocked);
      const clock = $('nt-clock');
      if (clock) clock.textContent = timeString();
    }
  }

  function updateAbout() {
    const el = $('about-versions');
    if (el && state.info) {
      el.textContent = `Chromium ${state.info.chrome} · Electron ${state.info.electron}`;
    } else if (el) {
      el.textContent = '';
    }
    const status = $('about-update-status');
    const checkButton = $('update-check');
    const installButton = $('update-install');
    if (!status || !checkButton || !installButton) return;
    const update = state.update || {};
    status.textContent = update.message || 'Update-Status nicht verfügbar.';
    checkButton.disabled = ['checking', 'available', 'downloading'].includes(update.status);
    installButton.classList.toggle('hidden', update.status !== 'downloaded');
  }

  function tickClock() {
    const clock = $('nt-clock');
    if (clock) clock.textContent = timeString();
    if (ui.internalPage === 'newtab') updatePageDynamic('newtab');
  }

  /* ----------------------------------------------------------------- history */

  function loadHistory() {
    const token = ++ui.pageToken;
    api.action('history-list').then((list) => {
      if (token !== ui.pageToken || ui.internalPage !== 'history') return;
      ui.historyCache = Array.isArray(list) ? list : [];
      renderHistoryList();
    });
  }

  function renderHistoryList() {
    const container = $('hist-list');
    if (!container) return;

    const query = ($('hist-q')?.value || '').trim().toLowerCase();
    const entries = (ui.historyCache || []).filter(
      (entry) => !query || (entry.title || '').toLowerCase().includes(query) || (entry.url || '').toLowerCase().includes(query)
    );

    const count = $('hist-count');
    if (count) count.textContent = `${entries.length} ${entries.length === 1 ? 'Eintrag' : 'Einträge'}`;

    if (!entries.length) {
      container.innerHTML = `<div class="empty"><div class="empty-icon">${icon('history', 24)}</div><h3>${query ? 'Keine Treffer' : 'Noch kein Verlauf'}</h3><p>${query ? 'Versuche einen anderen Suchbegriff.' : 'Sobald du Websites besuchst, erscheinen sie hier.'}</p></div>`;
      return;
    }

    const groups = new Map();
    for (const entry of entries) {
      const key = dayKey(entry.time);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(entry);
    }

    container.innerHTML = [...groups.entries()]
      .map(
        ([label, items]) => `<div class="hist-group">
          <div class="hist-date">${escapeHtml(label)}</div>
          ${items
            .map(
              (entry) => `<div class="hist-row">
                ${letterAvatar(entry.url)}
                <div class="hist-main"><span class="hist-title">${escapeHtml(entry.title || entry.url)}</span><span class="hist-url">${escapeHtml(entry.url)}</span></div>
                <span class="hist-time">${new Date(entry.time).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}</span>
                <button class="icon-btn tiny hist-del" data-act="hist-del" data-time="${entry.time}" title="Eintrag entfernen">${icon('x', 14)}</button>
              </div>`
            )
            .join('')}
        </div>`
      )
      .join('');
  }

  function dayKey(time) {
    const date = new Date(time);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Heute';
    if (date.toDateString() === yesterday.toDateString()) return 'Gestern';
    return date.toLocaleDateString('de-DE', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  }

  /* --------------------------------------------------------------- bookmarks */

  function renderBookmarksGrid() {
    const grid = $('bm-grid');
    if (!grid) return;

    const query = ($('bm-q')?.value || '').trim().toLowerCase();
    const bookmarks = state.bookmarks.filter(
      (bookmark) => !query || (bookmark.title || '').toLowerCase().includes(query) || (bookmark.url || '').toLowerCase().includes(query)
    );

    const count = $('bm-count');
    if (count) count.textContent = String(state.bookmarks.length);

    if (!bookmarks.length) {
      grid.innerHTML = `<div class="empty" style="grid-column:1/-1"><div class="empty-icon">${icon('bookmark', 24)}</div><h3>${query ? 'Keine Treffer' : 'Noch keine Lesezeichen'}</h3><p>${query ? 'Versuche einen anderen Suchbegriff.' : 'Speichere Seiten über den Stern in der Adressleiste.'}</p></div>`;
      return;
    }

    grid.innerHTML = bookmarks
      .map(
        (bookmark) => `<div class="bm-card" data-url="${escapeAttr(bookmark.url)}">
          ${letterAvatar(bookmark.url)}
          <div class="bm-info"><span class="bm-title">${escapeHtml(bookmark.title || bookmark.url)}</span><span class="bm-url">${escapeHtml(hostOf(bookmark.url) || bookmark.url)}</span></div>
          <div class="bm-actions">
            <button class="icon-btn tiny" data-act="bookmark-edit" data-id="${escapeAttr(bookmark.id)}" title="Bearbeiten">${icon('edit', 14)}</button>
            <button class="icon-btn tiny" data-act="bookmark-del" data-id="${escapeAttr(bookmark.id)}" title="Entfernen">${icon('trash', 14)}</button>
          </div>
        </div>`
      )
      .join('');
  }

  /* --------------------------------------------------------------- downloads */

  function downloadStatus(item) {
    if (item.state === 'completed') return 'Abgeschlossen';
    if (item.state === 'cancelled') return 'Abgebrochen';
    if (item.state === 'interrupted') return 'Fehlgeschlagen';
    return item.paused ? 'Pausiert' : 'Wird geladen';
  }

  function downloadRow(item) {
    const percent = item.total > 0 ? Math.min(100, Math.round((item.received / item.total) * 100)) : item.state === 'completed' ? 100 : 0;
    const actions = [];

    if (item.state === 'progressing') {
      actions.push(item.paused ? chipButton('play', 'Fortsetzen', 'dl-resume', item.id) : chipButton('pause', 'Pausieren', 'dl-pause', item.id));
      actions.push(chipButton('x', 'Abbrechen', 'dl-cancel', item.id));
    } else if (item.state === 'completed') {
      actions.push(chipButton('external', 'Öffnen', 'dl-open', item.id));
      actions.push(chipButton('folder', 'Im Ordner zeigen', 'dl-show', item.id));
      actions.push(chipButton('trash', 'Aus Liste entfernen', 'dl-remove', item.id));
    } else {
      actions.push(chipButton('trash', 'Aus Liste entfernen', 'dl-remove', item.id));
    }

    return `<div class="dl-row">
      <span class="dl-icon">${icon('file', 17)}</span>
      <div class="dl-main">
        <div class="dl-name">${escapeHtml(item.filename)}</div>
        <div class="dl-meta"><span>${downloadStatus(item)}</span><span>${formatBytes(item.received)}${item.total ? ` / ${formatBytes(item.total)}` : ''}</span>${item.speed > 0 ? `<span>${formatBytes(item.speed)}/s</span>` : ''}</div>
        ${item.state === 'progressing' ? `<div class="dl-progress"><span style="width:${percent}%"></span></div>` : ''}
      </div>
      <div class="dl-actions">${actions.join('')}</div>
    </div>`;
  }

  function chipButton(iconName, title, action, id) {
    return `<button class="icon-btn tiny" data-act="${action}" data-id="${id}" title="${escapeHtml(title)}">${icon(iconName, 14)}</button>`;
  }

  function renderDownloadsPage() {
    const list = $('dl-list');
    if (!list) return;

    if (!state.downloads.length) {
      list.innerHTML = `<div class="empty"><div class="empty-icon">${icon('download', 24)}</div><h3>Keine Downloads</h3><p>Heruntergeladene Dateien erscheinen hier.</p></div>`;
      return;
    }

    list.innerHTML = state.downloads.map(downloadRow).join('');
  }

  /* ------------------------------------------------------------- quick links */

  function getQuickLinks() {
    try {
      const raw = localStorage.getItem('nickbrowser.quicklinks');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          return parsed.filter((link) => link && link.url && link.name).slice(0, 16);
        }
      }
    } catch {
      /* ignore */
    }
    return DEFAULT_QUICK_LINKS;
  }

  function setQuickLinks(links) {
    try {
      localStorage.setItem('nickbrowser.quicklinks', JSON.stringify(links.slice(0, 16)));
    } catch {
      /* ignore */
    }
  }

  function quickLinksModal() {
    const listHTML = () =>
      getQuickLinks()
        .map(
          (link, index) => `<div class="ql-row"><span class="ql-name">${escapeHtml(link.name)}</span><span class="ql-url">${escapeHtml(link.url)}</span><button class="icon-btn tiny" data-remove="${index}" title="Entfernen">${icon('trash', 14)}</button></div>`
        )
        .join('') || '<p class="muted">Noch keine Verknüpfungen.</p>';

    openModal({
      title: 'Verknüpfungen anpassen',
      body: `<div class="ql-list" id="ql-list">${listHTML()}</div>
        <div class="ql-add"><input id="ql-name" placeholder="Name" maxlength="24"><input id="ql-url" placeholder="https://beispiel.de" spellcheck="false"><button class="btn small" id="ql-add-btn">Hinzufügen</button></div>`,
      confirmText: 'Fertig',
      cancelText: 'Schließen',
      onConfirm: () => true,
      onMount: (root) => {
        const refresh = () => {
          root.querySelector('#ql-list').innerHTML = listHTML();
          bindRemove();
        };
        const bindRemove = () => {
          root.querySelectorAll('[data-remove]').forEach((button) => {
            button.onclick = () => {
              const links = getQuickLinks();
              links.splice(Number(button.dataset.remove), 1);
              setQuickLinks(links);
              refresh();
            };
          });
        };
        root.querySelector('#ql-add-btn').onclick = () => {
          const name = root.querySelector('#ql-name').value.trim();
          const url = normalizeUrl(root.querySelector('#ql-url').value.trim());
          if (!name || !url) {
            toast('Bitte Name und gültige Adresse eingeben.', 'error');
            return;
          }
          const links = getQuickLinks();
          links.push({ name, url });
          setQuickLinks(links);
          root.querySelector('#ql-name').value = '';
          root.querySelector('#ql-url').value = '';
          refresh();
        };
        bindRemove();
      }
    });
  }

  /* ------------------------------------------------------------------ modal */

  function openModal({ title, body, confirmText = 'Speichern', cancelText = 'Abbrechen', danger = false, onConfirm, onMount, onClose }) {
    els.modalRoot.innerHTML = `<div class="modal-backdrop"></div>
      <div class="modal" role="dialog" aria-modal="true">
        <h3>${escapeHtml(title)}</h3>
        <div class="modal-body">${body}</div>
        <div class="modal-actions">
          <button class="btn ghost" data-modal="cancel">${escapeHtml(cancelText)}</button>
          <button class="btn ${danger ? 'danger' : 'primary'}" data-modal="ok">${escapeHtml(confirmText)}</button>
        </div>
      </div>`;
    els.modalRoot.classList.remove('hidden');

    let closed = false;
    const close = (confirmed) => {
      if (closed) return;
      closed = true;
      els.modalRoot.classList.add('hidden');
      els.modalRoot.innerHTML = '';
      els.modalRoot.onkeydown = null;
      onClose?.(confirmed);
    };

    const okButton = els.modalRoot.querySelector('[data-modal="ok"]');
    els.modalRoot.querySelector('[data-modal="cancel"]').onclick = () => close(false);
    els.modalRoot.querySelector('.modal-backdrop').onclick = () => close(false);
    okButton.onclick = async () => {
      const result = onConfirm ? await onConfirm(els.modalRoot) : true;
      if (result !== false) close(true);
    };

    els.modalRoot.onkeydown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close(false);
      }
      if (event.key === 'Enter' && event.target.tagName !== 'TEXTAREA') {
        event.preventDefault();
        okButton.click();
      }
    };

    if (onMount) onMount(els.modalRoot);
    const first = els.modalRoot.querySelector('input, select, textarea');
    if (first) {
      first.focus();
      if (first.select) first.select();
    } else {
      okButton.focus();
    }
  }

  function confirmModal(title, text, confirmText = 'Löschen') {
    return new Promise((resolve) => {
      let confirmed = false;
      openModal({
        title,
        body: `<p>${escapeHtml(text)}</p>`,
        confirmText,
        danger: true,
        onConfirm: () => {
          confirmed = true;
          return true;
        },
        onClose: () => resolve(confirmed)
      });
    });
  }

  function blockedInfoModal() {
    openModal({
      title: 'Was bedeutet „Werbe- & Tracker-Anfragen blockiert“?',
      body: `<p>Die Zahl ist die Anzahl der Netzwerkanfragen, die SkyBrowser in dieser Sitzung anhand seiner eingebauten Filterliste blockiert hat. Das sind meist bekannte Werbe-, Analyse- oder Tracking-Domains.</p><p>Die Zahl zählt <b>Anfragen</b>, nicht zwingend einzelne Werbeanzeigen oder verschiedene Firmen. Sie wird beim Neustart zurückgesetzt. Nicht jeder Tracker ist in der Liste, und gelegentlich kann eine blockierte Anfrage eine Website-Funktion beeinträchtigen.</p><p>Der Schutz ist keine Garantie für Anonymität und ersetzt weder sichere Websites noch vorsichtigen Umgang mit persönlichen Daten. Du kannst den Blocker in den Einstellungen ein- oder ausschalten.</p>`,
      confirmText: 'Verstanden', cancelText: 'Schließen', onConfirm: () => true
    });
  }

  function homelabServiceModal() {
    openModal({
      title: 'Dienst anheften',
      body: `<label class="field"><span>Name, zum Beispiel „Jellyfin“</span><input id="hl-name" maxlength="40" placeholder="Jellyfin"></label><label class="field"><span>Webadresse inklusive Port</span><input id="hl-url" spellcheck="false" placeholder="http://192.168.1.20:8096"></label><p class="muted">Das ist nur ein Link. Benutzername und Passwort werden nicht gespeichert.</p>`,
      confirmText: 'Anheften',
      onConfirm: (root) => {
        const name = root.querySelector('#hl-name').value.trim();
        const url = normalizeUrl(root.querySelector('#hl-url').value.trim());
        if (!name || !url || !/^https?:/i.test(url)) { toast('Bitte einen Namen und eine gültige HTTP(S)-Adresse eingeben.', 'error'); return false; }
        const services = [...(state.settings.homelabServices || []), { name, url }].slice(0, 64);
        state.settings.homelabServices = services;
        api.action('settings-set', { patch: { homelabServices: services } });
        renderInternal(true);
        toast('Dienst angeheftet');
        return true;
      }
    });
  }

  function bookmarkModal(bookmark = null) {
    const tab = activeTab();
    openModal({
      title: bookmark ? 'Lesezeichen bearbeiten' : 'Neues Lesezeichen',
      body: `<label class="field"><span>Titel</span><input id="bm-title" value="${escapeAttr(bookmark?.title || tab?.title || '')}" maxlength="200"></label>
        <label class="field"><span>Adresse</span><input id="bm-url" value="${escapeAttr(bookmark?.url || (tab && !tab.internal ? tab.url : '') || '')}" spellcheck="false"></label>`,
      confirmText: bookmark ? 'Speichern' : 'Hinzufügen',
      onConfirm: (root) => {
        const title = root.querySelector('#bm-title').value.trim();
        const url = normalizeUrl(root.querySelector('#bm-url').value.trim());
        if (!url) {
          toast('Bitte eine gültige Adresse eingeben.', 'error');
          return false;
        }
        if (bookmark) api.action('bookmark-update', { id: bookmark.id, title, url });
        else api.action('bookmark-add', { title, url });
        toast(bookmark ? 'Lesezeichen aktualisiert' : 'Lesezeichen hinzugefügt');
        return true;
      }
    });
  }

  /* ----------------------------------------------------------- page actions */

  function bindPageEvents() {
    els.internal.addEventListener('click', (event) => {
      const actionEl = event.target.closest('[data-act]');
      if (actionEl) {
        event.preventDefault();
        handlePageAction(actionEl.dataset.act, actionEl);
        return;
      }
      const link = event.target.closest('[data-url]');
      if (link) {
        event.preventDefault();
        if (link.dataset.openNewtab) api.action('tab-new', { url: link.dataset.url });
        else api.action('navigate', { url: link.dataset.url });
      }
    });

    els.internal.addEventListener('submit', (event) => {
      if (event.target.id === 'nt-search-form') {
        event.preventDefault();
        const value = $('nt-search-input')?.value.trim();
        if (value) api.action('navigate', { url: value });
      } else {
        event.preventDefault();
      }
    });

    els.internal.addEventListener('input', (event) => {
      if (event.target.id === 'hist-q') renderHistoryList();
      if (event.target.id === 'bm-q') renderBookmarksGrid();
    });

    els.internal.addEventListener('change', (event) => {
      const input = event.target.closest('[data-setting]');
      if (!input) return;
      const key = input.dataset.setting;
      const value = input.type === 'checkbox' ? input.checked : input.value;
      state.settings[key] = value;
      api.action('settings-set', { patch: { [key]: value } });
      if (key === 'theme') document.body.dataset.theme = resolveTheme();
      if (key === 'showBookmarksBar') render();
      if (key === 'newTabBackground' && ui.internalPage === 'newtab') renderInternal(true);
      if (['homelabBaseUrl', 'homelabLayout', 'homelabSide'].includes(key) && ui.internalPage === 'homelab') renderInternal(true);
      toast('Einstellung gespeichert');
    });
  }

  async function handlePageAction(action, element) {
    switch (action) {
      case 'bookmark-new':
        bookmarkModal();
        break;

      case 'settings-category': {
        ui.settingsCategory = element.dataset.category;
        applySettingsCategory();
        if (ui.settingsCategory === 'passwords') refreshPasswords();
        break;
      }

      case 'open-downloads':
        api.action('open-internal', { page: 'downloads' });
        break;

      case 'page-zoom-in':
        api.action('zoom', { delta: 0.5 });
        break;
      case 'page-zoom-out':
        api.action('zoom', { delta: -0.5 });
        break;
      case 'page-zoom-reset':
        api.action('zoom', { reset: true });
        break;

      case 'extension-add': {
        const result = await api.action('extension-add');
        if (result?.ok) toast(`„${result.name}“ wurde hinzugefügt`);
        else if (result?.error) toast(result.error, 'error');
        refreshExtensions();
        break;
      }

      case 'extension-import-chrome': {
        const result = await api.action('extension-import-chrome');
        if (result?.ok) toast(`${result.imported} Erweiterung(en) übernommen${result.skipped ? ` · ${result.skipped} übersprungen` : ''}`);
        else if (result?.error) toast(result.error, 'error');
        refreshExtensions();
        break;
      }

      case 'password-import': {
        const result = await api.action('password-import');
        if (result?.ok) {
          toast(`${result.imported} Passwort/Passwörter importiert · ${result.skipped} übersprungen. Bitte lösche jetzt die Chrome-CSV-Datei.`);
          refreshPasswords();
        } else if (result?.error) toast(result.error, 'error');
        break;
      }

      case 'password-copy': {
        const result = await api.action('password-copy', { id: element.dataset.id });
        if (result?.ok) toast('Passwort kopiert. Die Zwischenablage wird nach 30 Sekunden geleert.');
        else if (result?.error) toast(result.error, 'error');
        break;
      }

      case 'password-delete': {
        const ok = await confirmModal('Passwort entfernen', 'Dieser Zugang wird aus dem verschlüsselten lokalen Passwortspeicher entfernt.', 'Entfernen');
        if (ok) {
          const result = await api.action('password-delete', { id: element.dataset.id });
          if (result?.ok) { toast('Passwort entfernt'); refreshPasswords(); }
          else if (result?.error) toast(result.error, 'error');
        }
        break;
      }

      case 'extension-options': {
        const result = await api.action('extension-options', { id: element.dataset.id });
        if (result?.error) toast(result.error, 'error');
        break;
      }
      case 'extension-toggle': {
        const enabled = element.dataset.enabled === 'true';
        const result = await api.action('extension-toggle', { id: element.dataset.id, enabled });
        if (result?.ok) toast(enabled ? 'Erweiterung aktiviert' : 'Erweiterung deaktiviert');
        else if (result?.error) toast(result.error, 'error');
        refreshExtensions();
        break;
      }

      case 'extension-remove': {
        const ok = await confirmModal('Erweiterung entfernen', 'Die Erweiterung wird deaktiviert und aus der lokalen Erweiterungsliste entfernt.', 'Entfernen');
        if (ok) {
          await api.action('extension-remove', { id: element.dataset.id });
          toast('Erweiterung entfernt');
          refreshExtensions();
        }
        break;
      }

      case 'bookmark-edit': {
        const bookmark = state.bookmarks.find((item) => item.id === element.dataset.id);
        if (bookmark) bookmarkModal(bookmark);
        break;
      }

      case 'bookmark-del': {
        const bookmark = state.bookmarks.find((item) => item.id === element.dataset.id);
        if (!bookmark) break;
        const ok = await confirmModal('Lesezeichen entfernen', `„${bookmark.title}“ wirklich entfernen?`, 'Entfernen');
        if (ok) {
          await api.action('bookmark-remove', { id: bookmark.id });
          toast('Lesezeichen entfernt');
          renderInternal(true);
        }
        break;
      }

      case 'hist-del':
        await api.action('history-remove', { time: Number(element.dataset.time) });
        if (ui.historyCache) ui.historyCache = ui.historyCache.filter((entry) => entry.time !== Number(element.dataset.time));
        renderHistoryList();
        break;

      case 'hist-clear': {
        const ok = await confirmModal('Verlauf löschen', 'Möchtest du den gesamten Verlauf löschen?', 'Verlauf löschen');
        if (ok) {
          await api.action('history-clear');
          ui.historyCache = [];
          renderHistoryList();
          toast('Verlauf gelöscht');
        }
        break;
      }

      case 'dl-open':
        api.action('download-action', { op: 'open', id: Number(element.dataset.id) });
        break;
      case 'dl-show':
        api.action('download-action', { op: 'show', id: Number(element.dataset.id) });
        break;
      case 'dl-pause':
        api.action('download-action', { op: 'pause', id: Number(element.dataset.id) });
        break;
      case 'dl-resume':
        api.action('download-action', { op: 'resume', id: Number(element.dataset.id) });
        break;
      case 'dl-cancel':
        api.action('download-action', { op: 'cancel', id: Number(element.dataset.id) });
        break;
      case 'dl-remove':
        api.action('download-action', { op: 'remove', id: Number(element.dataset.id) });
        break;
      case 'dl-clear':
        api.action('download-action', { op: 'clear' });
        break;
      case 'dl-folder':
        api.action('downloads-folder');
        break;

      case 'clear-history': {
        const ok = await confirmModal('Verlauf löschen', 'Alle besuchten Seiten werden entfernt.', 'Verlauf löschen');
        if (ok) api.action('clear-data', { what: 'history' });
        break;
      }
      case 'clear-cookies': {
        const ok = await confirmModal('Cookies löschen', 'Du wirst von allen Websites abgemeldet und lokale Website-Daten werden entfernt.', 'Cookies löschen');
        if (ok) api.action('clear-data', { what: 'cookies' });
        break;
      }
      case 'clear-cache': {
        const ok = await confirmModal('Cache leeren', 'Zwischengespeicherte Dateien werden entfernt.', 'Cache leeren');
        if (ok) api.action('clear-data', { what: 'cache' });
        break;
      }
      case 'clear-all': {
        const ok = await confirmModal('Alle Browserdaten löschen', 'Verlauf, Cookies und Cache werden entfernt. Diese Aktion kann nicht rückgängig gemacht werden.', 'Alles löschen');
        if (ok) api.action('clear-data', { what: 'all' });
        break;
      }

      case 'quick-edit':
        quickLinksModal();
        break;

      case 'blocked-info':
        blockedInfoModal();
        break;

      case 'homelab-open-base':
        if (state.settings.homelabBaseUrl) api.action('tab-new', { url: state.settings.homelabBaseUrl });
        break;

      case 'homelab-add':
        homelabServiceModal();
        break;

      case 'homelab-remove': {
        const services = [...(state.settings.homelabServices || [])];
        services.splice(Number(element.dataset.index), 1);
        state.settings.homelabServices = services;
        api.action('settings-set', { patch: { homelabServices: services } });
        renderInternal(true);
        toast('Dienst entfernt');
        break;
      }

      case 'about-details':
        openModal({
          title: 'Über SkyBrowser',
          body: `<p><b>SkyBrowser ${escapeHtml(state.version)}</b></p>
            <p>Ein eigenständiger Browser mit Tabs, Werbe- und Trackerblocker, Lesezeichen, Verlauf und Downloads. Alle Daten bleiben lokal auf deinem Rechner.</p>
            <p class="muted">${state.info ? `Chromium ${escapeHtml(state.info.chrome)}<br>Electron ${escapeHtml(state.info.electron)}<br>${escapeHtml(state.info.platform)}` : ''}</p>`,
          confirmText: 'Schließen',
          cancelText: 'OK',
          onConfirm: () => true
        });
        break;

      case 'update-check':
        state.update = { ...state.update, status: 'checking', message: 'Suche nach Updates …' };
        updateAbout();
        api.action('update-check').then((update) => {
          if (update) {
            state.update = update;
            updateAbout();
          }
        });
        break;

      case 'update-install': {
        const ok = await confirmModal('Update installieren', 'SkyBrowser wird geschlossen und mit dem heruntergeladenen Update neu gestartet.', 'Jetzt neu starten');
        if (ok) api.action('update-install');
        break;
      }

      default:
        break;
    }
  }

  /* ------------------------------------------------------------ suggestions */

  function bindStaticEvents() {
    els.newTab.addEventListener('click', () => api.action('tab-new'));
    els.back.addEventListener('click', () => api.action('go-back'));
    els.forward.addEventListener('click', () => api.action('go-forward'));
    els.reload.addEventListener('click', () => {
      if (state.loading) api.action('stop');
      else api.action('reload');
    });
    els.home.addEventListener('click', () => api.action('home'));

    els.bookmark.addEventListener('click', () => {
      api.action('bookmark-toggle').then((result) => {
        if (result && result.bookmarked) toast('Lesezeichen hinzugefügt');
        else if (result) toast('Lesezeichen entfernt');
      });
    });

    els.passwords.addEventListener('click', async () => {
      const result = await api.action('passwords-for-active-site');
      if (result?.error) toast(result.error, 'error');
      else if (!result?.entries?.length) toast('Für diese Website ist kein Passwort gespeichert.');
      else openPasswordPicker(result.entries);
    });

    els.downloads.addEventListener('click', () => api.action('open-internal', { page: 'downloads' }));
    els.extensionMenuButton.addEventListener('click', () => {
      ui.extensionMenuOpen = !ui.extensionMenuOpen;
      renderExtensionToolbar();
    });
    els.extensionControls.addEventListener('click', async (event) => {
      const pinButton = event.target.closest('[data-extension-pin]');
      if (pinButton) {
        const extension = state.extensions.find((item) => item.id === pinButton.dataset.extensionPin);
        if (!extension) return;
        const pinned = !extension.pinned;
        const result = await api.action('extension-pin', { id: extension.id, pinned });
        if (result?.error) toast(result.error, 'error');
        else toast(pinned ? `„${extension.name}“ angeheftet` : `„${extension.name}“ gelöst`);
        return;
      }
      const openButton = event.target.closest('[data-extension-open]');
      if (!openButton) return;
      const extension = state.extensions.find((item) => item.id === openButton.dataset.extensionOpen);
      if (!extension) return;
      ui.extensionMenuOpen = false;
      renderExtensionToolbar();
      const result = extension.hasPopup
        ? await api.action('extension-open', { id: extension.id })
        : extension.hasOptions
          ? await api.action('extension-options', { id: extension.id })
          : { error: 'Diese Erweiterung hat kein statisches Pop-up. Dynamische Chrome-Toolbar-Aktionen unterstützt Electron nicht.' };
      if (result?.error) toast(result.error, 'error');
    });
    document.addEventListener('mousedown', (event) => {
      if (ui.extensionMenuOpen && !els.extensionControls.contains(event.target)) {
        ui.extensionMenuOpen = false;
        renderExtensionToolbar();
      }
    });
    document.addEventListener('keydown', (event) => {
      if (ui.extensionMenuOpen && event.key === 'Escape') {
        ui.extensionMenuOpen = false;
        renderExtensionToolbar();
        els.extensionMenuButton.focus();
      }
    });
    els.menu.addEventListener('click', () => {
      const rect = els.menu.getBoundingClientRect();
      api.action('show-app-menu', { x: Math.round(rect.left), y: Math.round(rect.bottom + 4) });
    });

    els.layout.addEventListener('click', () => {
      const rect = els.layout.getBoundingClientRect();
      api.action('show-split-menu', { x: Math.round(rect.left), y: Math.round(rect.bottom + 4) });
    });

    els.siteIcon.addEventListener('click', () => {
      const rect = els.siteIcon.getBoundingClientRect();
      api.action('show-site-menu', { x: Math.round(rect.left), y: Math.round(rect.bottom + 4) });
    });

    els.addressInput.addEventListener('focus', () => {
      ui.addressFocused = true;
      els.address.classList.add('focused');
      els.addressInput.select();
      getHistoryCache().then(() => buildSuggestions());
    });

    els.addressInput.addEventListener('input', () => buildSuggestions());

    els.addressInput.addEventListener('blur', () => {
      setTimeout(() => {
        if (document.activeElement === els.addressInput) return;
        ui.addressFocused = false;
        els.address.classList.remove('focused');
        hideSuggestions();
        renderToolbar();
      }, 130);
    });

    els.addressInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (ui.sugIndex >= 0) {
          chooseSuggestion(ui.sugIndex);
        } else {
          const value = els.addressInput.value.trim();
          if (!value) return;
          hideSuggestions();
          els.addressInput.blur();
          api.action('navigate', { url: value });
        }
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        hideSuggestions();
        els.addressInput.blur();
        return;
      }
      if (event.key === 'ArrowDown' && ui.sugItems.length) {
        event.preventDefault();
        ui.sugIndex = (ui.sugIndex + 1) % ui.sugItems.length;
        renderSuggestions();
        return;
      }
      if (event.key === 'ArrowUp' && ui.sugItems.length) {
        event.preventDefault();
        ui.sugIndex = ui.sugIndex <= 0 ? ui.sugItems.length - 1 : ui.sugIndex - 1;
        renderSuggestions();
      }
    });

    els.suggestions.addEventListener('mousedown', (event) => {
      event.preventDefault();
      const item = event.target.closest('[data-sug]');
      if (item) chooseSuggestion(Number(item.dataset.sug));
    });

    els.bookmarksbar.addEventListener('click', (event) => {
      const actionEl = event.target.closest('[data-act]');
      if (actionEl) {
        event.preventDefault();
        if (actionEl.dataset.act === 'bookmark-new') api.action('open-internal', { page: 'bookmarks' });
        return;
      }
      const chip = event.target.closest('[data-bookmark]');
      if (chip) {
        event.preventDefault();
        api.action('navigate', { url: chip.dataset.url });
      }
    });

    els.bookmarksbar.addEventListener('contextmenu', (event) => {
      const chip = event.target.closest('[data-bookmark]');
      if (!chip) return;
      event.preventDefault();
      api.action('show-bookmark-menu', { id: chip.dataset.bookmark, x: Math.round(event.clientX), y: Math.round(event.clientY) });
    });

    els.tabs.addEventListener('dragover', (event) => event.preventDefault());
    els.tabs.addEventListener('drop', (event) => {
      event.preventDefault();
      if (ui.dragTabId == null) return;
      const children = [...els.tabs.children];
      let index = children.length;
      for (let i = 0; i < children.length; i += 1) {
        const rect = children[i].getBoundingClientRect();
        if (event.clientX < rect.left + rect.width / 2) {
          index = i;
          break;
        }
      }
      const from = state.tabs.findIndex((tab) => tab.id === ui.dragTabId);
      if (from !== -1 && index > from) index -= 1;
      api.action('tab-move', { id: ui.dragTabId, index });
      ui.dragTabId = null;
    });

    els.findInput.addEventListener('input', () => {
      if (ui.findTimer) clearTimeout(ui.findTimer);
      const text = els.findInput.value;
      ui.findTimer = setTimeout(() => {
        if (!text) {
          api.action('find-stop');
          els.findCount.textContent = '0/0';
          return;
        }
        api.action('find', { text, findNext: false });
      }, 130);
    });

    els.findInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        if (els.findInput.value) api.action('find', { text: els.findInput.value, forward: !event.shiftKey, findNext: true });
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        closeFind();
      }
    });

    els.findNext.addEventListener('click', () => {
      if (els.findInput.value) api.action('find', { text: els.findInput.value, forward: true, findNext: true });
    });
    els.findPrev.addEventListener('click', () => {
      if (els.findInput.value) api.action('find', { text: els.findInput.value, forward: false, findNext: true });
    });
    els.findClose.addEventListener('click', () => closeFind());

    els.statusBlocked.addEventListener('click', blockedInfoModal);
    els.statusZoom.addEventListener('click', () => api.action('zoom', { reset: true }));
    els.statusDownload.addEventListener('click', () => api.action('open-internal', { page: 'downloads' }));

    document.addEventListener('keydown', handleDocumentKeydown);
  }

  function handleDocumentKeydown(event) {
    const mod = event.ctrlKey || event.metaKey;
    const key = event.key.toLowerCase();
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName);

    if (event.key === 'Escape') {
      if (!els.modalRoot.classList.contains('hidden')) return;
      hideSuggestions();
      closeFind();
      if (typing) event.target.blur();
      return;
    }

    if (!mod) {
      if (event.key === 'F5') {
        event.preventDefault();
        api.action('reload', { ignoreCache: event.shiftKey });
      }
      if (event.key === 'F12') {
        event.preventDefault();
        api.action('devtools');
      }
      return;
    }

    switch (key) {
      case 't':
        event.preventDefault();
        if (event.shiftKey) api.action('tab-reopen');
        else api.action('tab-new');
        break;
      case 'w':
        event.preventDefault();
        api.action('tab-close', { id: state.activeId });
        break;
      case 'l':
        event.preventDefault();
        els.addressInput.focus();
        break;
      case 'r':
        event.preventDefault();
        api.action('reload', { ignoreCache: event.shiftKey });
        break;
      case 'f':
        event.preventDefault();
        openFind();
        break;
      case 'h':
        event.preventDefault();
        api.action('open-internal', { page: 'history' });
        break;
      case 'j':
        event.preventDefault();
        api.action('open-internal', { page: 'downloads' });
        break;
      case 'd':
        event.preventDefault();
        api.action('bookmark-toggle').then((result) => {
          if (result && result.bookmarked) toast('Lesezeichen hinzugefügt');
          else if (result) toast('Lesezeichen entfernt');
        });
        break;
      case ',':
        event.preventDefault();
        api.action('open-internal', { page: 'settings' });
        break;
      case 'n':
        event.preventDefault();
        api.action(event.shiftKey ? 'new-private-window' : 'new-window');
        break;
      case '=':
      case '+':
        event.preventDefault();
        api.action('zoom', { delta: 0.5 });
        break;
      case '-':
        event.preventDefault();
        api.action('zoom', { delta: -0.5 });
        break;
      case '0':
        event.preventDefault();
        api.action('zoom', { reset: true });
        break;
      case 'tab':
        event.preventDefault();
        api.action('tab-cycle', { direction: event.shiftKey ? -1 : 1 });
        break;
      case 'p':
        event.preventDefault();
        api.action('print');
        break;
      case 's':
        event.preventDefault();
        api.action('save-page');
        break;
      case 'i':
        if (event.shiftKey) {
          event.preventDefault();
          api.action('devtools');
        }
        break;
      default:
        break;
    }
  }

  /* -------------------------------------------------------------- find bar */

  function openFind() {
    const tab = activeTab();
    if (!tab || tab.internal) {
      toast('Die Seitensuche ist nur auf Webseiten verfügbar.');
      return;
    }
    els.findbar.classList.remove('hidden');
    ui.findOpen = true;
    els.findInput.focus();
    els.findInput.select();
    scheduleHeightReport();
  }

  function closeFind(silent = false) {
    if (!ui.findOpen) return;
    ui.findOpen = false;
    els.findbar.classList.add('hidden');
    els.findInput.value = '';
    els.findCount.textContent = '0/0';
    api.action('find-stop');
    scheduleHeightReport();
    if (!silent) api.action('focus-page');
  }

  /* ---------------------------------------------------------------- events */

  function handleEvent(event) {
    if (!event || !event.type) return;

    switch (event.type) {
      case 'toast':
        toast(event.message, event.kind === 'error' ? 'error' : 'info');
        break;

      case 'status':
        ui.hoverUrl = event.text || '';
        updateStatusText();
        break;

      case 'find-result': {
        if (!ui.findOpen) return;
        const active = event.matches > 0 ? event.active || 0 : 0;
        els.findCount.textContent = `${active}/${event.matches || 0}`;
        break;
      }

      case 'focus-address':
        els.addressInput.focus();
        els.addressInput.select();
        break;

      case 'find-open':
        openFind();
        break;

      case 'escape':
        hideSuggestions();
        closeFind(true);
        if (document.activeElement === els.addressInput) els.addressInput.blur();
        break;

      case 'downloads':
        state.downloads = Array.isArray(event.items) ? event.items : [];
        renderStatus();
        renderToolbar();
        if (ui.internalPage === 'downloads') renderDownloadsPage();
        break;

      case 'download-started':
        if (event.item) toast(`Download gestartet: ${event.item.filename}`);
        break;

      case 'update-status':
        if (event.update) {
          state.update = event.update;
          updateAbout();
        }
        break;

      case 'history-changed':
        ui.historyCache = null;
        if (ui.internalPage === 'history') loadHistory();
        break;

      case 'reload-internal':
        renderInternal(true);
        break;

      case 'edit-bookmark': {
        const bookmark = state.bookmarks.find((item) => item.id === event.id);
        if (bookmark) bookmarkModal(bookmark);
        break;
      }

      case 'data-cleared':
        toast('Browserdaten gelöscht');
        if (event.what === 'history' || event.what === 'all') {
          ui.historyCache = [];
          if (ui.internalPage === 'history') renderHistoryList();
        }
        break;

      case 'clear-data':
        confirmModal('Browserdaten löschen', 'Verlauf, Cookies und Cache werden entfernt.', 'Alles löschen').then((ok) => {
          if (ok) api.action('clear-data', { what: 'all' });
        });
        break;

      default:
        break;
    }
  }

  /* ------------------------------------------------------------------ start */

  window.addEventListener('resize', scheduleHeightReport);
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (state.settings.theme === 'system') document.body.dataset.theme = resolveTheme();
  });

  init();
})();
