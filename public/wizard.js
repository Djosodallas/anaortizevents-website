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
    pickEvent: 'Elige tu evento para empezar',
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
    pickEvent: 'Choose your event to begin',
    addSong: '+ Add song link', removeSong: 'Remove', songsHow: 'Tap “+ Add song link” on each moment that has a song.',
    noSongs: 'You haven’t added any songs yet, and music makes the big day special. Are you sure you want to skip them for now?', skip: 'Skip for now',
  };
  const KEY = 'ao-presentation-draft';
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
          if (form._syncSongs) form._syncSongs();
          form.querySelectorAll('.link-status').forEach((s) => (s.textContent = ''));
          step = 0; note.textContent = ''; show(0);
        });
      }
      return any;
    } catch { return false; }
  };

  const fieldsIn = (fs) => [...fs.querySelectorAll('input, textarea, select')];
  const isBad = (el) => {
    const v = el.value.trim();
    if (el.required && !v) return 'missing';
    if (v && el.type === 'email' && !el.checkValidity()) return 'email';
    if (v && el.type === 'url' && !/^https?:\/\/[^\s<>]+$/i.test(v)) return 'link';
    return '';
  };
  const validateStep = (i) => {
    if (i < 1 || i > sets.length) return true;
    let first = null;
    for (const el of fieldsIn(sets[i - 1])) {
      const bad = isBad(el);
      el.setAttribute('aria-invalid', String(!!bad));
      if (bad && !first) first = el;
    }
    if (first) {
      stepError.textContent = isBad(first) === 'link' ? T.badLink : isBad(first) === 'email' ? T.badEmail : T.needFields;
      stepError.hidden = false;
      first.focus();
      return false;
    }
    stepError.hidden = true;
    return true;
  };

  const renderReview = () => {
    const parts = sets.map((fs, i) => {
      const rows = fieldsIn(fs).map((el) => {
        const raw = el.value.trim();
        const shown = el.tagName === 'SELECT' ? (el.selectedOptions[0]?.value ? el.selectedOptions[0].textContent : '') : raw;
        const miss = !shown && el.required;
        return `<div class="rv-row${miss ? ' is-missing' : ''}"><dt>${esc(labelOf(el))}</dt><dd>${shown ? esc(shown) : `<em>${miss ? T.needed : T.empty}</em>`}</dd></div>`;
      }).join('');
      return `<section class="rv-sec"><header><h3>${esc(fs.dataset.title)}</h3><button type="button" class="linklike" data-go="${i + 1}">${T.change}</button></header><dl>${rows}</dl></section>`;
    });
    reviewEl.innerHTML = `<h2 tabindex="-1">${T.reviewTitle}</h2><p class="step-intro">${T.reviewIntro}</p>${parts.join('')}`;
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
    submitBtn.textContent = T.send;
    bar.hidden = i === 0;
    bar.querySelector('.progress-label').textContent = i === 0 ? '' : `${T.stepOf(i, last)}${i <= sets.length ? ` · ${sets[i - 1].dataset.title}` : ''}`;
    bar.querySelectorAll('.progress-track span').forEach((s, k) => s.classList.toggle('on', k < i));
    form.dataset.step = String(i);
    save();
    if (focus) {
      form.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      const target = i === 0 ? welcome.querySelector('h2') : i === last ? reviewEl.querySelector('h2') : sets[i - 1].querySelector('legend');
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
    if (k >= 0) { show(k + 1, false); e.detail.focus(); }
  });

  // Gentle live check on song links.
  form.querySelectorAll('input[type="url"]').forEach((el) => {
    const status = document.createElement('small');
    status.className = 'link-status';
    status.setAttribute('aria-live', 'polite');
    el.after(status);
    const check = () => {
      const v = el.value.trim();
      status.textContent = !v ? '' : /^https?:\/\/[^\s<>]+$/i.test(v) ? `✓ ${T.goodLink}` : T.badLink;
      status.classList.toggle('bad', !!v && !/^https?:\/\/[^\s<>]+$/i.test(v));
    };
    el.addEventListener('input', check);
    el.addEventListener('blur', check);
    el._check = check;
  });
  // Songs start as a tidy list of moments; "+ Add song link" opens one box at a time.
  const songRows = [];
  form.querySelectorAll('input[type="url"]').forEach((el) => {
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
      tog.textContent = open ? T.removeSong : T.addSong;
      tog.setAttribute('aria-expanded', String(open));
    };
    tog.addEventListener('click', () => {
      const open = !row.classList.contains('is-open');
      if (!open) { el.value = ''; el._check(); el.removeAttribute('aria-invalid'); }
      set(open);
      if (open) el.focus();
      disarmSkip();
      save();
    });
    songRows.push(() => set(!!el.value.trim()));
    set(false);
  });
  form._syncSongs = () => songRows.forEach((fn) => fn());
  const songsIntro = form.querySelector('fieldset.step .step-intro + details.how')?.previousElementSibling;
  if (songsIntro) songsIntro.textContent += ` ${T.songsHow}`;
  form.addEventListener('input', (e) => { e.target.removeAttribute?.('aria-invalid'); disarmSkip(); save(); });

  const restored = restore();
  form.querySelectorAll('input[type="url"]').forEach((el) => el._check());
  form._syncSongs();
  applyEvent(eventInput ? eventInput.value : '');
  show(restored && step > 0 && eventInput && eventInput.value ? Math.min(step, last) : 0, false);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
})();
