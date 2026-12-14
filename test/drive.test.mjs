// node --test test/  : checks the Drive module against a fake Google (no network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createVerify } from 'node:crypto';
import { saveToDrive, safeName, driveConfigured } from '../drive.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const env = { GOOGLE_SA_EMAIL: 'sa@proj.iam.gserviceaccount.com', GOOGLE_SA_PRIVATE_KEY: pem.replace(/\n/g, '\\n'), DRIVE_PARENT_FOLDER_ID: 'PARENT' };

function fakeGoogle({ existing = null } = {}) {
  const calls = [];
  const fn = async (url, init = {}) => {
    url = String(url);
    calls.push({ url, init });
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status });
    if (url.startsWith('https://oauth2.googleapis.com/token')) return json({ access_token: 'tok' });
    if (init.headers?.authorization !== 'Bearer tok') return json({ error: { status: 'UNAUTHENTICATED' } }, 401);
    if (url.includes('/upload/')) return json({ id: 'DOC1', webViewLink: 'https://docs.google.com/document/d/DOC1/edit' });
    if (url.includes('/drive/v3/files?') && !init.method) return json({ files: existing ? [{ id: existing }] : [] });
    if (url.includes('/drive/v3/files?') && init.method === 'POST') return json({ id: 'NEWFOLDER' });
    return json({}, 404);
  };
  return { fn, calls };
}

test('not configured: skipped', async () => {
  assert.equal(driveConfigured({}), false);
  assert.equal(await saveToDrive({}, { folderName: 'x', docTitle: 'y', html: '' }), null);
});

test('creates a folder named for the client and a doc inside it; JWT is validly signed', async () => {
  const g = fakeGoogle();
  const out = await saveToDrive(env, { folderName: "Sofía O'Brien / Ramírez", docTitle: 'Form', html: '<p>hi</p>' }, g.fn);
  assert.equal(out.folderUrl, 'https://drive.google.com/drive/folders/NEWFOLDER');
  assert.equal(out.docUrl, 'https://docs.google.com/document/d/DOC1/edit');
  const tokenCall = g.calls[0];
  const jwt = new URLSearchParams(tokenCall.init.body).get('assertion');
  const [h, c, s] = jwt.split('.');
  const v = createVerify('RSA-SHA256').update(`${h}.${c}`);
  assert.ok(v.verify(publicKey, Buffer.from(s, 'base64url')));
  assert.equal(JSON.parse(Buffer.from(c, 'base64url')).iss, env.GOOGLE_SA_EMAIL);
  const create = g.calls.find((x) => x.init.method === 'POST' && x.init.body?.includes?.('"mimeType":"application/vnd.google-apps.folder"'));
  assert.equal(JSON.parse(create.init.body).name, "Sofía O'Brien Ramírez");
  assert.deepEqual(JSON.parse(create.init.body).parents, ['PARENT']);
  const subs = g.calls
    .filter((x) => x.init.method === 'POST' && x.init.body?.includes?.('"mimeType":"application/vnd.google-apps.folder"'))
    .map((x) => JSON.parse(x.init.body))
    .filter((b) => b.parents[0] === 'NEWFOLDER')
    .map((b) => b.name);
  assert.deepEqual(subs, ['Contract', 'Photos']);
  const find = g.calls.find((x) => x.url.includes('q='));
  assert.match(new URL(find.url).searchParams.get('q'), /name = 'Sofía O\\'Brien Ramírez'/);
});

test('reuses an existing client folder', async () => {
  const g = fakeGoogle({ existing: 'OLD' });
  const out = await saveToDrive(env, { folderName: 'Sofia', docTitle: 'Form', html: 'x' }, g.fn);
  assert.equal(out.folderId, 'OLD');
  assert.ok(!g.calls.some((c) => c.init.method === 'POST' && c.url.includes('googleapis.com/drive/v3/files?')));
});

test('Drive error surfaces as a thrown error', async () => {
  await assert.rejects(saveToDrive(env, { folderName: 'S', docTitle: 'F', html: '' }, async () => new Response('{}', { status: 500 })), /sign-in failed/);
});

test('safeName strips slashes', () => assert.equal(safeName('a/b\\c\n d'), 'a b c d'));
