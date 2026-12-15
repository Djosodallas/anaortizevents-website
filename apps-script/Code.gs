// Ana Ortiz Events: files each presentation form in this Google Drive.
// Runs as the account that deploys it (Ana), so every folder and Doc is owned by her.
// The website posts the answers here with a secret; anything without it is refused.

const SECRET = 'PASTE_SECRET_HERE';                 // must match the website's DRIVE_WEBAPP_SECRET
const PARENT_FOLDER_ID = 'PASTE_FOLDER_ID_HERE';    // the "Clients" folder
const SUBFOLDERS = ['Contract', 'Photos'];          // created inside each new client folder

function doGet() {
  return out_({ ok: true, service: 'Ana Ortiz Events form filer' });
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (SECRET.length < 20 || !same_(String(d.token || ''), SECRET)) return out_({ ok: false, error: 'unauthorized' });
    const lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      return out_(file_(d));
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return out_({ ok: false, error: String((err && err.message) || err) });
  }
}

function file_(d) {
  const parent = DriveApp.getFolderById(PARENT_FOLDER_ID);
  const name = clean_(d.folderName) || 'Unnamed client';
  const found = parent.getFoldersByName(name);
  let folder;
  if (found.hasNext()) {
    folder = found.next();
  } else {
    folder = parent.createFolder(name);
    SUBFOLDERS.forEach(function (s) { folder.createFolder(s); });
  }

  const doc = DocumentApp.create(clean_(d.docTitle) || 'Form');
  const id = doc.getId();
  try {
    const body = doc.getBody();
    const first = body.getParagraphs()[0];
    first.setText(String(d.heading || name));
    first.setHeading(DocumentApp.ParagraphHeading.HEADING1);
    if (d.subtitle) add_(body, d.subtitle, DocumentApp.ParagraphHeading.NORMAL, false);
    (d.sections || []).forEach(function (sec) {
      add_(body, sec.title, DocumentApp.ParagraphHeading.HEADING2, false);
      (sec.rows || []).forEach(function (r) {
        add_(body, r.label, DocumentApp.ParagraphHeading.NORMAL, true);
        add_(body, r.value, DocumentApp.ParagraphHeading.NORMAL, false);
      });
    });
    doc.saveAndClose();
    const file = DriveApp.getFileById(id);
    file.moveTo(folder);
    return { ok: true, folderUrl: folder.getUrl(), docUrl: file.getUrl() };
  } catch (err) {
    DriveApp.getFileById(id).setTrashed(true); // never leave a half-built Doc behind
    throw err;
  }
}

function add_(body, text, heading, bold) {
  const p = body.appendParagraph(String(text));
  p.setHeading(heading);
  p.editAsText().setBold(bold);
}

function clean_(s) {
  return String(s || '').replace(/[\\\/\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
}
function same_(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
