'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');

const MAX_ENTRIES = 10_000;
const SCHEMA_VERSION = 1;

function parseCsvRecords(input) {
  const text = String(input ?? '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let afterQuote = false;
  let malformed = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i += 1; }
        else { quoted = false; afterQuote = true; }
      } else field += ch;
      continue;
    }
    if (afterQuote && ch !== ',' && ch !== '\r' && ch !== '\n') {
      // RFC4180 permits no characters after a closing quote before delimiter.
      malformed = true;
    }
    if (ch === '"') {
      if (field.length !== 0 || afterQuote) malformed = true;
      else quoted = true;
    } else if (ch === ',') {
      row.push(field); field = ''; afterQuote = false;
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field); rows.push({ fields: row, malformed });
      row = []; field = ''; afterQuote = false; malformed = false;
    } else field += ch;
  }
  if (quoted) malformed = true;
  if (field.length || row.length || afterQuote || malformed) {
    row.push(field); rows.push({ fields: row, malformed });
  }
  return rows;
}

function parseChromePasswordsCsv(csv) {
  const records = parseCsvRecords(csv);
  if (!records.length) return { rows: [], skipped: 0 };
  const header = records[0].fields.map((v) => v.trim().toLowerCase());
  const indexes = Object.fromEntries(['url', 'username', 'password', 'name', 'note'].map((key) => [key, header.indexOf(key)]));
  if (['url', 'username', 'password'].some((key) => indexes[key] < 0)) {
    throw new Error('CSV must include url, username, and password columns');
  }
  const rows = [];
  let skipped = 0;
  for (const record of records.slice(1)) {
    if (record.malformed) { skipped += 1; continue; }
    if (record.fields.every((v) => v === '')) continue;
    const value = (key) => indexes[key] >= 0 ? (record.fields[indexes[key]] ?? '') : '';
    const password = value('password');
    if (!password) { skipped += 1; continue; }
    try {
      const parsed = new URL(value('url'));
      if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
        skipped += 1; continue;
      }
      rows.push({ name: value('name'), url: parsed.origin, username: value('username'), password, note: value('note') });
    } catch { skipped += 1; }
  }
  return { rows, skipped };
}

function validEntry(entry) {
  if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id ||
      typeof entry.name !== 'string' || typeof entry.origin !== 'string' ||
      typeof entry.username !== 'string' || typeof entry.password !== 'string' || !entry.password ||
      typeof entry.note !== 'string') return false;
  try {
    const url = new URL(entry.origin);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && url.origin === entry.origin;
  } catch { return false; }
}

function metadata(entry) {
  return { id: entry.id, name: entry.name, origin: entry.origin, username: entry.username, note: entry.note };
}

class PasswordVault {
  constructor(filePath, safeStorage) {
    this.filePath = filePath;
    this.safeStorage = safeStorage;
    this.entries = [];
    this.initialized = false;
  }

  async init() {
    if (!this.safeStorage || typeof this.safeStorage.isAsyncEncryptionAvailable !== 'function' ||
        !(await this.safeStorage.isAsyncEncryptionAvailable())) {
      throw new Error('Asynchronous safe storage encryption is unavailable');
    }
    let text;
    try { text = await fs.readFile(this.filePath, 'utf8'); }
    catch (error) { if (error.code === 'ENOENT') { this.entries = []; this.initialized = true; return this; } throw error; }
    let envelope;
    try { envelope = JSON.parse(text); } catch { throw new Error('Invalid encrypted vault envelope'); }
    if (!envelope || envelope.version !== SCHEMA_VERSION || typeof envelope.data !== 'string' || !envelope.data) {
      throw new Error('Unsupported or invalid encrypted vault envelope');
    }
    let decryptResult;
    try { decryptResult = await this.safeStorage.decryptStringAsync(Buffer.from(envelope.data, 'base64')); }
    catch { throw new Error('Unable to decrypt password vault'); }
    const decrypted = typeof decryptResult === 'string' ? decryptResult : decryptResult?.result;
    if (typeof decrypted !== 'string') throw new Error('Invalid safe storage decryption result');
    let payload;
    try { payload = JSON.parse(decrypted); } catch { throw new Error('Invalid decrypted vault data'); }
    if (!payload || payload.version !== SCHEMA_VERSION || !Array.isArray(payload.entries) ||
        payload.entries.length > MAX_ENTRIES || !payload.entries.every(validEntry)) {
      throw new Error('Invalid password vault schema');
    }
    this.entries = payload.entries;
    this.initialized = true;
    if (decryptResult?.shouldReEncrypt) await this._save();
    return this;
  }

  _assertReady() { if (!this.initialized) throw new Error('Password vault is not initialized'); }

  async _save() {
    const plaintext = JSON.stringify({ version: SCHEMA_VERSION, entries: this.entries });
    const encrypted = await this.safeStorage.encryptStringAsync(plaintext);
    const envelope = JSON.stringify({ version: SCHEMA_VERSION, data: Buffer.from(encrypted).toString('base64') });
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(temporary, envelope, { mode: 0o600 });
      await fs.rename(temporary, this.filePath);
    } catch (error) { await fs.rm(temporary, { force: true }).catch(() => {}); throw error; }
  }

  async importRows(rows) {
    this._assertReady();
    if (!Array.isArray(rows)) throw new TypeError('Rows must be an array');
    let imported = 0;
    let skipped = 0;
    const known = new Set(this.entries.map((e) => `${e.origin}\0${e.username}\0${e.password}`));
    for (const row of rows) {
      try {
        if (!row || typeof row !== 'object' || typeof row.password !== 'string' || !row.password || typeof row.username !== 'string') { skipped += 1; continue; }
        const parsed = new URL(row.url);
        if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) { skipped += 1; continue; }
        const origin = parsed.origin;
        const key = `${origin}\0${row.username}\0${row.password}`;
        if (known.has(key)) { skipped += 1; continue; }
        if (this.entries.length >= MAX_ENTRIES) { skipped += 1; continue; }
        const entry = { id: randomUUID(), name: typeof row.name === 'string' ? row.name : '', origin, username: row.username, password: row.password, note: typeof row.note === 'string' ? row.note : '' };
        this.entries.push(entry); known.add(key); imported += 1;
      } catch { skipped += 1; }
    }
    if (imported) await this._save();
    return { imported, skipped };
  }

  async importCsv(csv) {
    const parsed = parseChromePasswordsCsv(csv);
    const result = await this.importRows(parsed.rows);
    return { imported: result.imported, skipped: result.skipped + parsed.skipped };
  }

  list() { this._assertReady(); return this.entries.map(metadata); }

  entriesForOrigin(origin) {
    this._assertReady();
    let normalized;
    try { normalized = new URL(origin).origin; } catch { return []; }
    return this.entries.filter((entry) => entry.origin === normalized).map(metadata);
  }

  secretForOrigin(id, origin) {
    this._assertReady();
    let normalized;
    try { normalized = new URL(origin).origin; } catch { return null; }
    const entry = this.entries.find((item) => item.id === id && item.origin === normalized);
    return entry ? entry.password : null;
  }

  async delete(id) {
    this._assertReady();
    const index = this.entries.findIndex((entry) => entry.id === id);
    if (index < 0) return false;
    this.entries.splice(index, 1);
    await this._save();
    return true;
  }
}

module.exports = { PasswordVault, parseChromePasswordsCsv };
