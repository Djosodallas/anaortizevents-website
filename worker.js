// Serves the static site and handles POST /api/inquiry and POST /api/presentation by emailing Ana.
// Email goes out through Cloudflare Email Routing's send_email binding (INQUIRY_EMAIL),
// from inquiries@anaortiz.events to the verified address anaortizevents@gmail.com.
import { EmailMessage } from 'cloudflare:email';
import { saveToDrive, driveConfigured } from './drive.js';

const TO = 'anaortizevents@gmail.com';
const FROM = 'inquiries@anaortiz.events';
const CANONICAL_HOST = 'www.anaortiz.events';
const LIMITS = { type: 20, name: 120, quince: 120, email: 200, phone: 40, date: 20, venue: 200, message: 4000 };

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // One canonical host: anything that isn't www.anaortiz.events (the bare domain,
    // or any other hostname that reaches this Worker) is sent to www with a 301.
    const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.hostname !== CANONICAL_HOST && !local) {
      url.hostname = CANONICAL_HOST;
      url.protocol = 'https:';
      url.port = '';
      return Response.redirect(url.toString(), 301);
    }
    if (url.pathname === '/api/inquiry' || url.pathname === '/api/presentation') {
      if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
      return url.pathname === '/api/inquiry' ? handleInquiry(request, env) : handlePresentation(request, env);
    }
    return env.ASSETS.fetch(request);
  },
};

async function handleInquiry(request, env) {
  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: 'The form data could not be read.' }, 400);
  }

  // Spam traps: hidden field must stay empty, and a human takes more than 3 seconds.
  if (data.company) return json({ ok: true });
  if (Number(data.elapsed) < 3000) return json({ ok: true });

  const f = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    f[key] = String(data[key] ?? '').trim().slice(0, max);
  }
  const missing = ['name', 'email', 'date'].filter((k) => !f[k]);
  const es = data.lang === 'es';
  if (missing.length) return json({ error: es ? 'Agrega tu nombre, correo y la fecha del evento.' : `Add your ${missing.join(', ')}.` }, 400);
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(f.email)) return json({ error: es ? 'Revisa tu correo electrónico.' : 'Check the email address.' }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return json({ error: es ? 'Revisa la fecha del evento.' : 'Check the event date.' }, 400);

  const kind = { wedding: 'Wedding', quinceanera: 'Quinceañera', other: 'Event' }[f.type] || 'Event';
  const prettyDate = new Date(`${f.date}T12:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  const lines = [
    `New ${kind.toLowerCase()} inquiry from anaortiz.events`,
    '',
    `Name: ${f.name}`,
    `Event type: ${kind}`,
    f.quince ? `Couple / quinceañera: ${f.quince}` : null,
    `Email: ${f.email}`,
    f.phone ? `Phone: ${f.phone}` : null,
    `Event date: ${prettyDate}`,
    `Language: ${es ? 'Spanish (form submitted from the Spanish site)' : 'English'}`,
    f.venue ? `Venue: ${f.venue}` : null,
    '',
    f.message ? `Message:\n${f.message}` : 'No message.',
    '',
    'Reply to this email to answer them directly.',
  ].filter((l) => l !== null);

  const raw = buildMime({
    from: `Ana Ortiz Events Website <${FROM}>`,
    to: TO,
    replyTo: `${sanitizeHeader(f.name)} <${f.email}>`,
    subject: `${kind} inquiry: ${f.name}, ${prettyDate}`,
    text: lines.join('\r\n'),
  });

  try {
    await env.INQUIRY_EMAIL.send(new EmailMessage(FROM, TO, raw));
  } catch (err) {
    console.error('send_email failed', err && err.message);
    return json({ error: 'The message could not be sent.' }, 502);
  }
  return json({ ok: true });
}

// Quinceañera presentation form (/client-portal, /es/portal-de-clientes): the court,
// sponsors, dances, songs, main contact and vendors for a booked quinceañera.
// Each field: [name, label for Ana's email, max length, type, required?].
const PRESENTATION = [
  ['The quinceañera and her family', [
    ['quince', 'Quinceañera’s name', 200, 'text', true],
    ['father', 'Father of the quinceañera', 200, 'text'],
    ['mother', 'Mother of the quinceañera', 200, 'text', true],
  ]],
  ['The court', [
    ['chambelanes', 'Chambelanes: full names', 3000, 'area'],
    ['damas', 'Damas: full names', 3000, 'area'],
  ]],
  ['Sponsors', [
    ['sponsor_crown', 'Sponsor for crown', 200, 'text'],
    ['sponsor_earrings', 'Sponsor for earrings', 200, 'text'],
    ['sponsor_necklace', 'Sponsor for necklace', 200, 'text'],
    ['sponsor_bracelet', 'Sponsor for bracelet', 200, 'text'],
    ['sponsor_ring', 'Sponsor for ring', 200, 'text'],
    ['sponsor_shoes', 'Sponsor for shoes', 200, 'text'],
    ['sponsor_surprise', 'Sponsor for surprise gift', 200, 'text'],
    ['sponsor_doll', 'Sponsor for last doll', 200, 'text'],
  ]],
  ['Dances', [
    ['siblings', 'Sibling(s) participating in the siblings dance', 3000, 'area'],
    ['padrinos', 'Padrino(s) participating in the padrino’s dance', 3000, 'area'],
    ['money_train', 'Will you be having a Baile de Dólar (Money Train)?', 5, 'yn', true],
    ['surprise_dance', 'Will she have a surprise dance?', 5, 'yn', true],
  ]],
  ['Songs (YouTube links)', [
    ['song_court', 'Court grand entrance song', 300, 'url'],
    ['song_quince', 'Quinceañera’s grand entrance song', 300, 'url'],
    ['song_gift', 'Gift presentation song', 300, 'url', true],
    ['song_father', 'Father/daughter dance song', 300, 'url'],
    ['song_mother', 'Mother/daughter dance song', 300, 'url', true],
    ['song_siblings', 'Siblings dance song', 300, 'url'],
    ['song_padrinos', 'Padrino’s dance song', 300, 'url'],
    ['song_money', 'Baile del Dólar / Money Train song', 300, 'url'],
  ]],
  ['Main point of contact', [
    ['name', 'Main point of contact', 200, 'text', true],
    ['phone', 'Phone', 40, 'tel', true],
    ['email', 'Email', 200, 'email', true],
    ['vendors', 'Vendor contact information', 3000, 'area', true],
  ]],
];

async function handlePresentation(request, env) {
  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: 'The form data could not be read.' }, 400);
  }
  if (data.company) return json({ ok: true });
  if (Number(data.elapsed) < 3000) return json({ ok: true });

  const es = data.lang === 'es';
  const f = {};
  const missing = [];
  const badLinks = [];
  for (const [, fields] of PRESENTATION) {
    for (const [key, label, max, type, required] of fields) {
      f[key] = String(data[key] ?? '').trim().slice(0, max);
      if (required && !f[key]) missing.push(label);
      if (type === 'url' && f[key] && !/^https?:\/\/[^\s<>]+$/i.test(f[key])) badLinks.push(label);
    }
  }
  if (missing.length) return json({ error: es ? 'Faltan campos obligatorios.' : `Complete the required fields: ${missing.join(', ')}.` }, 400);
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(f.email)) return json({ error: es ? 'Revisa tu correo electrónico.' : 'Check the email address.' }, 400);
  if (badLinks.length) return json({ error: es ? 'Las canciones deben ser enlaces completos de YouTube (que empiecen con https://).' : `Song entries must be full links starting with https://: ${badLinks.join(', ')}.` }, 400);

  const lines = [
    `Quinceañera presentation form from anaortiz.events (${es ? 'Spanish' : 'English'} site)`,
  ];
  for (const [title, fields] of PRESENTATION) {
    const rows = fields
      .filter(([key]) => f[key])
      .map(([key, label, , type]) => (type === 'area' ? `${label}:\n${f[key]}` : `${label}: ${f[key]}`));
    if (rows.length) lines.push('', `— ${title} —`, ...rows);
  }
  // File it in Ana's Google Drive (folder named after the quinceañera). A Drive problem
  // never loses the submission: the email below still goes out and says what happened.
  if (driveConfigured(env)) {
    try {
      const drive = await saveToDrive(env, {
        folderName: f.quince,
        docTitle: `Presentation form ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`,
        html: presentationHtml(f, es),
      });
      lines.push('', `Google Drive folder: ${drive.folderUrl}`, `This form as a Google Doc: ${drive.docUrl}`);
    } catch (err) {
      console.error('drive failed', err && err.message);
      lines.push('', 'Google Drive: this form could NOT be saved to Drive (the answers are above). Check the Drive connection.');
    }
  }
  lines.push('', 'Reply to this email to answer the main contact directly.');

  const raw = buildMime({
    from: `Ana Ortiz Events Website <${FROM}>`,
    to: TO,
    replyTo: `${sanitizeHeader(f.name)} <${f.email}>`,
    subject: `Presentation form: ${f.quince}`,
    text: lines.join('\r\n'),
  });
  try {
    await env.INQUIRY_EMAIL.send(new EmailMessage(FROM, TO, raw));
  } catch (err) {
    console.error('send_email failed', err && err.message);
    return json({ error: 'The message could not be sent.' }, 502);
  }
  return json({ ok: true });
}

function presentationHtml(f, es) {
  const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const parts = [`<h1>Quinceañera presentation: ${e(f.quince)}</h1>`, `<p>Submitted ${new Date().toUTCString()} from the ${es ? 'Spanish' : 'English'} site.</p>`];
  for (const [title, fields] of PRESENTATION) {
    const rows = fields.filter(([key]) => f[key]).map(([key, label]) => `<p><b>${e(label)}</b><br>${e(f[key]).replace(/\n/g, '<br>')}</p>`);
    if (rows.length) parts.push(`<h2>${e(title)}</h2>`, ...rows);
  }
  return `<html><body>${parts.join('')}</body></html>`;
}

function buildMime({ from, to, replyTo, subject, text }) {
  const domain = FROM.split('@')[1];
  return [
    `From: ${from}`,
    `To: ${to}`,
    `Reply-To: ${replyTo}`,
    `Subject: ${encodeHeader(subject)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    b64(text).replace(/.{76}/g, '$&\r\n'),
  ].join('\r\n');
}

function sanitizeHeader(s) {
  return s.replace(/[\r\n<>"]/g, ' ').trim() || 'Website visitor';
}
function encodeHeader(s) {
  return `=?UTF-8?B?${b64(sanitizeHeader(s))}?=`;
}
function b64(s) {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}
function json(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
}
