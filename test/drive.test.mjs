// node --test test/ : the website's Drive client, and the Apps Script itself, against fakes (no network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { saveToDrive, driveConfigured } from '../drive.js';

const env = { DRIVE_WEBAPP_URL: 'https://script.google.com/macros/s/X/exec', DRIVE_WEBAPP_SECRET: 's'.repeat(32) };
const payload = { folderName: 'Sofía', docTitle: 'Form', heading: 'H', subtitle: 'S', sections: [{ title: 'T', rows: [{ label: 'L', value: 'V' }] }] };

test('not configured: skipped', async () => {
  assert.equal(driveConfigured({}), false);
  assert.equal(await saveToDrive({}, payload), null);
});

test('posts the payload with the secret and returns the links', async () => {
  let seen;
  const fn = async (url, init) => { seen = { url, init }; return new Response(JSON.stringify({ ok: true, folderUrl: 'F', docUrl: 'D' })); };
  assert.deepEqual(await saveToDrive(env, payload, fn), { folderUrl: 'F', docUrl: 'D' });
  assert.equal(seen.url, env.DRIVE_WEBAPP_URL);
  const sent = JSON.parse(seen.init.body);
  assert.equal(sent.token, env.DRIVE_WEBAPP_SECRET);
  assert.equal(sent.folderName, 'Sofía');
});

test('script errors and non-JSON replies throw', async () => {
  await assert.rejects(saveToDrive(env, payload, async () => new Response(JSON.stringify({ ok: false, error: 'unauthorized' }))), /unauthorized/);
  await assert.rejects(saveToDrive(env, payload, async () => new Response('<html>Sign in</html>', { status: 200 })), /unexpected response/);
});

// ---- the Apps Script itself, with fake DriveApp / DocumentApp ----
function runScript(body, { existing = false } = {}) {
  const log = { folders: [], doc: [], moved: null };
  const mkFolder = (name) => ({ name, getUrl: () => `https://drive/${name}`, createFolder: (n) => { log.folders.push(`${name}/${n}`); return mkFolder(n); } });
  const parent = {
    getFoldersByName: (n) => { const hit = existing ? [mkFolder(n)] : []; return { hasNext: () => hit.length > 0, next: () => hit[0] }; },
    createFolder: (n) => { log.folders.push(n); return mkFolder(n); },
  };
  const para = (t) => { const p = { t, setText(x) { this.t = x; log.doc.push(x); }, setHeading() {}, editAsText: () => ({ setBold: () => p }) }; return p; };
  const first = para('');
  const ctx = {
    JSON, String, Number, Object, Array,
    ContentService: { createTextOutput: (s) => ({ s, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    DriveApp: {
      getFolderById: () => parent,
      getFileById: () => ({ moveTo: (f) => { log.moved = f.name; }, getUrl: () => 'https://docs/DOC', setTrashed: () => { log.trashed = true; } }),
    },
    DocumentApp: {
      ParagraphHeading: { HEADING1: 1, HEADING2: 2, NORMAL: 0 },
      create: () => ({ getId: () => 'ID', saveAndClose() {}, getBody: () => ({ getParagraphs: () => [first], appendParagraph: (t) => { log.doc.push(t); return para(t); } }) }),
    },
  };
  vm.createContext(ctx);
  vm.runInContext(readFileSync(new URL('../apps-script/Code.gs', import.meta.url), 'utf8').replace("'PASTE_SECRET_HERE'", `'${env.DRIVE_WEBAPP_SECRET}'`).replace('const SECRET', 'var SECRET').replace('const PARENT', 'var PARENT').replace('const SUBFOLDERS', 'var SUBFOLDERS'), ctx);
  const res = vm.runInContext('doPost', ctx)({ postData: { contents: JSON.stringify(body) } });
  return { out: JSON.parse(res.s), log };
}

test('script: rejects a missing or wrong secret and creates nothing', () => {
  const r = runScript({ ...payload, token: 'nope' });
  assert.equal(r.out.ok, false);
  assert.equal(r.out.error, 'unauthorized');
  assert.deepEqual(r.log.folders, []);
  assert.equal(runScript({ ...payload }).out.ok, false);
});

test('script: new client gets a folder, Contract and Photos subfolders, and a Doc inside', () => {
  const r = runScript({ ...payload, folderName: 'Sofía / Ramírez', token: env.DRIVE_WEBAPP_SECRET });
  assert.equal(r.out.ok, true);
  assert.deepEqual(r.log.folders, ['Sofía Ramírez', 'Sofía Ramírez/Contract', 'Sofía Ramírez/Photos']);
  assert.equal(r.log.moved, 'Sofía Ramírez');
  assert.equal(r.out.docUrl, 'https://docs/DOC');
  assert.ok(r.log.doc.includes('V'));
});

test('script: an existing client folder is reused, not duplicated', () => {
  const r = runScript({ ...payload, token: env.DRIVE_WEBAPP_SECRET }, { existing: true });
  assert.equal(r.out.ok, true);
  assert.deepEqual(r.log.folders, []);
});

test('script: a failure while building the Doc trashes the half-built Doc', () => {
  // a section without rows is fine, but a null section title forces an error path
  const r = runScript({ ...payload, sections: [null], token: env.DRIVE_WEBAPP_SECRET });
  assert.equal(r.out.ok, false);
  assert.equal(r.log.trashed, true);
});
