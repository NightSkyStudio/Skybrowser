'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { PasswordVault, parseChromePasswordsCsv } = require('../src/main/password-vault');

function fakeStorage(available = true) {
  return {
    isAsyncEncryptionAvailable: async () => available,
    encryptStringAsync: async (text) => Buffer.from(`encrypted:${text}`),
    decryptStringAsync: async (buffer) => {
      const value = buffer.toString();
      if (!value.startsWith('encrypted:')) throw new Error('not encrypted');
      return { result: value.slice('encrypted:'.length), shouldReEncrypt: false };
    },
  };
}

async function tempVault(storage = fakeStorage()) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'password-vault-'));
  const file = path.join(dir, 'vault.json');
  const vault = await new PasswordVault(file, storage).init();
  return { dir, file, vault };
}

test('CSV parser handles BOM, quoting, escaped quotes, embedded commas/newlines, and CRLF', () => {
  const csv = '\uFEFFname,url,username,password,note\r\n"Site, Inc","https://example.com/path",alice,"p,\""ass\r\nword","line one\nline two"\r\n';
  const parsed = parseChromePasswordsCsv(csv);
  assert.equal(parsed.skipped, 0);
  assert.deepEqual(parsed.rows, [{
    name: 'Site, Inc', url: 'https://example.com', username: 'alice',
    password: 'p,"ass\r\nword', note: 'line one\nline two',
  }]);
});

test('CSV parser validates headers and skips invalid URLs and missing passwords', () => {
  assert.throws(() => parseChromePasswordsCsv('url,user,password\nhttps://x.test,a,b'), /columns/);
  const parsed = parseChromePasswordsCsv('URL,Username,Password\njavascript:alert(1),a,b\nhttps://u:p@example.com,a,b\nhttps://example.com,,\nhttps://ok.test,,secret');
  assert.equal(parsed.skipped, 3);
  assert.deepEqual(parsed.rows, [{ name: '', url: 'https://ok.test', username: '', password: 'secret', note: '' }]);
});

test('persists encrypted data only, deduplicates, and exposes metadata without secrets', async (t) => {
  const { dir, file, vault } = await tempVault();
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const rows = [{ name: 'Example', url: 'https://example.com/path', username: 'alice', password: 'super-secret', note: 'private' }];
  assert.deepEqual(await vault.importRows([...rows, ...rows]), { imported: 1, skipped: 1 });
  const onDisk = await fs.readFile(file, 'utf8');
  assert.equal(onDisk.includes('super-secret'), false);
  assert.equal(onDisk.includes('alice'), false);
  const metadata = vault.list();
  assert.equal(metadata.length, 1);
  assert.equal('password' in metadata[0], false);
  assert.equal('secret' in metadata[0], false);
  assert.deepEqual(vault.entriesForOrigin('https://example.com/other'), metadata);
  assert.equal('password' in vault.entriesForOrigin('https://example.com')[0], false);
  assert.equal(vault.secretForOrigin(metadata[0].id, 'https://example.com'), 'super-secret');
  assert.equal(vault.secretForOrigin(metadata[0].id, 'https://other.test'), null);
  const reloaded = await new PasswordVault(file, fakeStorage()).init();
  assert.deepEqual(reloaded.list(), metadata);
  assert.equal(reloaded.secretForOrigin(metadata[0].id, 'https://example.com'), 'super-secret');
});

test('unavailable async encryption fails closed and does not alter existing encrypted file', async (t) => {
  const { dir, file, vault } = await tempVault();
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await vault.importRows([{ url: 'https://example.com', username: 'a', password: 'secret' }]);
  const before = await fs.readFile(file);
  await assert.rejects(new PasswordVault(file, fakeStorage(false)).init(), /unavailable/);
  assert.deepEqual(await fs.readFile(file), before);
  await assert.rejects(new PasswordVault(file, {
    isAsyncEncryptionAvailable: async () => true,
    decryptStringAsync: async () => { throw new Error('failure'); },
  }).init(), /decrypt/);
  assert.deepEqual(await fs.readFile(file), before);
});

test('delete persists removal', async (t) => {
  const { dir, file, vault } = await tempVault();
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await vault.importRows([{ url: 'http://example.com/a', username: '', password: 'secret' }]);
  const id = vault.list()[0].id;
  assert.equal(await vault.delete(id), true);
  assert.equal(vault.list().length, 0);
  assert.equal((await new PasswordVault(file, fakeStorage()).init()).list().length, 0);
});

test('re-encrypts the vault when Electron reports that the encryption key has rotated', async (t) => {
  const { dir, file, vault } = await tempVault();
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  await vault.importRows([{ url: 'https://example.com', username: 'alice', password: 'secret' }]);
  let reEncrypted = false;
  const storage = {
    isAsyncEncryptionAvailable: async () => true,
    decryptStringAsync: async (buffer) => {
      const value = buffer.toString();
      if (!value.startsWith('encrypted:')) throw new Error('not encrypted');
      return { result: value.slice('encrypted:'.length), shouldReEncrypt: true };
    },
    encryptStringAsync: async (text) => { reEncrypted = true; return Buffer.from(`rotated:${text}`); }
  };
  const rotated = await new PasswordVault(file, storage).init();
  assert.equal(rotated.list().length, 1);
  assert.equal(reEncrypted, true);
  assert.equal((await fs.readFile(file, 'utf8')).includes('secret'), false);
});
