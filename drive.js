// Saves a submitted form into Ana's Google Drive: a folder named after the client inside
// one parent folder, with the answers as a Google Doc. Runs inside the Worker.
//
// Access is a Google service account that Ana shares ONE folder with (Editor). It can see
// that folder and nothing else in her Drive. Needs three settings, see README:
//   GOOGLE_SA_EMAIL        (var)    the service account's email
//   GOOGLE_SA_PRIVATE_KEY  (secret) its private key (PEM)
//   DRIVE_PARENT_FOLDER_ID (var)    the shared "Clients" folder's id
// Missing settings = Drive is skipped (returns null); the email to Ana still goes out.

const SCOPE = 'https://www.googleapis.com/auth/drive';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const FOLDER = 'application/vnd.google-apps.folder';
const DOC = 'application/vnd.google-apps.document';
// Extra empty subfolders to create inside each new client folder, e.g. ['Contract', 'Photos'].
export const SUBFOLDERS = ['Contract', 'Photos'];

export function driveConfigured(env) {
  return !!(env.GOOGLE_SA_EMAIL && env.GOOGLE_SA_PRIVATE_KEY && env.DRIVE_PARENT_FOLDER_ID);
}

export async function saveToDrive(env, { folderName, docTitle, html }, doFetch = fetch) {
  if (!driveConfigured(env)) return null;
  const token = await accessToken(env, doFetch);
  const parent = env.DRIVE_PARENT_FOLDER_ID;
  const name = safeName(folderName) || 'Unnamed client';

  let folderId = await findFolder(token, parent, name, doFetch);
  if (!folderId) {
    folderId = await createFolder(token, parent, name, doFetch);
    for (const sub of SUBFOLDERS) await createFolder(token, folderId, sub, doFetch);
  }
  const doc = await createDoc(token, folderId, safeName(docTitle) || 'Form', html, doFetch);
  return { folderId, folderUrl: `https://drive.google.com/drive/folders/${folderId}`, docUrl: doc.webViewLink };
}

// Drive folder names: no slashes or control characters, not absurdly long.
export function safeName(s) {
  return String(s || '').replace(/[\\/\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
}

async function accessToken(env, doFetch) {
  const now = Math.floor(Date.now() / 1000);
  const jwt = await signJwt(
    { alg: 'RS256', typ: 'JWT' },
    { iss: env.GOOGLE_SA_EMAIL, scope: SCOPE, aud: TOKEN_URL, iat: now, exp: now + 3300 },
    env.GOOGLE_SA_PRIVATE_KEY,
  );
  const res = await doFetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt }),
  });
  const out = await res.json().catch(() => ({}));
  if (!res.ok || !out.access_token) throw new Error(`Google sign-in failed (${res.status} ${out.error || ''})`);
  return out.access_token;
}

async function findFolder(token, parent, name, doFetch) {
  const q = `name = '${name.replace(/[\\']/g, '\\$&')}' and '${parent}' in parents and mimeType = '${FOLDER}' and trashed = false`;
  const url = `${API}/files?${new URLSearchParams({ q, fields: 'files(id)', pageSize: '1', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' })}`;
  const out = await call(doFetch, url, { headers: auth(token) }, 'find folder');
  return out.files?.[0]?.id || null;
}

async function createFolder(token, parent, name, doFetch) {
  const out = await call(doFetch, `${API}/files?supportsAllDrives=true&fields=id`, {
    method: 'POST',
    headers: { ...auth(token), 'content-type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER, parents: [parent] }),
  }, 'create folder');
  return out.id;
}

// Uploading HTML with a Google Doc target converts it into a formatted Google Doc.
async function createDoc(token, parent, name, html, doFetch) {
  const boundary = `b${crypto.randomUUID()}`;
  const body = [
    `--${boundary}`, 'Content-Type: application/json; charset=UTF-8', '',
    JSON.stringify({ name, mimeType: DOC, parents: [parent] }),
    `--${boundary}`, 'Content-Type: text/html; charset=UTF-8', '', html,
    `--${boundary}--`, '',
  ].join('\r\n');
  return call(doFetch, `${UPLOAD}?uploadType=multipart&supportsAllDrives=true&fields=id,webViewLink`, {
    method: 'POST',
    headers: { ...auth(token), 'content-type': `multipart/related; boundary=${boundary}` },
    body,
  }, 'create doc');
}

const auth = (token) => ({ authorization: `Bearer ${token}` });
async function call(doFetch, url, init, what) {
  const res = await doFetch(url, init);
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Drive ${what} failed (${res.status} ${out.error?.status || ''})`);
  return out;
}

async function signJwt(header, claims, pem) {
  const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const input = `${enc(header)}.${enc(claims)}`;
  const der = Uint8Array.from(atob(String(pem).replace(/\\n/g, '\n').replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(input));
  return `${input}.${b64u(sig)}`;
}
