'use strict';

const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  session,
  shell,
  dialog,
  clipboard,
  safeStorage,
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
const { PasswordVault } = require('./password-vault');
const { discoverChromeExtensions, copyChromeExtension } = require('./chrome-extension-import');
const { getExtensionUiInfo } = require('./extension-ui');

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
let passwordVault = null;
let passwordVaultError = '';
let privateSeq = 0;
let sessionTimer = null;
let quitting = false;
const extensionLoadErrors = new Map();
const extensionPopupWindows = new Map();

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

function applySpellChecker(ses) {
  const supported = new Set(['de-DE', 'en-US', 'en-GB', 'fr-FR', 'es-ES']);
  const language = supported.has(store?.settings.spellCheckerLanguage) ? store.settings.spellCheckerLanguage : 'de-DE';
  try {
    ses.setSpellCheckerLanguages([language]);
  } catch {
    /* A platform dictionary may not be installed. */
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

  applySpellChecker(ses);

  attachAdBlocker(ses, () => store.settings.blockAds);
  attachPrivacy(ses, () => store.settings.blockThirdPartyCookies);
  downloads.attach(ses, () => store.settings);
  setupPermissions(ses);
}

function openExtensionPage(win, id, optionsPage = false) {
  const extension = session.defaultSession.extensions.getAllExtensions().find((item) => item.id === id);
  if (!extension) return { ok: false, error: 'Erweiterung ist nicht aktiviert.' };
  const ui = getExtensionUiInfo(extension);
  const pagePath = optionsPage ? ui.optionsPath : ui.popupPath;
  if (!pagePath) {
    return { ok: false, error: optionsPage ? 'Diese Erweiterung bietet keine unterstützte Optionsseite.' : 'Diese Erweiterung hat kein statisches Pop-up. Dynamische Chrome-Toolbar-Aktionen werden von Electron nicht unterstützt.' };
  }
  const key = `${win.id}:${extension.id}:${optionsPage ? 'options' : 'popup'}`;
  const existing = extensionPopupWindows.get(key);
  if (existing && !existing.isDestroyed()) { existing.show(); existing.focus(); return { ok: true }; }
  const suffixIndex = pagePath.search(/[?#]/);
  const resourcePath = suffixIndex < 0 ? pagePath : pagePath.slice(0, suffixIndex);
  const suffix = suffixIndex < 0 ? '' : pagePath.slice(suffixIndex);
  const relativePath = resourcePath.replace(/\\/g, '/').split('/').map(encodeURIComponent).join('/');
  const targetUrl = `${extension.url}${relativePath}${suffix}`;
  const parentBounds = win.getBounds();
  const workArea = screen.getDisplayMatching(parentBounds).workArea;
  const width = Math.min(optionsPage ? 760 : 380, workArea.width);
  const height = Math.min(optionsPage ? 600 : 520, workArea.height);
  const x = Math.max(workArea.x, Math.min(parentBounds.x + parentBounds.width - width - 12, workArea.x + workArea.width - width));
  const y = Math.max(workArea.y, Math.min(parentBounds.y + 86, workArea.y + workArea.height - height));
  const popup = new BrowserWindow({
    width, height, x, y, parent: win, frame: false, resizable: optionsPage, show: false,
    skipTaskbar: true, backgroundColor: '#20232b',
    webPreferences: { session: session.defaultSession, contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  extensionPopupWindows.set(key, popup);
  popup.once('ready-to-show', () => { if (!popup.isDestroyed()) popup.show(); });
  popup.on('closed', () => { if (extensionPopupWindows.get(key) === popup) extensionPopupWindows.delete(key); });
  if (!optionsPage) {
    popup.on('blur', () => { if (!popup.isDestroyed()) popup.close(); });
    popup.webContents.on('before-input-event', (event, input) => {
      if (input.type === 'keyDown' && input.key === 'Escape') popup.close();
    });
  }
  popup.loadURL(targetUrl).catch((error) => {
    if (!popup.isDestroyed()) popup.close();
    extensionPopupWindows.delete(key);
    console.warn('[SkyBrowser] Erweiterungsseite konnte nicht geöffnet werden:', String(error.message || error).slice(0, 180));
  });
  return { ok: true };
}

function closeExtensionPopups(id) {
  for (const [key, popup] of extensionPopupWindows) {
    if (key.split(':')[1] !== String(id)) continue;
    if (!popup.isDestroyed()) popup.close();
    extensionPopupWindows.delete(key);
  }
}

function getExtensionList() {
  const ses = session.defaultSession;
  const loaded = ses.extensions.getAllExtensions();
  const byPath = new Map(loaded.map((extension) => [path.resolve(extension.path), extension]));
  return store.extensions.map((extensionPath) => {
    const resolvedPath = path.resolve(extensionPath);
    const extension = byPath.get(resolvedPath);
    const disabled = store.disabledExtensions.some((item) => path.resolve(item) === resolvedPath);
    return {
      id: extension ? extension.id : `${disabled ? 'disabled' : 'unloaded'}:${resolvedPath}`,
      name: extension?.name || path.basename(resolvedPath),
      version: extension?.version || '',
      loaded: !!extension,
      enabled: !!extension,
      pinned: extension ? store.isExtensionPinned(resolvedPath) : false,
      ...(extension ? getExtensionUiInfo(extension) : { hasPopup: false, hasOptions: false, iconDataUrl: '' }),
      error: extensionLoadErrors.get(resolvedPath) || ''
    };
  });
}

async function loadStoredExtensions() {
  const ses = session.defaultSession;
  for (const extensionPath of store.extensions) {
    const resolvedPath = path.resolve(extensionPath);
    if (store.disabledExtensions.some((item) => path.resolve(item) === resolvedPath)) continue;
    try {
      if (!fs.existsSync(path.join(resolvedPath, 'manifest.json'))) {
        throw new Error('manifest.json nicht gefunden.');
      }
      await ses.extensions.loadExtension(resolvedPath);
      extensionLoadErrors.delete(resolvedPath);
    } catch (error) {
      extensionLoadErrors.set(resolvedPath, String(error.message || error).slice(0, 220));
      console.warn(`[SkyBrowser] Erweiterung konnte nicht geladen werden: ${resolvedPath}`, error);
    }
  }
}

async function addExtension(win, requestedPath = null) {
  let extensionPath;
  if (requestedPath) {
    extensionPath = path.resolve(requestedPath);
  } else {
    const selected = await dialog.showOpenDialog(win, {
      title: 'Entpackten Erweiterungsordner auswählen',
      properties: ['openDirectory']
    });
    if (selected.canceled || !selected.filePaths[0]) return { ok: false, canceled: true };
    extensionPath = path.resolve(selected.filePaths[0]);
  }
  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(extensionPath, 'manifest.json'), 'utf8'));
  } catch {
    return { ok: false, error: 'In diesem Ordner wurde keine gültige manifest.json gefunden.' };
  }
  if (!manifest || !manifest.name || !manifest.version || ![2, 3].includes(Number(manifest.manifest_version))) {
    return { ok: false, error: 'Die Erweiterung benötigt einen gültigen Namen, eine Version und Manifest-Version 2 oder 3.' };
  }
  if (store.extensions.includes(extensionPath)) {
    return { ok: false, error: 'Dieser Erweiterungsordner ist bereits eingetragen.' };
  }

  const requiredPermissions = [...new Set([
    ...(Array.isArray(manifest.permissions) ? manifest.permissions : []),
    ...(Array.isArray(manifest.host_permissions) ? manifest.host_permissions : [])
  ])];
  const optionalPermissions = [...new Set([
    ...(Array.isArray(manifest.optional_permissions) ? manifest.optional_permissions : []),
    ...(Array.isArray(manifest.optional_host_permissions) ? manifest.optional_host_permissions : [])
  ])];
  const permissionItems = [
    ...requiredPermissions.map((permission) => `erforderlich: ${permission}`),
    ...optionalPermissions.map((permission) => `optional: ${permission}`)
  ];
  const permissionText = permissionItems.length ? permissionItems.slice(0, 14).join(', ') : 'keine deklarierten Berechtigungen';
  const result = await dialog.showMessageBox(win, {
    type: 'warning',
    buttons: ['Abbrechen', 'Erweiterung laden'],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
    title: 'Erweiterung vertrauen?',
    message: `„${String(manifest.name).slice(0, 100)}“ hinzufügen?`,
    detail: `Erweiterungen können auf Webseiten zugreifen und Daten verändern. Lade nur Erweiterungen aus Quellen, denen du vertraust. Deklarierte Berechtigungen: ${permissionText}${permissionItems.length > 14 ? ' …' : ''}. Electron unterstützt nicht alle Chrome-Erweiterungsfunktionen.`
  });
  if (result.response !== 1) return { ok: false, canceled: true };

  try {
    const extension = await session.defaultSession.extensions.loadExtension(extensionPath);
    store.addExtension(extensionPath);
    extensionLoadErrors.delete(extensionPath);
    broadcastStates();
    return { ok: true, name: extension.name };
  } catch (error) {
    return { ok: false, error: `Electron konnte die Erweiterung nicht laden: ${String(error.message || error).slice(0, 240)}` };
  }
}

async function importChromeExtensions(win) {
  const chromeData = process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'Google', 'Chrome', 'User Data')
    : app.getPath('home');
  const selected = await dialog.showOpenDialog(win, {
    title: 'Chrome-Profilordner auswählen',
    defaultPath: fs.existsSync(chromeData) ? chromeData : app.getPath('home'),
    properties: ['openDirectory']
  });
  if (selected.canceled || !selected.filePaths[0]) return { ok: false, canceled: true };
  const candidates = discoverChromeExtensions(selected.filePaths[0]);
  if (!candidates.length) return { ok: false, error: 'In diesem Ordner wurden keine unterstützten Chrome-Erweiterungen gefunden. Wähle den Chrome-User-Data-Ordner, ein Profil oder dessen Extensions-Ordner.' };

  const targetRoot = path.join(app.getPath('userData'), 'extensions', 'chrome-import');
  let imported = 0;
  let skipped = 0;
  for (const candidate of candidates) {
    let destination;
    try {
      destination = copyChromeExtension(candidate, targetRoot);
      if (store.extensions.some((item) => path.resolve(item) === path.resolve(destination))) {
        skipped += 1;
        continue;
      }
      const result = await addExtension(win, destination);
      if (result.ok) imported += 1;
      else {
        fs.rmSync(destination, { recursive: true, force: true });
        if (result.canceled) break;
        skipped += 1;
      }
    } catch (error) {
      if (destination && !store.extensions.some((item) => path.resolve(item) === path.resolve(destination))) {
        fs.rmSync(destination, { recursive: true, force: true });
      }
      skipped += 1;
      console.warn('[SkyBrowser] Chrome-Erweiterung konnte nicht importiert werden:', String(error.message || error).slice(0, 180));
    }
  }
  return { ok: true, imported, skipped };
}

async function importPasswordCsv(win) {
  if (!passwordVault || passwordVaultError) return { ok: false, error: passwordVaultError || 'Der verschlüsselte Passwortspeicher ist nicht verfügbar.' };
  const selected = await dialog.showOpenDialog(win, {
    title: 'Chrome-Passwortexport auswählen',
    filters: [{ name: 'CSV-Datei', extensions: ['csv'] }],
    properties: ['openFile']
  });
  if (selected.canceled || !selected.filePaths[0]) return { ok: false, canceled: true };
  let bytes;
  let csv = '';
  try {
    const stat = await fs.promises.stat(selected.filePaths[0]);
    if (!stat.isFile() || stat.size > 25 * 1024 * 1024) return { ok: false, error: 'Die CSV-Datei ist ungültig oder größer als 25 MB.' };
    bytes = await fs.promises.readFile(selected.filePaths[0]);
    csv = bytes.toString('utf8');
    bytes.fill(0);
    const result = await passwordVault.importCsv(csv);
    csv = '';
    return { ok: true, ...result };
  } catch (error) {
    csv = '';
    return { ok: false, error: `Passwort-CSV konnte nicht importiert werden: ${String(error.message || error).slice(0, 180)}` };
  } finally {
    if (bytes) bytes.fill(0);
  }
}

function listPasswords() {
  if (!passwordVault || passwordVaultError) return { entries: [], error: passwordVaultError || 'Der verschlüsselte Passwortspeicher ist nicht verfügbar.' };
  try { return { entries: passwordVault.list(), error: '' }; }
  catch { return { entries: [], error: 'Der verschlüsselte Passwortspeicher konnte nicht gelesen werden.' }; }
}

function passwordsForOrigin(origin) {
  if (!passwordVault || passwordVaultError) return { entries: [], error: passwordVaultError || 'Der verschlüsselte Passwortspeicher ist nicht verfügbar.' };
  try { return { entries: passwordVault.entriesForOrigin(origin), error: '' }; }
  catch { return { entries: [], error: 'Der verschlüsselte Passwortspeicher konnte nicht gelesen werden.' }; }
}

function copyPassword(id) {
  if (!passwordVault || passwordVaultError) return { ok: false, error: passwordVaultError || 'Der verschlüsselte Passwortspeicher ist nicht verfügbar.' };
  const entry = passwordVault.list().find((item) => item.id === id);
  const value = entry ? passwordVault.secretForOrigin(id, entry.origin) : null;
  if (value == null) return { ok: false, error: 'Dieses Passwort wurde nicht gefunden.' };
  clipboard.writeText(value);
  const copied = value;
  const timer = setTimeout(() => {
    try { if (clipboard.readText() === copied) clipboard.clear(); } catch { /* clipboard may be unavailable */ }
  }, 30_000);
  timer.unref?.();
  return { ok: true };
}

async function fillPassword(win, tab, id) {
  if (!passwordVault || passwordVaultError) return { ok: false, error: passwordVaultError || 'Der verschlüsselte Passwortspeicher ist nicht verfügbar.' };
  if (!tab?.view || tab.view.webContents.isDestroyed()) return { ok: false, error: 'Die aktive Website ist nicht verfügbar.' };
  const webContents = tab.view.webContents;
  const url = webContents.getURL();
  let parsed;
  try { parsed = new URL(url); } catch { return { ok: false, error: 'Passwörter können nur auf einer Website verwendet werden.' }; }
  if (!['https:', 'http:'].includes(parsed.protocol)) return { ok: false, error: 'Passwörter können nur auf einer Website verwendet werden.' };
  const origin = parsed.origin;
  const entry = passwordVault.entriesForOrigin(origin).find((item) => item.id === id);
  if (!entry) return { ok: false, error: 'Dieses Passwort gehört nicht exakt zu dieser Website.' };
  if (parsed.protocol === 'http:') {
    const warning = await dialog.showMessageBox(win, {
      type: 'warning', buttons: ['Abbrechen', 'Trotzdem ausfüllen'], defaultId: 0, cancelId: 0, noLink: true,
      title: 'Unverschlüsselte Website',
      message: 'Diese Website verwendet keine verschlüsselte Verbindung.',
      detail: 'Andere Geräte im Netzwerk könnten die eingegebenen Daten mitlesen. Nur fortfahren, wenn du dieser Website und dem Netzwerk vertraust.'
    });
    if (warning.response !== 1) return { ok: false, canceled: true };
  }
  const password = passwordVault.secretForOrigin(id, origin);
  if (password == null || webContents.getURL() !== url) return { ok: false, error: 'Die Website hat sich geändert. Bitte wähle das Passwort erneut.' };
  const script = `(() => {
    const visible = (el) => !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    const passwordInput = [...document.querySelectorAll('input[type="password"]')].find((el) => !el.disabled && !el.readOnly && visible(el));
    if (!passwordInput) return { ok: false, reason: 'no-password-field' };
    const usernameInput = [...document.querySelectorAll('input:not([type="password"]):not([type="hidden"]), input[type="email"]')]
      .find((el) => !el.disabled && !el.readOnly && visible(el) && (/username|user|email|login/i.test([el.name, el.id, el.autocomplete].join(' ')) || el.type === 'email'))
      || [...document.querySelectorAll('input:not([type="password"]):not([type="hidden"])')].find((el) => !el.disabled && !el.readOnly && visible(el));
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    if (${JSON.stringify(entry.username)} && usernameInput) {
      setter.call(usernameInput, ${JSON.stringify(entry.username)});
      usernameInput.dispatchEvent(new Event('input', { bubbles: true }));
      usernameInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    setter.call(passwordInput, ${JSON.stringify(password)});
    passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
    passwordInput.dispatchEvent(new Event('change', { bubbles: true }));
    return { ok: true };
  })()`;
  try {
    const result = await webContents.executeJavaScript(script, true);
    if (result?.ok) return { ok: true };
    return { ok: false, error: 'Auf dieser Seite wurde kein sichtbares Passwortfeld gefunden.' };
  } catch {
    return { ok: false, error: 'Das Passwort konnte auf dieser Seite nicht ausgefüllt werden.' };
  }
}

function setExtensionPinned(id, pinned) {
  const extension = session.defaultSession.extensions.getAllExtensions().find((item) => item.id === id);
  if (!extension) return { ok: false, error: 'Erweiterung ist nicht aktiviert.' };
  const value = store.setExtensionPinned(extension.path, !!pinned);
  broadcastStates();
  return { ok: true, pinned: value };
}

async function removeExtension(id) {
  const extension = session.defaultSession.extensions.getAllExtensions().find((item) => item.id === id);
  const resolvedPath = extension ? path.resolve(extension.path) : String(id || '').replace(/^(?:unloaded|disabled):/, '');
  if (!store.extensions.some((item) => path.resolve(item) === resolvedPath)) return false;
  if (extension) closeExtensionPopups(extension.id);
  if (extension) session.defaultSession.extensions.removeExtension(extension.id);
  extensionLoadErrors.delete(resolvedPath);
  store.removeExtension(resolvedPath);
  broadcastStates();
  return true;
}

async function setExtensionEnabled(id, enabled) {
  const ses = session.defaultSession;
  const extension = ses.extensions.getAllExtensions().find((item) => item.id === id);
  const resolvedPath = extension ? path.resolve(extension.path) : String(id || '').replace(/^(?:unloaded|disabled):/, '');
  const storedPath = store.extensions.find((item) => path.resolve(item) === resolvedPath);
  if (!storedPath) return { ok: false, error: 'Erweiterung nicht gefunden.' };
  if (!enabled) {
    closeExtensionPopups(id);
    if (extension) ses.extensions.removeExtension(extension.id);
    store.setExtensionEnabled(storedPath, false);
    broadcastStates();
    return { ok: true };
  }
  try {
    await ses.extensions.loadExtension(storedPath);
    store.setExtensionEnabled(storedPath, true);
    extensionLoadErrors.delete(resolvedPath);
    broadcastStates();
    return { ok: true };
  } catch (error) {
    extensionLoadErrors.set(resolvedPath, String(error.message || error).slice(0, 220));
    broadcastStates();
    return { ok: false, error: `Erweiterung konnte nicht aktiviert werden: ${String(error.message || error).slice(0, 220)}` };
  }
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
    getBlockedCount: () => getBlockedCount(ses),
    getExtensions: () => (isPrivate ? [] : getExtensionList()),
    openExtension: (id) => (isPrivate ? { ok: false, error: 'Erweiterungen sind im privaten Fenster nicht verfügbar.' } : openExtensionPage(win, id)),
    openExtensionOptions: (id) => (isPrivate ? { ok: false, error: 'Erweiterungen sind im privaten Fenster nicht verfügbar.' } : openExtensionPage(win, id, true)),
    setExtensionPinned: (id, pinned) => (isPrivate ? { ok: false, error: 'Erweiterungen sind im privaten Fenster nicht verfügbar.' } : setExtensionPinned(id, pinned)),
    addExtension: () => (isPrivate ? { ok: false, error: 'Erweiterungen können nicht im privaten Fenster verwaltet werden.' } : addExtension(win)),
    importChromeExtensions: () => (isPrivate ? { ok: false, error: 'Erweiterungen können nicht im privaten Fenster verwaltet werden.' } : importChromeExtensions(win)),
    setExtensionEnabled: (id, enabled) => (isPrivate ? { ok: false, error: 'Erweiterungen können nicht im privaten Fenster verwaltet werden.' } : setExtensionEnabled(id, enabled)),
    removeExtension: (id) => (isPrivate ? false : removeExtension(id)),
    listPasswords: () => (isPrivate ? { entries: [], error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : listPasswords()),
    passwordsForOrigin: (origin) => (isPrivate ? { entries: [], error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : passwordsForOrigin(origin)),
    importPasswords: () => (isPrivate ? { ok: false, error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : importPasswordCsv(win)),
    deletePassword: (id) => (isPrivate ? { ok: false, error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : passwordVault?.delete(id).then((deleted) => deleted ? { ok: true } : { ok: false, error: 'Passwort nicht gefunden.' }) || { ok: false, error: passwordVaultError || 'Der Passwortspeicher ist nicht verfügbar.' }),
    copyPassword: (id) => (isPrivate ? { ok: false, error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : copyPassword(id)),
    fillPassword: (tab, id) => (isPrivate ? { ok: false, error: 'Der Passwortspeicher ist im privaten Fenster nicht verfügbar.' } : fillPassword(win, tab, id))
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
    if (msg.type === 'settings-set') {
      applyTheme();
      if (msg.patch && Object.hasOwn(msg.patch, 'spellCheckerLanguage')) {
        for (const browser of controllers.values()) applySpellChecker(browser.session);
      }
    }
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

  app.whenReady().then(async () => {
    store = new Store(app.getPath('userData'));
    try {
      passwordVault = await new PasswordVault(path.join(app.getPath('userData'), 'password-vault.json'), safeStorage).init();
    } catch (error) {
      passwordVault = null;
      passwordVaultError = 'Verschlüsselte Passwortspeicherung ist auf diesem Gerät nicht verfügbar. Es wurden keine Passwörter gespeichert.';
      console.warn('[SkyBrowser] Passwortspeicher wurde aus Sicherheitsgründen deaktiviert:', String(error.message || error).slice(0, 180));
    }
    updater.initialize();
    Menu.setApplicationMenu(null);
    applyTheme();

    setupSession(session.defaultSession);
    await loadStoredExtensions();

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
        let loadedExtensionUrl = false;
        try {
          const parsed = new URL(url);
          loadedExtensionUrl = parsed.protocol === 'chrome-extension:'
            && session.defaultSession.extensions.getAllExtensions().some((extension) => extension.id === parsed.hostname || extension.dynamicId === parsed.hostname);
        } catch { /* invalid navigation URL */ }
        if (!/^(https?|file|view-source|data):/i.test(url) && !loadedExtensionUrl) {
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
