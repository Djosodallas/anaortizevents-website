const ES = (document.documentElement.lang || '').startsWith('es');
const L = ES ? {
  close: 'Cerrar', menu: 'Menú', sending: 'Enviando…', send: 'Enviar a Ana',
  missing: (m) => `Agrega ${m} para que Ana pueda revisar su agenda.`,
  and: ', ',
  thanks: (n) => `¡Enviado! Gracias, ${n}.`,
  got: (e) => `Ana ya tiene tus datos y te responderá a ${e} con su disponibilidad y una cotización. ¿La necesitas antes? Llama o manda mensaje al 469-970-4473.`,
  failed: 'Tu mensaje no se envió. <a href="#" class="mailto-fallback">Envíalo desde tu app de correo</a> o llama al 469-970-4473.',
  locale: 'es-MX',
  badPhone: 'Escribe un teléfono completo de 10 dígitos, como (214) 555-0123.',
  missingOnb: (m) => `Completa los campos obligatorios: ${m}.`,
  gotOnb: (e) => `Ana ya tiene tus datos y te escribirá a ${e} si necesita algo más. ¿Algo urgente? Llama o manda mensaje al 469-970-4473.`,
  f: { name: 'Nombre', type: 'Tipo de evento', quince: 'Novios / quinceañera', email: 'Correo', phone: 'Teléfono', date: 'Fecha del evento', venue: 'Salón', subject: 'Consulta de evento', onbSubject: 'Formulario de clientes' },
} : {
  close: 'Close', menu: 'Menu', sending: 'Sending…', send: 'Send to Ana',
  missing: (m) => `Add your ${m} so Ana can check her calendar.`,
  and: ', ',
  thanks: (n) => `Sent. Thank you, ${n}!`,
  got: (e) => `Ana has your details and will get back to you at ${e} with availability and pricing. Need her sooner? Call or text 469-970-4473.`,
  failed: 'Your message didn’t go through. <a href="#" class="mailto-fallback">Send it from your email app instead</a> or call 469-970-4473.',
  locale: 'en-US',
  badPhone: 'Please enter a full 10-digit phone number, like (214) 555-0123.',
  missingOnb: (m) => `Complete the required fields: ${m}.`,
  gotOnb: (e) => `Ana has your details and will reach out at ${e} if she needs anything else. Anything urgent? Call or text 469-970-4473.`,
  f: { name: 'Name', type: 'Event type', quince: 'Couple / quinceañera', email: 'Email', phone: 'Phone', date: 'Event date', venue: 'Venue', subject: 'Event inquiry', onbSubject: 'Client form' },
};

// Phone boxes format themselves as (214) 555-0123 while typing; only real 10-digit US numbers pass.
const phoneDigits = (v) => { let d = String(v).replace(/\D/g, ''); if (d.length > 10 && d[0] === '1') d = d.slice(1); return d.slice(0, 10); };
const formatPhone = (v) => {
  const d = phoneDigits(v);
  if (d.length < 4) return d.length ? `(${d}` : '';
  if (d.length < 7) return `(${d.slice(0, 3)}) ${d.slice(3)}`;
  return `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`;
};
const validPhone = (v) => { const d = phoneDigits(v); return d.length === 10 && /^[2-9]\d{2}[2-9]\d{6}$/.test(d) && !/^(\d)\1{9}$/.test(d); };
document.querySelectorAll('input[type="tel"]').forEach((el) => {
  el.setAttribute('inputmode', 'tel');
  el.setAttribute('maxlength', '14');
  if (!el.placeholder) el.placeholder = '(214) 555-0123';
  el.addEventListener('input', () => { el.value = formatPhone(el.value); });
});

// Google Analytics events. The GA4 tag itself is in <head> (see build.mjs).
// Fire-and-forget: never delays a tap or the form.
function track(name, params = {}) {
  if (typeof window.gtag === 'function') window.gtag('event', name, { page_language: ES ? 'es' : 'en', ...params });
}

// Taps on Ana's own phone, text and email links (vendors' numbers are not counted).
const CONTACT = { tel: 'contact_phone', sms: 'contact_sms', mailto: 'contact_email' };
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="tel:+14699704473"], a[href^="sms:+14699704473"], a[href^="mailto:anaortizevents@gmail.com"]');
  if (!a) return;
  track(CONTACT[a.protocol.slice(0, -1)], {
    link_location: a.closest('.site-footer') ? 'footer' : a.closest('.hero-actions') ? 'hero' : 'page_body',
  });
});

// Mobile menu
const toggle = document.querySelector('.menu-toggle');
const nav = document.getElementById('site-nav');
if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? (toggle.dataset.open || L.close) : (toggle.dataset.closed || L.menu);
  });
}

// Inquiry form: validates, then posts to /api/inquiry, which emails Ana.
// If sending fails, falls back to opening the visitor's email app pre-filled.
// The quinceañera presentation form (/client-portal, /es/portal-de-clientes) reuses this handler and posts to /api/presentation.
const form = document.getElementById('inquiry') || document.getElementById('presentation');
if (form) {
  const onboarding = form.id === 'presentation';
  const error = form.querySelector('.form-error');
  const started = Date.now();
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const missing = [];
    form.querySelectorAll('[required]:not(:disabled)').forEach((input) => {
      const bad = !input.value.trim() || (input.type === 'email' && !input.checkValidity());
      input.setAttribute('aria-invalid', String(bad));
      if (bad) {
        const label = input.closest('.field').querySelector('span').firstChild.textContent.trim();
        missing.push(ES && !onboarding ? ({ email: 'tu correo', date: 'la fecha del evento', type: 'el tipo de evento' }[input.name] || 'tu nombre') : label.toLowerCase());
      }
    });
    if (missing.length) {
      error.textContent = (onboarding ? L.missingOnb : L.missing)(missing.join(L.and));
      error.hidden = false;
      const firstBad = form.querySelector('[aria-invalid="true"]');
      form.dispatchEvent(new CustomEvent('showfield', { detail: firstBad }));
      firstBad.focus();
      return;
    }
    const badPhone = [...form.querySelectorAll('input[type="tel"]:not(:disabled)')].find((el) => el.value.trim() && !validPhone(el.value));
    if (badPhone) {
      badPhone.setAttribute('aria-invalid', 'true');
      error.textContent = L.badPhone;
      error.hidden = false;
      form.dispatchEvent(new CustomEvent('showfield', { detail: badPhone }));
      badPhone.focus();
      return;
    }
    error.hidden = true;
    const d = Object.fromEntries(new FormData(form));
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = L.sending;
    try {
      const res = await fetch(form.dataset.endpoint || '/api/inquiry', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ ...d, lang: ES ? 'es' : 'en', elapsed: Date.now() - started }),
      });
      const out = await res.json().catch(() => ({}));
      if (res.ok && out.ok) {
        if (onboarding) { track('presentation_form'); try { localStorage.removeItem('ao-presentation-draft'); } catch {} }
        else track('generate_lead', { lead_type: 'contact_form', inquiry_type: d.type });
        form.innerHTML = `<div class="form-success" role="status" tabindex="-1"><h2>${L.thanks(escapeHtml(d.name.split(' ')[0]))}</h2><p>${(onboarding ? L.gotOnb : L.got)(escapeHtml(d.email))}</p></div>`;
        form.querySelector('.form-success').focus();
        return;
      }
      if (res.status === 400 && out.error) {
        error.textContent = out.error;
        error.hidden = false;
        button.disabled = false;
        button.textContent = L.send;
        return;
      }
    } catch {}
    button.disabled = false;
    button.textContent = L.send;
    error.innerHTML = L.failed;
    error.hidden = false;
    // Onboarding has many fields: the fallback email carries every filled-in answer, labelled.
    const labelOf = (el) => el.closest('.field').querySelector('span').firstChild.textContent.trim();
    const answers = onboarding
      ? [...form.elements].filter((el) => el.name && d[el.name]).map((el) => `${labelOf(el)}: ${el.tagName === 'SELECT' ? el.selectedOptions[0].textContent : d[el.name]}`)
      : null;
    const date = d.date ? new Date(d.date + 'T12:00').toLocaleDateString(L.locale, { dateStyle: 'long' }) : '';
    const lines = answers || [
      `${L.f.name}: ${d.name}`,
      d.type ? `${L.f.type}: ${form.querySelector('[name=type] option:checked').textContent}` : null,
      d.quince ? `${L.f.quince}: ${d.quince}` : null,
      `${L.f.email}: ${d.email}`,
      d.phone ? `${L.f.phone}: ${d.phone}` : null,
      `${L.f.date}: ${date}`,
      d.venue ? `${L.f.venue}: ${d.venue}` : null,
    ].filter(Boolean);
    if (d.message) lines.push('', d.message);
    const body = lines.join('\n');
    const subject = onboarding ? `${L.f.onbSubject}: ${d.quince || d.w_couple}` : `${L.f.subject}: ${date}`;
    error.querySelector('.mailto-fallback').href = `mailto:anaortizevents@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

// Mobile timeline motion: reveal steps, light up the current one, fill the line, parallax.
const timeline = document.querySelector('.timeline');
const mobile = window.matchMedia('(max-width: 600px)');
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
if (timeline && mobile.matches && !calm.matches) {
  const steps = [...timeline.children];
  timeline.classList.add('timeline-animated');
  const seen = new IntersectionObserver((entries) => {
    for (const en of entries) if (en.isIntersecting) en.target.classList.add('is-in');
  }, { rootMargin: '0px 0px -18% 0px' });
  steps.forEach((s) => seen.observe(s));
  const end = document.querySelector('.day-end');
  if (end) seen.observe(end);

  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = window.innerHeight;
    const focus = vh * 0.55;
    const box = timeline.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (focus - box.top) / box.height));
    timeline.style.setProperty('--progress', progress.toFixed(4));
    let active = null;
    for (const s of steps) {
      const r = s.getBoundingClientRect();
      s.style.setProperty('--shift', Math.max(-30, Math.min(30, (r.top + r.height / 2 - focus) / 10)).toFixed(2));
      if (r.top <= focus) active = s;
    }
    steps.forEach((s) => s.classList.toggle('is-active', s === active));
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
}
