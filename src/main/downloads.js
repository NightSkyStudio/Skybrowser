'use strict';

const { app, shell } = require('electron');
const path = require('path');
const fs = require('fs');

function uniquePath(dir, filename) {
  const safeName = String(filename || 'download').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  let target = path.join(dir, safeName);
  if (!fs.existsSync(target)) return target;
  const ext = path.extname(safeName);
  const base = path.basename(safeName, ext);
  for (let i = 1; i < 1000; i += 1) {
    target = path.join(dir, `${base} (${i})${ext}`);
    if (!fs.existsSync(target)) return target;
  }
  return path.join(dir, `${Date.now()}-${safeName}`);
}

class DownloadsManager {
  constructor() {
    this.items = [];
    this.itemsById = new Map();
    this.listeners = new Set();
    this.attached = new WeakSet();
    this.seq = 0;
    this.lastEmit = 0;
    this.pendingEmit = null;
  }

  onChange(listener) {
    this.listeners.add(listener);
  }

  emit(force = false) {
    const now = Date.now();
    if (!force && now - this.lastEmit < 200) {
      if (!this.pendingEmit) {
        this.pendingEmit = setTimeout(() => {
          this.pendingEmit = null;
          this.emit(true);
        }, 220);
      }
      return;
    }
    this.lastEmit = now;
    const snapshot = this.items.map((item) => ({ ...item }));
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch (err) {
        console.error('[SkyBrowser] Download-Listener:', err);
      }
    }
  }

  attach(ses, getSettings) {
    if (!ses || this.attached.has(ses)) return;
    this.attached.add(ses);

    ses.on('will-download', (event, item) => {
      const settings = getSettings ? getSettings() : {};
      const filename = item.getFilename() || 'download';
      const id = ++this.seq;

      const entry = {
        id,
        filename,
        url: item.getURL(),
        mime: item.getMimeType(),
        total: item.getTotalBytes(),
        received: 0,
        speed: 0,
        state: 'progressing',
        paused: false,
        started: Date.now(),
        path: '',
        canResume: false
      };

      if (settings.askDownloadPath) {
        item.setSaveDialogOptions({
          title: 'Datei speichern',
          defaultPath: path.join(app.getPath('downloads'), filename)
        });
      } else {
        const target = uniquePath(app.getPath('downloads'), filename);
        item.setSavePath(target);
        entry.path = target;
      }

      this.items.unshift(entry);
      this.itemsById.set(id, { item, entry });
      this.emit(true);

      let lastBytes = 0;
      let lastTime = Date.now();

      item.on('updated', (e, state) => {
        entry.received = item.getReceivedBytes();
        entry.total = item.getTotalBytes() || entry.total;
        entry.path = item.getSavePath() || entry.path;
        entry.paused = item.isPaused();
        entry.canResume = item.canResume();
        if (state === 'interrupted') entry.state = 'interrupted';

        const now = Date.now();
        const dt = (now - lastTime) / 1000;
        if (dt >= 0.4) {
          entry.speed = Math.max(0, (entry.received - lastBytes) / dt);
          lastBytes = entry.received;
          lastTime = now;
        }
        this.emit();
      });

      item.once('done', (e, state) => {
        entry.received = item.getReceivedBytes();
        entry.total = item.getTotalBytes() || entry.total;
        entry.path = item.getSavePath() || entry.path;
        entry.speed = 0;
        entry.state = state === 'completed' ? 'completed' : state === 'cancelled' ? 'cancelled' : 'interrupted';
        this.emit(true);
        setTimeout(() => this.itemsById.delete(id), 60 * 1000);
      });
    });
  }

  getList() {
    return this.items.map((item) => ({ ...item }));
  }

  action(op, id) {
    const record = this.itemsById.get(Number(id));
    const entry = this.items.find((it) => it.id === Number(id));

    if (op === 'clear') {
      this.items = this.items.filter((it) => it.state === 'progressing' || it.state === 'interrupted');
      this.emit(true);
      return true;
    }
    if (!entry) return false;

    switch (op) {
      case 'pause':
        if (record) record.item.pause();
        return true;
      case 'resume':
        if (record) record.item.resume();
        return true;
      case 'cancel':
        if (record) record.item.cancel();
        return true;
      case 'open':
        if (entry.path && entry.state === 'completed') shell.openPath(entry.path);
        return true;
      case 'show':
        if (entry.path) shell.showItemInFolder(entry.path);
        return true;
      case 'remove':
        if (record && (entry.state === 'progressing' || entry.state === 'interrupted')) {
          record.item.cancel();
        }
        this.items = this.items.filter((it) => it.id !== Number(id));
        this.itemsById.delete(Number(id));
        this.emit(true);
        return true;
      default:
        return false;
    }
  }

  openFolder() {
    shell.openPath(app.getPath('downloads'));
  }
}

module.exports = { DownloadsManager };
