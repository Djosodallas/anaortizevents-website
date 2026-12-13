// Serves the static site and handles POST /api/inquiry and POST /api/onboarding by emailing Ana.
// Email goes out through Cloudflare Email Routing's send_email binding (INQUIRY_EMAIL),
// from inquiries@anaortiz.events to the verified address anaortizevents@gmail.com.
import { EmailMessage } from 'cloudflare:email';

const TO = 'anaortizevents@gmail.com';
const FROM = 'inquiries@anaortiz.events';
const CANONICAL_HOST = 'www.anaortiz.events';
const ONBOARDING_LIMITS = {
  type: 20, name: 120, partner: 120, email: 200, phone: 40, contact_pref: 20, language: 20,
  date: 20, venue: 200, ceremony: 200, start: 10, end: 10, guests: 10,
  contact2: 300, party: 600, vendors: 3000, moments: 3000, notes: 4000,
};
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
    if (url.pathname === '/api/inquiry' || url.pathname === '/api/onboarding') {
      if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405);
      return url.pathname === '/api/inquiry' ? handleInquiry(request, env) : handleOnboarding(request, env);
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

// Client onboarding form (/onboarding, /es/bienvenida): booked clients send the details
// Ana needs to run their day. Emailed to Ana the same way as an inquiry.
async function handleOnboarding(request, env) {
  let data;
  try {
    data = await request.json();
  } catch {
    return json({ error: 'The form data could not be read.' }, 400);
  }
  if (data.company) return json({ ok: true });
  if (Number(data.elapsed) < 3000) return json({ ok: true });

  const f = {};
  for (const [key, max] of Object.entries(ONBOARDING_LIMITS)) {
    f[key] = String(data[key] ?? '').trim().slice(0, max);
  }
  const es = data.lang === 'es';
  const missing = ['name', 'email', 'type', 'date'].filter((k) => !f[k]);
  if (missing.length) return json({ error: es ? 'Agrega tu nombre, correo, tipo de evento y fecha.' : `Add your ${missing.join(', ')}.` }, 400);
  if (!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(f.email)) return json({ error: es ? 'Revisa tu correo electrónico.' : 'Check the email address.' }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date)) return json({ error: es ? 'Revisa la fecha del evento.' : 'Check the event date.' }, 400);

  const kind = { wedding: 'Wedding', quinceanera: 'Quinceañera', other: 'Event' }[f.type] || 'Event';
  const prettyDate = new Date(`${f.date}T12:00:00Z`).toLocaleDateString('en-US', { dateStyle: 'long', timeZone: 'UTC' });
  const pref = { call: 'Call', text: 'Text', email: 'Email' }[f.contact_pref];
  const lang = { en: 'English', es: 'Spanish', both: 'English and Spanish' }[f.language];
  const section = (title, rows) => {
    const body = rows.filter(Boolean);
    return body.length ? ['', `— ${title} —`, ...body] : [];
  };
  const row = (label, value) => (value ? `${label}: ${value}` : null);
  const block = (label, value) => (value ? `${label}:\n${value}` : null);
  const lines = [
    `Client onboarding form from anaortiz.events (${kind.toLowerCase()}, ${prettyDate})`,
    ...section('About them', [
      row('Name', f.name), row('Couple / quinceañera', f.partner), row('Email', f.email), row('Phone', f.phone),
      row('Best way to reach them', pref), row('Language', lang),
      row('Form submitted from', es ? 'the Spanish site' : 'the English site'),
    ]),
    ...section('The event', [
      row('Event type', kind), row('Event date', prettyDate), row('Venue', f.venue),
      row('Ceremony location (if different)', f.ceremony), row('Start time', f.start), row('End time', f.end),
      row('Expected guests', f.guests),
    ]),
    ...section('Day-of people', [
      block('Another person Ana can reach on the day', f.contact2),
      block('Wedding party / court', f.party),
    ]),
    ...section('Vendors', [block('Vendors and their contact info', f.vendors)]),
    ...section('Their day', [
      block('Traditions and must-have moments', f.moments),
      block('Anything else Ana should know', f.notes),
    ]),
    '',
    'Reply to this email to answer them directly.',
  ];

  const raw = buildMime({
    from: `Ana Ortiz Events Website <${FROM}>`,
    to: TO,
    replyTo: `${sanitizeHeader(f.name)} <${f.email}>`,
    subject: `Onboarding form: ${f.name}, ${kind.toLowerCase()} ${prettyDate}`,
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
