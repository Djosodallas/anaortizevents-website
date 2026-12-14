// Files a submitted form in Ana's Google Drive by calling a small Google Apps Script web app
// that runs as Ana (apps-script/Code.gs). Service accounts can't create files in a personal
// Drive (no storage quota), so the script, running as her, owns the folders and Docs.
// The request carries a shared secret; the script refuses anything without it.

export function driveConfigured(env) {
  return !!(env.DRIVE_WEBAPP_URL && env.DRIVE_WEBAPP_SECRET);
}

// payload: { folderName, docTitle, heading, subtitle, sections: [{ title, rows: [{ label, value }] }] }
export async function saveToDrive(env, payload, doFetch = fetch) {
  if (!driveConfigured(env)) return null;
  const res = await doFetch(env.DRIVE_WEBAPP_URL, {
    method: 'POST',
    // text/plain keeps this a "simple" request; Apps Script reads the raw body either way
    headers: { 'content-type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ ...payload, token: env.DRIVE_WEBAPP_SECRET }),
    redirect: 'follow',
    signal: AbortSignal.timeout(25000),
  });
  const out = await res.json().catch(() => null);
  if (!res.ok || !out || !out.ok) throw new Error(`Drive filing failed (${res.status} ${(out && out.error) || 'unexpected response'})`);
  return { folderUrl: out.folderUrl, docUrl: out.docUrl };
}
