'use strict';

const fs = require('fs');
const path = require('path');
const { app } = require('electron');

function createUpdater({ broadcast }) {
  let autoUpdater = null;
  let checking = false;
  let state = {
    status: 'unconfigured',
    message: 'Automatische Updates sind für diese Ausgabe noch nicht eingerichtet.',
    version: null,
    percent: 0
  };

  function publish(next) {
    state = { ...state, ...next };
    broadcast({ type: 'update-status', update: { ...state } });
  }

  function getStatus() {
    return { ...state };
  }

  function initialize() {
    if (!app.isPackaged) {
      publish({ status: 'development', message: 'Update-Prüfung ist nur in einer installierten Ausgabe verfügbar.' });
      return false;
    }

    const metadata = path.join(process.resourcesPath, 'app-update.yml');
    if (!fs.existsSync(metadata)) {
      publish({ status: 'unconfigured', message: 'Kein Update-Feed in dieser Ausgabe konfiguriert.' });
      return false;
    }

    try {
      ({ autoUpdater } = require('electron-updater'));
      autoUpdater.allowDowngrade = false;
      autoUpdater.autoDownload = true;
      autoUpdater.autoInstallOnAppQuit = true;
      autoUpdater.allowPrerelease = false;

      autoUpdater.on('checking-for-update', () => {
        checking = true;
        publish({ status: 'checking', message: 'Suche nach Updates …', percent: 0 });
      });
      autoUpdater.on('update-available', (info) => {
        publish({ status: 'available', message: `Update ${info.version} gefunden; Download startet …`, version: info.version, percent: 0 });
      });
      autoUpdater.on('update-not-available', () => {
        checking = false;
        publish({ status: 'current', message: 'SkyBrowser ist auf dem neuesten verfügbaren Stand.', version: null, percent: 0 });
      });
      autoUpdater.on('download-progress', (progress) => {
        publish({
          status: 'downloading',
          message: `Update wird geladen: ${Math.max(0, Math.min(100, Math.floor(progress.percent || 0)))} %`,
          percent: Math.max(0, Math.min(100, Math.floor(progress.percent || 0)))
        });
      });
      autoUpdater.on('update-downloaded', (info) => {
        checking = false;
        publish({ status: 'downloaded', message: `Update ${info.version} ist bereit. Zum Installieren SkyBrowser neu starten.`, version: info.version, percent: 100 });
      });
      autoUpdater.on('error', (error) => {
        checking = false;
        console.error('[SkyBrowser] Update-Prüfung fehlgeschlagen:', error);
        publish({ status: 'error', message: 'Update-Prüfung fehlgeschlagen. Bitte später erneut versuchen.', percent: 0 });
      });

      const check = () => {
        if (checking || !autoUpdater) return;
        checking = true;
        autoUpdater.checkForUpdates().catch((error) => {
          checking = false;
          console.error('[SkyBrowser] Update-Prüfung fehlgeschlagen:', error);
          publish({ status: 'error', message: 'Update-Prüfung fehlgeschlagen. Bitte später erneut versuchen.', percent: 0 });
        });
      };

      const initialTimer = setTimeout(check, 12000);
      if (initialTimer.unref) initialTimer.unref();
      const interval = setInterval(check, 12 * 60 * 60 * 1000);
      if (interval.unref) interval.unref();
      return true;
    } catch (error) {
      console.error('[SkyBrowser] Updater konnte nicht geladen werden:', error);
      publish({ status: 'error', message: 'Der Updater konnte nicht gestartet werden.' });
      return false;
    }
  }

  async function checkNow() {
    if (!autoUpdater) {
      return { ...state };
    }
    if (!checking) {
      checking = true;
      publish({ status: 'checking', message: 'Suche nach Updates …', percent: 0 });
      try {
        await autoUpdater.checkForUpdates();
      } catch (error) {
        checking = false;
        console.error('[SkyBrowser] Manuelle Update-Prüfung fehlgeschlagen:', error);
        publish({ status: 'error', message: 'Update-Prüfung fehlgeschlagen. Bitte später erneut versuchen.', percent: 0 });
      }
    }
    return getStatus();
  }

  function installDownloaded() {
    if (!autoUpdater || state.status !== 'downloaded') return false;
    autoUpdater.quitAndInstall(false, true);
    return true;
  }

  return { initialize, getStatus, checkNow, installDownloaded };
}

module.exports = { createUpdater };
