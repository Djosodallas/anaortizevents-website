// Guided, one-question-group-at-a-time version of the quinceañera presentation form.
// Progressive enhancement: without this script the form is one long page that still submits.
// Answers are saved in this browser (localStorage) so a family can leave and come back.
(() => {
  const form = document.querySelector('form[data-wizard]');
  if (!form) return;
  const ES = form.dataset.lang === 'es';
  const T = ES ? {
    stepOf: (n, t, title) => `Paso ${n} de ${t}`,
    begin: 'Comenzar', next: 'Siguiente', back: 'Atrás', review: 'Revisar mis respuestas',
    reviewTitle: 'Revisa todo antes de enviar', reviewIntro: 'Ana usará esto exactamente como está escrito. Si algo está mal, toca “Cambiar”.',
    change: 'Cambiar', empty: 'Sin respuesta', needed: 'Falta este dato', send: 'Enviar a Ana',
    needFields: 'Completa los campos marcados para continuar.',
    badLink: 'Eso no parece un enlace. Debe empezar con https://', goodLink: 'Enlace listo',
    saved: 'Se guardó automáticamente en este dispositivo.', restored: 'Recuperamos tus respuestas anteriores.', startOver: 'Empezar de nuevo',
    badEmail: 'Revisa tu correo electrónico.',
    addVendor: '+ Agregar proveedor', vName: 'Nombre del proveedor', vService: 'Tipo de servicio (DJ, fotógrafo…)', vPhone: 'Teléfono', vSocial: 'Instagram o sitio web (opcional)', vOther: 'Escribe el tipo de servicio', otherService: 'Otro…',
    services: ['DJ', 'Foto y video', 'Solo foto', 'Solo video', 'Cabina de fotos', 'Salón / local', 'Banquete / comida', 'Pastel / postres', 'Mesa de dulces', 'Florista', 'Decoración', 'Banda / música en vivo', 'Maquillaje', 'Peinado', 'Vestido / ropa', 'Renta de esmoquin / traje', 'Oficiante', 'Transporte / limusina', 'Show / entretenimiento', 'Renta de mesas y sillas', 'Luces / sonido', 'Cantinero / bar', 'Invitaciones', 'Seguridad'], badVendor: 'Completa el nombre, el servicio y un teléfono válido de cada proveedor, o quita la fila.',
    isThis: '¿Es esta la canción?', noVideo: 'No encontramos ese video. Revisa el enlace.', required: 'obligatorio', timeLeft: (m) => `Faltan unos ${m} min`, lastLook: 'Último paso: revisa todo',
    badPhone: 'Escribe un teléfono completo de 10 dígitos, como (214) 555-0123.',
    pickEvent: 'Elige tu evento para empezar', chooseAbove: 'Elige uno arriba', addName: '+ Agregar otro nombre', addPerson: '+ Agregar nombre', removeName: 'Quitar', fullName: 'Nombre completo', pasteLink: 'Pega el enlace de YouTube', eg: 'Ej.: ',
    skippedBanner: (n) => `Omitiste ${n} pregunta${n === 1 ? '' : 's'} opcional${n === 1 ? '' : 'es'}. Está bien: Ana las puede revisar contigo.`, nothingAdded: 'Nada agregado',
    addSong: '+ Agregar enlace', removeSong: 'Quitar', songsHow: 'Toca “+ Agregar enlace” en cada momento que tenga una canción.',
    noSongs: 'Aún no has agregado ninguna canción, y la música hace muy especial el gran día. ¿Seguro que quieres omitirlas por ahora?', skip: 'Omitir por ahora',
  } : {
    stepOf: (n, t, title) => `Step ${n} of ${t}`,
    begin: 'Let’s begin', next: 'Next', back: 'Back', review: 'Review my answers',
    reviewTitle: 'Look everything over before sending', reviewIntro: 'Ana will use this exactly as written. If something is wrong, tap “Change”.',
    change: 'Change', empty: 'No answer', needed: 'This one is needed', send: 'Send to Ana',
    needFields: 'Please fill in the highlighted fields to continue.',
    badLink: 'That doesn’t look like a link. It should start with https://', goodLink: 'Link looks good',
    saved: 'Saved automatically on this device.', restored: 'We brought back your earlier answers.', startOver: 'Start over',
    badEmail: 'Please check the email address.',
    addVendor: '+ Add vendor', vName: 'Vendor name', vService: 'Type of service (DJ, photographer…)', vPhone: 'Phone', vSocial: 'Instagram or website (optional)', vOther: 'Type the service', otherService: 'Other…',
    services: ['DJ', 'Photo + video', 'Photo only', 'Video only', 'Photo booth', 'Venue / hall', 'Catering / food', 'Cake / desserts', 'Candy / dessert table', 'Florist', 'Decor / decorator', 'Live band / musicians', 'Makeup artist', 'Hair stylist', 'Dress / attire', 'Tuxedo / suit rental', 'Officiant', 'Transportation / limo', 'Show / entertainment', 'Table & chair rentals', 'Lighting / sound', 'Bartender / bar', 'Invitations / stationery', 'Security'], badVendor: 'Fill in each vendor’s name, service and a valid phone, or remove the row.',
    isThis: 'Is this the song?', noVideo: 'We couldn’t find that video. Please check the link.', required: 'required', timeLeft: (m) => `About ${m} min left`, lastLook: 'Last step: look everything over',
    badPhone: 'Please enter a full 10-digit phone number, like (214) 555-0123.',
    pickEvent: 'Choose your event to begin', chooseAbove: 'Choose one above', addName: '+ Add another name', addPerson: '+ Add name', removeName: 'Remove', fullName: 'Full name', pasteLink: 'Paste YouTube link', eg: 'e.g. ',
    skippedBanner: (n) => `You skipped ${n} optional question${n === 1 ? '' : 's'}. That’s fine: Ana can go over ${n === 1 ? 'it' : 'them'} with you.`, nothingAdded: 'Nothing added',
    addSong: '+ Add song link', removeSong: 'Remove', songsHow: 'Tap “+ Add song link” on each moment that has a song.',
    noSongs: 'You haven’t added any songs yet, and music makes the big day special. Are you sure you want to skip them for now?', skip: 'Skip for now',
  };
  const KEY = 'ao-presentation-draft';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const welcome = form.querySelector('[data-welcome]');
  const allSets = [...form.querySelectorAll('fieldset.step')];
  let sets = allSets.slice(); // only the fieldsets for the chosen event (+ the shared ones)
  const eventInput = form.querySelector('[name="event"]');
  const plain = form.querySelector('.nav-plain');
  const submitBtn = plain.querySelector('button[type="submit"]');
  const hint = plain.querySelector('.form-hint');
  const formError = form.querySelector('.form-error');
  const labelOf = (el) => el.closest('.field').querySelector('span').firstChild.textContent.trim();

  // Chrome: progress bar, review panel, buttons.
  form.classList.add('wizard');
  welcome.hidden = false;
  const bar = document.createElement('div');
  bar.className = 'progress';
  bar.innerHTML = '<p class="progress-label" aria-live="polite"></p><div class="progress-track" aria-hidden="true"></div>';
  form.prepend(bar);
  const reviewEl = document.createElement('div');
  reviewEl.className = 'review';
  reviewEl.hidden = true;
  form.insertBefore(reviewEl, formError);
  const stepError = document.createElement('p');
  stepError.className = 'form-error step-error';
  stepError.setAttribute('role', 'alert');
  stepError.hidden = true;
  form.insertBefore(stepError, formError);
  const nav = document.createElement('div');
  nav.className = 'wiz-nav';
  nav.innerHTML = `<button type="button" class="btn btn-ghost wiz-back"></button><button type="button" class="btn wiz-next"></button>`;
  plain.before(nav);
  const back = nav.querySelector('.wiz-back');
  const next = nav.querySelector('.wiz-next');
  back.textContent = T.back;
  const note = document.createElement('p');
  note.className = 'draft-note';
  welcome.append(note);

  // steps: 0 welcome, 1..n fieldsets, n+1 review
  let last = sets.length + 1;
  let step = 0;

  // The first question: wedding or quinceañera. It decides which fieldsets are used.
  const cards = [...form.querySelectorAll('.event-card')];
  const applyEvent = (ev) => {
    if (eventInput) eventInput.value = ev;
    sets = allSets.filter((fs) => !fs.dataset.event || fs.dataset.event === ev);
    allSets.forEach((fs) => { fs.disabled = !!fs.dataset.event && fs.dataset.event !== ev; });
    last = sets.length + 1;
    bar.querySelector('.progress-track').innerHTML = [...sets, 0].map(() => '<span></span>').join('');
    cards.forEach((c) => { const on = c.dataset.event === ev; c.classList.toggle('on', on); c.setAttribute('aria-pressed', String(on)); });
    form.querySelectorAll('.event-details').forEach((d) => { d.hidden = d.dataset.for !== ev; });
    next.disabled = step === 0 && !ev;
    if (step === 0) next.textContent = ev ? T.begin : T.chooseAbove;
  };
  cards.forEach((c) => c.addEventListener('click', () => { applyEvent(c.dataset.event); save(); next.focus({ preventScroll: true }); }));

  const save = () => {
    try {
      const values = Object.fromEntries([...form.elements].filter((e) => e.name && e.type !== 'submit' && e.type !== 'button').map((e) => [e.name, e.value]));
      localStorage.setItem(KEY, JSON.stringify({ values, step }));
    } catch {}
  };
  const restore = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!saved) return false;
      let any = false;
      for (const [name, v] of Object.entries(saved.values || {})) {
        const el = form.elements[name];
        if (el && v) { el.value = v; any = true; }
      }
      if (any) {
        step = Math.max(saved.step || 0, 0);
        if (eventInput && !eventInput.value && saved.values && saved.values.quince) eventInput.value = 'quince'; // drafts from before the event question
        note.innerHTML = `${T.restored} <button type="button" class="linklike">${T.startOver}</button>`;
        note.querySelector('button').addEventListener('click', () => {
          try { localStorage.removeItem(KEY); } catch {}
          form.reset();
          applyEvent('');
          if (form._syncAll) form._syncAll();
          form.querySelectorAll('.link-status').forEach((s) => (s.textContent = ''));
          step = 0; note.textContent = ''; show(0);
        });
      }
      return any;
    } catch { return false; }
  };

  const validPhone = (v) => { let d = String(v).replace(/\D/g, ''); if (d.length > 10 && d[0] === '1') d = d.slice(1); return d.length === 10 && /^[2-9]\d{2}[2-9]\d{6}$/.test(d) && !/^(\d)\1{9}$/.test(d); };
  // Mark required questions (the optional ones already say "optional").
  form.querySelectorAll('[required]').forEach((el) => {
    const span = el.closest('.field')?.querySelector('span');
    if (span && !span.querySelector('small')) span.insertAdjacentHTML('beforeend', ` <small class="req">${T.required}</small>`);
  });
  const fieldsIn = (fs) => [...fs.querySelectorAll('input, textarea, select')].filter((el) => !el.closest('.name-row, .vendor-row'));
  const isBad = (el) => {
    const v = el.value.trim();
    if (el._vendorErr && el._vendorErr()) return 'vendor';
    if (el.required && !v) return 'missing';
    if (v && el.type === 'email' && !el.checkValidity()) return 'email';
    if (v && el.type === 'tel' && !validPhone(v)) return 'phone';
    if (v && el.type === 'url' && !/^https?:\/\/[^\s<>]+$/i.test(v)) return 'link';
    return '';
  };
  const focusEl = (el) => (el.hidden || el.type === 'hidden' ? el.closest('.field').querySelector('button, input:not([hidden])') : el)?.focus();
  const clearFieldError = (el) => {
    const f = el.closest('.field');
    f?.querySelectorAll('.field-error').forEach((n) => n.remove());
    f?.querySelector('.yn')?.classList.remove('is-invalid');
  };
  const fieldError = (el, kind) => {
    clearFieldError(el);
    const f = el.closest('.field');
    const msg = document.createElement('small');
    msg.className = 'field-error';
    msg.setAttribute('role', 'alert');
    msg.textContent = kind === 'link' ? T.badLink : kind === 'email' ? T.badEmail : kind === 'phone' ? T.badPhone : kind === 'vendor' ? T.badVendor : T.needed;
    f.append(msg);
    f.querySelector('.yn')?.classList.add('is-invalid');
  };
  const validateStep = (i) => {
    if (i < 1 || i > sets.length) return true;
    let first = null;
    for (const el of fieldsIn(sets[i - 1])) {
      const bad = isBad(el);
      el.setAttribute('aria-invalid', String(!!bad));
      if (bad) { fieldError(el, bad); if (!first) first = el; } else clearFieldError(el);
    }
    if (first) {
      const why = isBad(first);
      stepError.textContent = why === 'link' ? T.badLink : why === 'email' ? T.badEmail : why === 'phone' ? T.badPhone : why === 'vendor' ? T.badVendor : T.needFields;
      stepError.hidden = false;
      focusEl(first);
      return false;
    }
    stepError.hidden = true;
    return true;
  };

  const renderReview = () => {
    let skipped = 0;
    const parts = sets.map((fs, i) => {
      const rows = fieldsIn(fs).filter((el) => el.type !== 'hidden').map((el) => {
        const raw = el.value.trim();
        const shown = el.tagName === 'SELECT' ? (el.selectedOptions[0]?.value ? el.selectedOptions[0].textContent : '') : raw;
        if (!shown && !el.required) { skipped += 1; return ''; }
        const miss = !shown && el.required;
        return `<div class="rv-row${miss ? ' is-missing' : ''}"><dt>${esc(labelOf(el))}</dt><dd>${shown ? esc(shown) : `<em>${T.needed}</em>`}</dd></div>`;
      }).join('');
      return `<section class="rv-sec"><header><h3>${esc(fs.dataset.title)}</h3><button type="button" class="linklike" data-go="${i + 1}">${T.change}</button></header><dl>${rows || `<p class="rv-none">${T.nothingAdded}</p>`}</dl></section>`;
    });
    const banner = skipped ? `<p class="rv-skipped">${T.skippedBanner(skipped)}</p>` : '';
    reviewEl.innerHTML = `<h2 tabindex="-1">${T.reviewTitle}</h2><p class="step-intro">${T.reviewIntro}</p>${banner}${parts.join('')}`;
    reviewEl.querySelectorAll('[data-go]').forEach((b) => b.addEventListener('click', () => show(Number(b.dataset.go))));
  };

  function show(i, focus = true) {
    step = i;
    welcome.hidden = i !== 0;
    allSets.forEach((fs) => { fs.hidden = sets[i - 1] !== fs; });
    reviewEl.hidden = i !== last;
    if (i === last) renderReview();
    skipArmed = false;
    stepError.classList.remove('is-soft');
    stepError.hidden = true;
    formError.hidden = true;
    back.hidden = i === 0;
    next.hidden = i === last;
    plain.hidden = i !== last;
    next.textContent = i === 0 ? T.begin : i === last - 1 ? T.review : T.next;
    next.disabled = i === 0 && !(eventInput && eventInput.value);
    next.title = next.disabled ? T.pickEvent : '';
    if (next.disabled) next.textContent = T.chooseAbove;
    form.closest('.stage')?.classList.toggle('is-started', i > 0);
    submitBtn.textContent = T.send;
    bar.hidden = i === 0;
    const mins = Math.max(1, Math.round((sets.length - i + 1) * 1.5));
    bar.querySelector('.progress-label').textContent = i === 0 ? '' : `${T.stepOf(i, last)} · ${i <= sets.length ? `${sets[i - 1].dataset.title} · ${T.timeLeft(mins)}` : T.lastLook}`;
    bar.querySelectorAll('.progress-track span').forEach((s, k) => s.classList.toggle('on', k < i));
    form.dataset.step = String(i);
    save();
    if (focus) {
      const target = i === 0 ? welcome.querySelector('h2') : i === last ? reviewEl.querySelector('h2') : sets[i - 1].querySelector('legend');
      // Scroll so the step title sits just below the sticky header and progress bar, never under them.
      (i === 0 ? form : target).scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
    }
  }

  // Songs are all optional, but if the whole page is blank ask once before moving on.
  let skipArmed = false;
  const songFields = (i) => (i >= 1 && i <= sets.length ? fieldsIn(sets[i - 1]).filter((el) => el.type === 'url') : []);
  const nextLabel = () => (step === 0 ? T.begin : step === last - 1 ? T.review : T.next);
  const disarmSkip = () => {
    if (!skipArmed) return;
    skipArmed = false;
    stepError.hidden = true;
    stepError.classList.remove('is-soft');
    next.textContent = nextLabel();
  };
  next.addEventListener('click', () => {
    if (!validateStep(step)) return;
    const songs = songFields(step);
    if (songs.length && !skipArmed && songs.every((el) => !el.value.trim())) {
      skipArmed = true;
      stepError.textContent = T.noSongs;
      stepError.classList.add('is-soft');
      stepError.hidden = false;
      next.textContent = T.skip;
      return;
    }
    show(step + 1);
  });
  back.addEventListener('click', () => show(step - 1));
  // Enter moves forward instead of submitting half a form.
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && step < last && e.target.tagName !== 'TEXTAREA' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      next.click();
    }
  });
  // main.js asks us to reveal a field the final check found incomplete.
  form.addEventListener('showfield', (e) => {
    const k = sets.findIndex((fs) => fs.contains(e.detail));
    if (k >= 0) { show(k + 1, false); focusEl(e.detail); }
  });

  // Gentle live check on song links.
  const ytCache = new Map();
  form.querySelectorAll('input[type="url"]').forEach((el) => {
    const status = document.createElement('small');
    status.className = 'link-status';
    status.setAttribute('aria-live', 'polite');
    el.after(status);
    // Show the song's title and thumbnail so the family can confirm it is the right one.
    const card = document.createElement('div');
    card.className = 'yt-card';
    card.hidden = true;
    status.after(card);
    let timer = 0, seq = 0;
    const lookup = async (v, mine) => {
      try {
        const ctl = new AbortController();
        const t = setTimeout(() => ctl.abort(), 6000);
        const cached = ytCache.get(v);
        const res = cached ? null : await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(v)}`, { signal: ctl.signal });
        clearTimeout(t);
        if (mine !== seq) return;
        if (res && !res.ok) {
          if ([400, 401, 403, 404].includes(res.status)) { card.className = 'yt-card bad'; card.textContent = T.noVideo; card.hidden = false; }
          return;
        }
        const info = cached || await res.json();
        ytCache.set(v, info);
        if (mine !== seq) return;
        const img = document.createElement('img');
        img.src = info.thumbnail_url;
        img.alt = '';
        img.width = 96; img.height = 54;
        const txt = document.createElement('div');
        const title = document.createElement('strong');
        title.textContent = info.title || '';
        const by = document.createElement('small');
        by.textContent = info.author_name || '';
        const q = document.createElement('em');
        q.textContent = T.isThis;
        txt.append(title, by, q);
        card.className = 'yt-card';
        card.replaceChildren(img, txt);
        card.hidden = false;
      } catch { /* offline or blocked: the plain "link looks good" check is enough */ }
    };
    const check = () => {
      const v = el.value.trim();
      const ok = /^https?:\/\/[^\s<>]+$/i.test(v);
      status.textContent = !v ? '' : ok ? `✓ ${T.goodLink}` : T.badLink;
      status.classList.toggle('bad', !!v && !ok);
      clearTimeout(timer);
      seq += 1;
      card.hidden = true;
      if (ok && /(^|\.)youtu(\.be|be\.com)$/i.test(new URL(v).hostname)) { const mine = seq; timer = setTimeout(() => lookup(v, mine), 500); }
    };
    el.addEventListener('input', check);
    el.addEventListener('blur', check);
    el._check = check;
  });
  // Optional one-line answers (songs, sponsors) start as a tidy list; "+ Add" opens one box at a time.
  const songRows = [];
  const collapsible = (el, addLabel) => {
    const field = el.closest('.field');
    const row = document.createElement('div');
    row.className = 'song-row';
    field.before(row);
    row.append(field);
    const tog = document.createElement('button');
    tog.type = 'button';
    tog.className = 'song-toggle';
    row.append(tog);
    const set = (open) => {
      row.classList.toggle('is-open', open);
      row.classList.toggle('is-closed', !open);
      tog.textContent = open ? T.removeName : addLabel;
      tog.setAttribute('aria-expanded', String(open));
    };
    tog.addEventListener('click', () => {
      const open = !row.classList.contains('is-open');
      if (!open) { el.value = ''; if (el._check) el._check(); el.removeAttribute('aria-invalid'); clearFieldError(el); }
      set(open);
      if (open) el.focus();
      disarmSkip();
      syncMoney();
      save();
    });
    songRows.push(() => set(!!el.value.trim()));
    set(false);
  };
  form.querySelectorAll('input[type="url"]').forEach((el) => { el.placeholder = T.pasteLink; collapsible(el, T.addSong); });
  form.querySelectorAll('input[name^="sponsor_"]').forEach((el) => collapsible(el, T.addPerson));

  // "Money dance? No" hides the money-dance song.
  const syncMoney = () => {
    [['money_train', 'song_money'], ['w_money_dance', 'w_song_money']].forEach(([q, songName]) => {
      const sel = form.elements[q], song = form.elements[songName];
      if (!sel || !song) return;
      const row = song.closest('.song-row');
      const no = sel.value === 'No';
      if (no && song.value) { song.value = ''; song._check && song._check(); }
      if (row) { row.hidden = no; if (no) { row.classList.remove('is-open'); row.classList.add('is-closed'); } }
    });
  };

  // One text box per name (numbered, in order); the hidden textarea stays the source of truth.
  const nameLists = [];
  ['chambelanes', 'damas', 'siblings', 'padrinos', 'w_bridesmaids', 'w_groomsmen', 'w_little_ones'].forEach((n) => {
    const ta = form.elements[n];
    if (!ta) return;
    const box = document.createElement('div');
    box.className = 'name-list';
    const list = document.createElement('ol');
    list.className = 'name-rows';
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'name-add';
    add.textContent = T.addName;
    box.append(list, add);
    ta.after(box);
    ta.hidden = true;
    const write = () => {
      ta.value = [...list.querySelectorAll('input')].map((i) => i.value.trim()).filter(Boolean).join('\n');
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const makeRow = (v = '') => {
      const li = document.createElement('li');
      li.className = 'name-row';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = v;
      inp.placeholder = T.fullName;
      inp.autocomplete = 'off';
      inp.setAttribute('autocapitalize', 'words');
      inp.setAttribute('enterkeyhint', 'next');
      inp.setAttribute('aria-label', labelOf(ta));
      inp.addEventListener('input', write);
      inp.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        e.stopPropagation();
        if (!inp.value.trim()) return;
        const nxt = makeRow();
        li.after(nxt);
        nxt.querySelector('input').focus();
      });
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'name-remove';
      rm.setAttribute('aria-label', T.removeName);
      rm.textContent = '×';
      rm.addEventListener('click', () => {
        if (list.children.length > 1) li.remove(); else inp.value = '';
        write();
      });
      li.append(inp, rm);
      return li;
    };
    add.addEventListener('click', () => { const r = makeRow(); list.append(r); r.querySelector('input').focus(); });
    nameLists.push(() => {
      const lines = ta.value.split('\n').map((x) => x.trim()).filter(Boolean);
      list.replaceChildren(...(lines.length ? lines : ['']).map(makeRow));
    });
  });

  // Yes/No questions become two big buttons instead of a pop-up picker.
  const ynSyncs = [];
  form.querySelectorAll('select').forEach((sel) => {
    const opts = [...sel.options].filter((o) => o.value);
    const grp = document.createElement('div');
    grp.className = 'yn';
    grp.setAttribute('role', 'radiogroup');
    grp.setAttribute('aria-label', labelOf(sel));
    const btns = opts.map((o) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'yn-pill';
      b.setAttribute('role', 'radio');
      b.dataset.v = o.value;
      b.textContent = o.textContent;
      b.addEventListener('click', () => {
        sel.value = sel.value === o.value && !sel.required ? '' : o.value;
        sel.removeAttribute('aria-invalid');
        clearFieldError(sel);
        sel.dispatchEvent(new Event('input', { bubbles: true }));
        sync();
        syncMoney();
      });
      grp.append(b);
      return b;
    });
    const sync = () => btns.forEach((b) => { const on = b.dataset.v === sel.value; b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); });
    sel.after(grp);
    sel.hidden = true;
    ynSyncs.push(sync);
  });

  // Vendors: one card per vendor (name, service, phone, optional social), saved as one line each.
  const OTHER = '__other';
  const vendorTa = form.elements.vendors;
  if (vendorTa) {
    const box = document.createElement('div');
    box.className = 'vendor-list';
    const list = document.createElement('div');
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'name-add';
    add.textContent = T.addVendor;
    box.append(list, add);
    vendorTa.after(box);
    vendorTa.hidden = true;
    const val = (r, k) => (r.querySelector(`[data-k=${k}]`)?.value || '').trim();
    const svc = (r) => (val(r, 'svc') === OTHER ? val(r, 'other') : val(r, 'svc'));
    const rowVals = () => [...list.children].map((r) => [val(r, 'name'), svc(r), val(r, 'phone'), val(r, 'social')]);
    const complete = (v) => v[0] && v[1] && validPhone(v[2]);
    vendorTa._vendorErr = () => rowVals().some((v) => v.some(Boolean) && !complete(v));
    const write = () => {
      vendorTa.value = rowVals().filter(complete).map((v) => v.filter((x, i) => i < 3 || x).join(' – ')).join('\n');
      vendorTa.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const mk = (tag, k, ph, extra = {}) => {
      const el = document.createElement(tag);
      el.dataset.k = k;
      if (tag === 'input') { el.type = extra.type || 'text'; el.placeholder = ph; el.autocomplete = 'off'; el.setAttribute('enterkeyhint', 'next'); }
      el.setAttribute('aria-label', ph);
      el.addEventListener('input', write);
      el.addEventListener('change', write);
      return el;
    };
    const makeRow = (v = []) => {
      const r = document.createElement('div');
      r.className = 'vendor-row';
      const name = mk('input', 'name', T.vName);
      name.setAttribute('autocapitalize', 'words');
      name.value = v[0] || '';
      const sel = mk('select', 'svc', T.vService);
      const first = new Option(T.vService, '');
      first.disabled = true;
      sel.add(first);
      T.services.forEach((x) => sel.add(new Option(x, x)));
      sel.add(new Option(T.otherService, OTHER));
      const other = mk('input', 'other', T.vOther);
      other.setAttribute('autocapitalize', 'words');
      other.hidden = true;
      const known = v[1] && T.services.includes(v[1]);
      sel.value = v[1] ? (known ? v[1] : OTHER) : '';
      if (v[1] && !known) { other.value = v[1]; other.hidden = false; }
      sel.addEventListener('change', () => { other.hidden = sel.value !== OTHER; if (!other.hidden) other.focus(); });
      const phone = mk('input', 'phone', T.vPhone, { type: 'tel' });
      phone.inputMode = 'tel';
      phone.maxLength = 14;
      phone.value = v[2] || '';
      phone.addEventListener('input', () => { const d = phone.value.replace(/\D/g, '').replace(/^1(?=\d{10})/, '').slice(0, 10); phone.value = d.length < 4 ? (d ? `(${d}` : '') : d.length < 7 ? `(${d.slice(0, 3)}) ${d.slice(3)}` : `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}`; });
      const social = mk('input', 'social', T.vSocial);
      social.setAttribute('autocapitalize', 'none');
      social.value = v[3] || '';
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'name-remove';
      rm.setAttribute('aria-label', T.removeName);
      rm.textContent = '×';
      rm.addEventListener('click', () => { if (list.children.length > 1) r.remove(); else { r.replaceWith(makeRow()); } write(); });
      r.append(name, sel, other, phone, social, rm);
      return r;
    };
    add.addEventListener('click', () => { const r = makeRow(); list.append(r); r.querySelector('input').focus(); });
    nameLists.push(() => {
      const lines = vendorTa.value.split('\n').map((x) => x.trim()).filter(Boolean);
      list.replaceChildren(...(lines.length ? lines : ['']).map((l) => makeRow(l ? l.split(' – ') : [])));
    });
  }
  form._syncAll = () => { form._syncSongs(); nameLists.forEach((fn) => fn()); ynSyncs.forEach((fn) => fn()); syncMoney(); };
  form._syncSongs = () => songRows.forEach((fn) => fn());

  // Friendlier typing on phones: example text reads as an example, name fields capitalise, Enter = Next.
  form.querySelectorAll('input').forEach((el) => {
    if (el.type === 'hidden' || el.closest('.name-row')) return;
    el.setAttribute('enterkeyhint', 'next');
    if (el.type === 'text' || !el.getAttribute('type')) {
      if (el.placeholder && !el.placeholder.startsWith(T.eg)) el.placeholder = T.eg + el.placeholder;
      if (el.name !== 'email') el.setAttribute('autocapitalize', 'words');
    }
  });
  form.querySelectorAll('textarea').forEach((el) => el.setAttribute('autocapitalize', 'sentences'));
  const hdr = document.querySelector('.site-header');
  const setHdr = () => form.style.setProperty('--hdr', `${hdr ? hdr.offsetHeight : 64}px`);
  setHdr();
  addEventListener('resize', setHdr);

  const songsIntro = form.querySelector('fieldset.step .step-intro + details.how')?.previousElementSibling;
  if (songsIntro) songsIntro.textContent += ` ${T.songsHow}`;
  form.addEventListener('input', (e) => { e.target.removeAttribute?.('aria-invalid'); if (e.target.closest?.('.field')) clearFieldError(e.target); disarmSkip(); save(); });

  const restored = restore();
  form.querySelectorAll('input[type="url"]').forEach((el) => el._check());
  form._syncAll();
  applyEvent(eventInput ? eventInput.value : '');
  show(restored && step > 0 && eventInput && eventInput.value ? Math.min(step, last) : 0, false);
})();
