'use strict';

const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  session,
  shell,
  dialog,
  screen,
  nativeTheme
} = require('electron');
const path = require('path');
const fs = require('fs');

const { Store } = require('./store');
const { DownloadsManager } = require('./downloads');
const { BrowserController, PERMISSION_LABELS } = require('./window');
const { attach: attachAdBlocker, getCount: getBlockedCount } = require('./adblock');
const { attach: attachPrivacy } = require('./privacy');
const { createUpdater } = require('./updater');

app.setName('SkyBrowser');
app.setPath('userData', path.join(app.getPath('appData'), 'NickBrowser'));
app.commandLine.appendSwitch('autoplay-policy', 'document-user-activation-required');
if (process.env.NB_DEBUG_PORT) {
  app.commandLine.appendSwitch('remote-debugging-port', String(process.env.NB_DEBUG_PORT));
}
app.setAppUserModelId('com.nick.nickbrowser');

const controllers = new Map();
const downloads = new DownloadsManager();
const privateSessions = new Set();
const knownDownloads = new Set();
const updater = createUpdater({
  broadcast: (data) => {
    for (const controller of controllers.values()) controller.send('browser:event', data);
  }
});

let store = null;
let privateSeq = 0;
let sessionTimer = null;
let quitting = false;

const SAFE_PERMISSIONS = new Set([
  'fullscreen',
  'pointerLock',
  'keyboardLock',
  'clipboard-sanitized-write',
  'window-management',
  'speaker-selection',
  'accessibility-events'
]);

function browserUserAgent() {
  return String(app.userAgentFallback || '')
    .replace(/\sElectron\/[\d.]+/g, '')
    .replace(/\s(?:NickBrowser|SkyBrowser)\/[\d.]+/g, '');
}

function originOf(url) {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

/* ------------------------------------------------------------- permissions */

function setupPermissions(ses) {
  const cache = new Map();

  ses.setPermissionRequestHandler((wc, permission, callback, details) => {
    try {
      const origin = originOf(details.requestingUrl || wc.getURL());
      const key = `${origin}|${permission}`;

      if (SAFE_PERMISSIONS.has(permission)) {
        callback(true);
        return;
      }
      if (cache.has(key)) {
        callback(cache.get(key));
        return;
      }

      const label = PERMISSION_LABELS[permission];
      if (!label) {
        callback(false);
        return;
      }

      const win = BrowserWindow.fromWebContents(wc) || BrowserWindow.getFocusedWindow();
      const options = {
        type: 'question',
        buttons: ['Blockieren', 'Zulassen'],
        defaultId: 1,
        cancelId: 0,
        noLink: true,
        title: 'Berechtigung anfragen',
        message: `${origin || 'Diese Website'} möchte ${label}.`,
        detail: 'Du kannst diese Entscheidung jederzeit über die Website-Informationen ändern.'
      };

      const finish = (allow) => {
        cache.set(key, allow);
        callback(allow);
      };

      if (win) {
        dialog
          .showMessageBox(win, options)
          .then((result) => finish(result.response === 1))
          .catch(() => finish(false));
      } else {
        dialog
          .showMessageBox(options)
          .then((result) => finish(result.response === 1))
          .catch(() => finish(false));
      }
    } catch {
      callback(false);
    }
  });

  ses.setPermissionCheckHandler((wc, permission, requestingOrigin) => {
    if (SAFE_PERMISSIONS.has(permission)) return true;
    if (!PERMISSION_LABELS[permission]) return false;
    const key = `${originOf(requestingOrigin)}|${permission}`;
    return cache.get(key) === true;
  });

  try {
    ses.setDisplayMediaRequestHandler(
      (request, callback) => {
        callback({});
      },
      { useSystemPicker: true }
    );
  } catch {
    /* older Electron versions without system picker */
  }
}

function setupSession(ses) {
  if (!ses || ses.__nickBrowserSetup) return;
  ses.__nickBrowserSetup = true;

  ses.setUserAgent(browserUserAgent());

  try {
    ses.setSpellCheckerLanguages(['de-DE', 'en-US']);
  } catch {
    /* dictionaries may be unavailable on this platform */
  }

  attachAdBlocker(ses, () => store.settings.blockAds);
  attachPrivacy(ses, () => store.settings.blockThirdPartyCookies);
  downloads.attach(ses, () => store.settings);
  setupPermissions(ses);
}

/* ------------------------------------------------------------------ windows */

function applyTheme() {
  try {
    nativeTheme.themeSource = store.settings.theme === 'system' ? 'system' : store.settings.theme;
  } catch {
    /* ignore */
  }
}

function createBrowserWindow({ isPrivate = false, initialTabs = null, activeIndex = 0, initialSplitIndex = -1, splitSide = 'left', initialSnapLayout = 'single', initialSnapIndices = [], initialActivePaneIndex = 0, bounds = null, url = null } = {}) {
  const partition = isPrivate ? `private-${Date.now()}-${++privateSeq}` : null;
  const ses = isPrivate
    ? session.fromPartition(partition, { cache: false })
    : session.defaultSession;
  if (isPrivate) privateSessions.add(ses);
  setupSession(ses);

  const iconPath = path.join(__dirname, '../../assets/icon.png');
  const restored = normalizeBounds(bounds);
  const startMaximized = !!(bounds && bounds.maximized);
  const win = new BrowserWindow({
    ...restored,
    minWidth: 780,
    minHeight: 520,
    backgroundColor: '#0b0d12',
    show: false,
    autoHideMenuBar: true,
    title: 'SkyBrowser',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, '../preload/preload.js'),
      autoplayPolicy: 'user-gesture-required',
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: true
    }
  });

  win.removeMenu();
  win.setMenuBarVisibility(false);

  const controller = new BrowserController(win, {
    store,
    session: ses,
    isPrivate,
    downloads,
    openWindow: (options = {}) => createBrowserWindow(options),
    scheduleSessionSave,
    broadcast: broadcastStates,
    getBlockedCount: () => getBlockedCount(ses)
  });
  controllers.set(win.id, controller);

  const tabs = initialTabs || (url ? [{ url }] : null);

  win.webContents.once('did-finish-load', () => {
    controller.init(tabs, activeIndex, initialSplitIndex, splitSide, initialSnapLayout, initialSnapIndices, initialActivePaneIndex);
  });

  win.once('ready-to-show', () => {
    if (startMaximized) win.maximize();
    win.show();
  });

  win.on('close', () => {
    if (!isPrivate) saveAllSessions();
  });

  win.on('closed', () => {
    controllers.delete(win.id);
    if (isPrivate) {
      privateSessions.delete(ses);
      try {
        ses.clearStorageData();
        ses.clearCache();
      } catch {
        /* ignore */
      }
    }
    if (!quitting) scheduleSessionSave(200);
  });

  win.loadFile(path.join(__dirname, '../renderer/index.html'));
  return win;
}

function broadcastStates() {
  for (const controller of controllers.values()) {
    try {
      controller.emitState();
    } catch {
      /* window closing */
    }
  }
}

function normalizeBounds(saved) {
  const fallback = { width: 1360, height: 860 };
  if (!saved || !Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return fallback;
  const stored = {
    x: saved.x,
    y: saved.y,
    width: Number(saved.width) || fallback.width,
    height: Number(saved.height) || fallback.height
  };
  const displays = screen.getAllDisplays();
  const display = displays.find((item) => {
    const area = item.workArea;
    return stored.x < area.x + area.width && stored.x + stored.width > area.x &&
      stored.y < area.y + area.height && stored.y + stored.height > area.y;
  }) || screen.getPrimaryDisplay();
  const area = display.workArea;
  const width = Math.min(Math.max(780, stored.width), area.width);
  const height = Math.min(Math.max(520, stored.height), area.height);
  return {
    x: Math.max(area.x, Math.min(stored.x, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(stored.y, area.y + area.height - height)),
    width,
    height
  };
}

/* ------------------------------------------------------------- session save */

function saveAllSessions() {
  const windows = [];
  for (const controller of controllers.values()) {
    if (controller.isPrivate || controller.destroyed || !controller.tabs.length) continue;
    windows.push({
      tabs: controller.tabs.map((tab) =>
        tab.internal ? { internal: tab.internal, pinned: !!tab.pinned } : { url: tab.url, pinned: !!tab.pinned }
      ),
      active: Math.max(0, controller.tabs.findIndex((tab) => tab.id === controller.activeId)),
      splitIndex: controller.snapLayout === 'two-columns' ? controller.tabs.findIndex((tab) => tab.id === controller.snapTabIds[1]) : -1,
      splitSide: 'left',
      snapLayout: controller.snapLayout,
      snapIndices: controller.snapTabIds.map((id) => controller.tabs.findIndex((tab) => tab.id === id)).filter((index) => index >= 0),
      activePaneIndex: controller.activePaneIndex,
      bounds: { ...controller.win.getNormalBounds(), maximized: controller.win.isMaximized() }
    });
  }
  if (windows.length) {
    store.setSession({ windows, time: Date.now() });
  }
}

function scheduleSessionSave(delay = 700) {
  if (quitting || !store) return;
  if (sessionTimer) clearTimeout(sessionTimer);
  sessionTimer = setTimeout(() => {
    sessionTimer = null;
    saveAllSessions();
  }, delay);
}

/* --------------------------------------------------------------------- ipc */

ipcMain.handle('browser:action', async (event, msg) => {
  if (!msg || typeof msg.type !== 'string') return null;
  if (msg.type === 'update-status') return updater.getStatus();
  if (msg.type === 'update-check') return updater.checkNow();
  if (msg.type === 'update-install') return updater.installDownloaded();
  const win = BrowserWindow.fromWebContents(event.sender);
  const controller = win ? controllers.get(win.id) : null;
  if (!controller) return null;
  try {
    const result = await controller.handleAction(msg.type, msg);
    if (msg.type === 'settings-set') applyTheme();
    return result;
  } catch (err) {
    console.error('[SkyBrowser] Aktion fehlgeschlagen:', msg.type, err);
    return null;
  }
});

/* --------------------------------------------------------------- app events */

function parseArgUrl(argv) {
  for (const arg of argv.slice(1)) {
    if (/^(https?|nick):\/\//i.test(arg)) return arg;
  }
  return null;
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', (event, argv) => {
    const win = BrowserWindow.getAllWindows().find((w) => !w.isDestroyed());
    const url = parseArgUrl(argv);
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
      const controller = controllers.get(win.id);
      if (controller) {
        if (url) controller.createTab({ url });
        else controller.createTab({ internal: 'newtab' });
      }
    } else {
      createBrowserWindow({ url });
    }
  });

  app.whenReady().then(() => {
    store = new Store(app.getPath('userData'));
    updater.initialize();
    Menu.setApplicationMenu(null);
    applyTheme();

    setupSession(session.defaultSession);

    downloads.onChange((items) => {
      const fresh = items.find((item) => !knownDownloads.has(item.id));
      for (const controller of controllers.values()) {
        controller.send('browser:event', { type: 'downloads', items });
        if (fresh) controller.send('browser:event', { type: 'download-started', item: fresh });
      }
      knownDownloads.clear();
      for (const item of items) knownDownloads.add(item.id);
    });

    app.on('web-contents-created', (event, contents) => {
      contents.on('will-attach-webview', (e) => e.preventDefault());
      contents.on('will-navigate', (e, url) => {
        if (!/^(https?|file|view-source|data):/i.test(url)) {
          e.preventDefault();
          if (/^(mailto|tel):/i.test(url)) shell.openExternal(url);
        }
      });
    });

    const startUrl = parseArgUrl(process.argv);

    if (startUrl) {
      createBrowserWindow({ url: startUrl });
    } else if (store.session && Array.isArray(store.session.windows) && store.session.windows.length) {
      const windows = store.session.windows.slice(0, 5);
      windows.forEach((entry) => {
        createBrowserWindow({
          initialTabs: entry.tabs,
          activeIndex: entry.active || 0,
          initialSplitIndex: Number.isInteger(entry.splitIndex) ? entry.splitIndex : -1,
          splitSide: entry.splitSide,
          initialSnapLayout: entry.snapLayout || 'single',
          initialSnapIndices: Array.isArray(entry.snapIndices) ? entry.snapIndices : [],
          initialActivePaneIndex: Number(entry.activePaneIndex) || 0,
          bounds: entry.bounds
        });
      });
      if (!windows.length) createBrowserWindow();
    } else if (store.settings.startup === 'homepage' && store.settings.homepage) {
      createBrowserWindow({ url: store.settings.homepage });
    } else {
      createBrowserWindow();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createBrowserWindow();
  });

  app.on('before-quit', () => {
    if (quitting) return;
    quitting = true;
    if (sessionTimer) {
      clearTimeout(sessionTimer);
      sessionTimer = null;
    }
    if (store) {
      saveAllSessions();
      store.flush();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
