/* SPORT BARBECUE — shared runtime for the 3D presentation models: full-bleed stage, slide states, navigation,
   language, picks, dialogs, contact form and the intro loader. Each model brings its own 3D world, layout and style. */
window.SBM = (() => {
  'use strict';
  // رابط Google Apps Script لنموذج التواصل (نفس رابط script.js). اتركه فارغًا حتى النشر.
  const FORM_ENDPOINT = '';
  const de = document.documentElement;
  const DECK = window.DECK;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lang = 'ar';
  try { lang = new URLSearchParams(location.search).get('lang') || localStorage.getItem('sb-lang') || 'ar'; } catch (_) { /* private mode */ }

  const T = (v) => (v && typeof v === 'object' ? (lang === 'en' ? v.e : v.a) : (v || ''));
  const A = (n) => '../../assets/' + n;
  const L = (ar, en) => (lang === 'en' ? en : ar);
  const MSG = {
    required: ['هذا الحقل مطلوب', 'This field is required'],
    email: ['أدخل بريدًا إلكترونيًا صحيحًا', 'Enter a valid email address'],
    phone: ['أدخل رقم تواصل صحيحًا', 'Enter a valid phone number'],
    consent: ['يرجى الموافقة على سياسة الخصوصية', 'Please accept the privacy policy'],
    sending: ['جارٍ الإرسال…', 'Sending…'],
    ok: ['تم استلام طلبك بنجاح، وسيتواصل معك الفريق قريبًا.', 'Your request has been received. Our team will contact you soon.'],
    err: ['تعذّر إرسال الطلب. حاول مرة أخرى أو راسلنا على Ksa@alliance.sa', 'We couldn’t send your request. Please try again or email Ksa@alliance.sa'],
    off: ['النموذج قيد التفعيل. راسلنا على Ksa@alliance.sa أو اتصل على ‎+966 55 223 2844', 'The form is being activated. Please email Ksa@alliance.sa or call +966 55 223 2844']
  };
  const M = (k) => MSG[k][lang === 'en' ? 1 : 0];

  /* ---------- events ---------- */
  const bus = {};
  const emit = (e, ...a) => (bus[e] || []).forEach((f) => f(...a));

  /* ---------- pointer (smoothed by the 3D scenes) ---------- */
  const look = { x: 0, y: 0, px: 0, py: 0, down: false };
  window.addEventListener('pointermove', (e) => {
    look.x = (e.clientX / window.innerWidth) * 2 - 1;
    look.y = (e.clientY / window.innerHeight) * 2 - 1;
    look.px = e.clientX; look.py = e.clientY;
  }, { passive: true });

  /* ---------- form ---------- */
  const rules = {
    full_name: (v) => v.trim().length >= 2,
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
    phone: (v) => /^\+?[\d\s()-]{8,20}$/.test(v.trim()),
    inquiry_type: (v) => !!v,
    message: (v) => v.trim().length >= 5
  };
  const check = (form, n) => {
    const el = form.elements[n];
    const box = el.closest('.fld');
    let msg = '';
    if (!el.value.trim()) msg = M('required');
    else if (!rules[n](el.value)) msg = n === 'email' ? M('email') : n === 'phone' ? M('phone') : M('required');
    box.toggleAttribute('data-err', !!msg);
    box.querySelector('small').textContent = msg;
    return !msg;
  };
  const submit = async (form) => {
    const ok = Object.keys(rules).map((n) => check(form, n)).every(Boolean);
    const c = form.elements.consent;
    form.querySelector('.cns small').textContent = c.checked ? '' : M('consent');
    if (!ok || !c.checked) return;
    const st = form.querySelector('.st');
    if (!FORM_ENDPOINT) { st.textContent = M('off'); return; }
    const data = new FormData(form);
    data.set('lang', lang);
    data.set('page', location.href);
    st.textContent = M('sending');
    try {
      const res = await fetch(FORM_ENDPOINT, { method: 'POST', body: data });
      const j = await res.json().catch(() => ({ result: res.ok ? 'success' : 'error' }));
      if (j.result !== 'success') throw new Error('failed');
      form.reset();
      st.textContent = M('ok');
    } catch (_) { st.textContent = M('err'); }
  };

  /* ---------- text effects ---------- */
  const split = (root) => {
    root.querySelectorAll('[data-split]').forEach((el) => {
      let n = 0;
      (function walk(node) {
        [...node.childNodes].forEach((c) => {
          if (c.nodeType === 3) {
            const f = document.createDocumentFragment();
            c.textContent.split(/(\s+)/).forEach((p) => {
              if (!p) return;
              if (/^\s+$/.test(p)) { f.append(' '); return; }
              const w = document.createElement('span'); w.className = 'w';
              const i = document.createElement('span'); i.textContent = p; i.style.setProperty('--i', n++);
              w.append(i); f.append(w);
            });
            c.replaceWith(f);
          } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
        });
      })(el);
    });
  };
  const countUp = (root) => {
    if (reduce) return;
    root.querySelectorAll('[data-n]').forEach((el) => {
      const final = el.dataset.n || el.textContent;
      el.dataset.n = final;
      const m = final.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/);
      if (!m) return;
      const target = parseFloat(m[2].replace(/,/g, ''));
      const dec = (m[2].split('.')[1] || '').length;
      const commas = m[2].includes(',');
      const t0 = performance.now() + 500;
      const step = (t) => {
        const k = Math.min(1, Math.max(0, (t - t0) / 1500));
        const v = (target * (1 - Math.pow(2, -10 * k))).toFixed(dec);
        el.textContent = k >= 1 ? final : m[1] + (commas ? Number(v).toLocaleString('en-US') : v) + m[3];
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };

  /* ---------- runtime ---------- */
  let opt, stage, slidesEl, secs = [], idx = 0, busy = 0, W = 1920, H = 1080, S = 1, picked = false, live = false;
  const api = { DECK, T, A, L, M, reduce, look, split, countUp, on: (e, f) => { (bus[e] = bus[e] || []).push(f); }, get index() { return idx; }, get lang() { return lang; }, get W() { return W; }, get H() { return H; }, get scale() { return S; }, get portrait() { return de.dataset.o === 'p'; }, get secs() { return secs; }, get slide() { return DECK.slides[idx]; } };

  const fit = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const p = w < 900 && h > w;
    de.dataset.o = p ? 'p' : 'l';
    S = p ? w / 760 : Math.min(w / 1920, h / 1080);
    W = w / S;
    H = h / S;
    stage.style.width = W + 'px';
    stage.style.height = H + 'px';
    stage.style.transform = `scale(${S})`;
    de.style.setProperty('--W', W + 'px');
    de.style.setProperty('--H', H + 'px');
    emit('fit');
  };
  const setPick = (box, i, user) => {
    box.querySelectorAll('.pk-tab,.pk-view').forEach((e) => e.classList.toggle('on', +e.dataset.i === i));
    box.style.setProperty('--pick', i);
    const tab = box.querySelector(`.pk-tab[data-i="${i}"]`);
    const rail = tab && tab.parentElement;
    if (rail && api.portrait) rail.scrollTo({ left: tab.offsetLeft - 40, behavior: 'smooth' });
    if (user) picked = true;
    emit('pick', box.closest('.sl').dataset.kind, i, user);
  };
  const paint = () => {
    stage.querySelectorAll('[data-cnt]').forEach((e) => { e.textContent = String(idx + 1).padStart(2, '0'); });
    stage.querySelectorAll('[data-lbl]').forEach((e) => { e.textContent = DECK.slides[idx].label; });
    stage.style.setProperty('--p', (idx / (secs.length - 1)).toFixed(4));
    stage.querySelectorAll('[data-dot]').forEach((e) => e.classList.toggle('on', +e.dataset.dot === idx));
    if (history.replaceState) { try { history.replaceState(null, '', location.search + '#' + DECK.slides[idx].id); } catch (_) { /* file:// on some browsers */ } }
  };
  const show = (el) => {
    el.classList.remove('out');
    el.classList.add('cur');
    el.scrollTop = 0;
    if (!live) return;
    void el.offsetWidth;
    setTimeout(() => { if (el.classList.contains('cur')) { el.classList.add('on'); countUp(el); } }, 40);
  };
  const hide = (el) => el.classList.remove('cur', 'on', 'out');
  const build = () => {
    de.lang = lang;
    de.dir = lang === 'en' ? 'ltr' : 'rtl';
    slidesEl.innerHTML = DECK.slides.map((s, i) => `<section class="sl" id="${s.id}" data-kind="${s.kind}" data-i="${i}">${opt.render(s, i)}</section>`).join('');
    secs = [...slidesEl.children];
    // numeric ranges must read left-to-right inside Arabic text
    slidesEl.querySelectorAll('.v,strong').forEach((e) => { if (e.textContent.includes('–')) e.innerHTML = '<bdi dir="ltr">' + e.innerHTML + '</bdi>'; });
    split(slidesEl);
    stage.querySelector('.chrome').innerHTML = opt.chrome ? opt.chrome() : '';
    secs.forEach(hide);
    show(secs[idx]);
    paint();
    emit('build');
  };

  const go = (i, force) => {
    const n = Math.max(0, Math.min(secs.length - 1, i));
    if (n === idx || (!force && performance.now() < busy)) return;
    const from = secs[idx], to = secs[n], dir = n > idx ? 1 : -1;
    idx = n;
    picked = false;
    const out = reduce ? 0 : opt.exit;
    busy = performance.now() + out + (reduce ? 0 : opt.hold);
    paint();
    de.dataset.dir = dir > 0 ? 'next' : 'prev';
    emit('go', n, dir);
    from.classList.remove('on');
    from.classList.add('out');
    setTimeout(() => { hide(from); }, out);
    setTimeout(() => { show(to); const b = to.querySelector('[data-pick]'); if (b) setPick(b, 0, false); }, out * 0.72);
  };
  api.go = go;
  api.next = () => go(idx + 1);
  api.prev = () => go(idx - 1);

  /* ---------- dialogs ---------- */
  const dlg = () => {
    let d = document.querySelector('dialog.dlg');
    if (!d) {
      d = document.createElement('dialog');
      d.className = 'dlg';
      document.body.append(d);
      d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    }
    return d;
  };
  const openExp = (id) => {
    const x = DECK.exps[id];
    if (!x) return;
    const d = dlg();
    d.innerHTML = `<button class="dlg-x" data-close aria-label="${L('إغلاق', 'Close')}">×</button><div class="dlg-g"><img src="${A(x.img)}" alt=""><div class="dlg-b"><span class="dlg-p">${T(x.pill)}</span><h3>${x.en}</h3>${T(x.ar) ? `<h4>${T(x.ar)}</h4>` : ''}<p>${T(x.p)}</p><dl>${x.dl.map((r) => `<div><dt>${T(r.dt)}</dt><dd>${T(r.dd)}</dd></div>`).join('')}</dl><button class="dlg-c" data-go="27" data-type="general" data-topic="${x.en}">${T(x.cta)}</button></div></div>`;
    d.showModal();
  };
  const openPrivacy = () => {
    const d = dlg();
    d.innerHTML = `<button class="dlg-x" data-close aria-label="${L('إغلاق', 'Close')}">×</button><div class="dlg-t">${DECK.privacy.map((p) => `<${p.tag}>${T(p.t)}</${p.tag}>`).join('')}</div>`;
    d.showModal();
  };

  const scrollable = (t) => {
    let e = t;
    while (e && e !== document.body && e instanceof Element) {
      if (e.tagName === 'DIALOG' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT') return true;
      const c = getComputedStyle(e);
      if (/(auto|scroll)/.test(c.overflowY) && e.scrollHeight > e.clientHeight + 2) return true;
      e = e.parentElement;
    }
    return false;
  };

  const bind = () => {
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-act],[data-go],[data-exp],[data-privacy],[data-close],.pk-tab');
      if (!t) return;
      if (t.matches('.pk-tab')) { setPick(t.closest('[data-pick]'), +t.dataset.i, true); return; }
      if (t.matches('[data-close]')) { t.closest('dialog').close(); return; }
      if (t.matches('[data-privacy]')) { e.preventDefault(); openPrivacy(); return; }
      if (t.matches('[data-exp]')) { openExp(t.dataset.exp); return; }
      if (t.matches('[data-go]')) {
        const d = t.closest('dialog');
        if (d) d.close();
        go(+t.dataset.go - 1, true);
        const f = stage.querySelector('form.frm');
        if (f && t.dataset.type) f.elements.inquiry_type.value = t.dataset.type;
        if (f && t.dataset.topic && !f.elements.message.value.trim()) f.elements.message.value = L('بخصوص: ', 'Regarding: ') + t.dataset.topic + '\n';
        return;
      }
      const a = t.dataset.act;
      if (a === 'next') go(idx + 1);
      if (a === 'prev') go(idx - 1);
      if (a === 'lang') {
        lang = lang === 'en' ? 'ar' : 'en';
        try { localStorage.setItem('sb-lang', lang); } catch (_) { /* private mode */ }
        build();
        emit('lang', lang);
      }
      if (a === 'fs') {
        if (document.fullscreenElement) document.exitFullscreen();
        else if (de.requestFullscreen) de.requestFullscreen().catch(() => {});
      }
    });
    document.addEventListener('submit', (e) => { e.preventDefault(); submit(e.target); });
    document.addEventListener('focusout', (e) => {
      const n = e.target.name;
      if (rules[n] && e.target.value && e.target.form) check(e.target.form, n);
    });
    window.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector('dialog[open]')) return;
      if (e.target instanceof Element && e.target.closest('input, textarea, select')) return;
      let n = null;
      switch (e.key) {
        case 'ArrowRight': case 'ArrowDown': case 'PageDown': case ' ': n = e.shiftKey ? idx - 1 : idx + 1; break;
        case 'ArrowLeft': case 'ArrowUp': case 'PageUp': n = idx - 1; break;
        case 'Home': n = 0; break;
        case 'End': n = secs.length - 1; break;
        case 'f': case 'F': { const b = document.querySelector('[data-act=fs]'); if (b) b.click(); return; }
        default: emit('key', e.key); return;
      }
      if (e.target instanceof Element && e.target.closest('button') && e.key === ' ') return;
      e.preventDefault();
      go(n);
    });
    let wheelLock = 0;
    window.addEventListener('wheel', (e) => {
      if (scrollable(e.target) || Math.abs(e.deltaY) + Math.abs(e.deltaX) < 12 || performance.now() < wheelLock) return;
      wheelLock = performance.now() + 700;
      go(idx + (e.deltaY + e.deltaX > 0 ? 1 : -1));
    }, { passive: true });
    let t0 = null;
    window.addEventListener('touchstart', (e) => { t0 = e.target.closest('dialog,textarea,select,.pk-tabs') ? null : e.touches[0]; }, { passive: true });
    window.addEventListener('touchend', (e) => {
      if (!t0) return;
      const c = e.changedTouches[0], dx = c.clientX - t0.clientX, dy = c.clientY - t0.clientY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) go(idx + ((lang === 'en' ? dx < 0 : dx > 0) ? 1 : -1));
      else if (!api.portrait && Math.abs(dy) > 60) go(idx + (dy < 0 ? 1 : -1));
    }, { passive: true });
    window.addEventListener('resize', fit);
    if (!reduce) setInterval(() => {
      if (picked || document.hidden || document.querySelector('dialog[open]')) return;
      const b = secs[idx].querySelector('[data-pick]');
      if (!b || b.hasAttribute('data-noauto') || b.matches(':hover')) return;
      const count = b.querySelectorAll('.pk-tab').length;
      const cur = +(b.querySelector('.pk-tab.on') || { dataset: { i: 0 } }).dataset.i;
      setPick(b, (cur + 1) % count, false);
    }, 5200);
  };

  api.ready = () => {
    const i = document.querySelector('.sb-load');
    if (!i || i.classList.contains('done')) return;
    i.classList.add('done');
    setTimeout(() => i.remove(), 1200);
    live = true;
    show(secs[idx]);
    emit('ready');
  };

  api.start = (o) => {
    opt = { exit: 420, hold: 500, ...o };
    document.body.insertAdjacentHTML('afterbegin', `<div class="view"><canvas id="gl"></canvas><div class="veil"></div><div class="stage"><div class="slides"></div><div class="chrome"></div></div><div class="sb-load"><img src="${A(o.introLogo || 'logo-mark.png')}" alt="SPORT BARBECUE"><i></i></div></div>`);
    stage = document.querySelector('.stage');
    slidesEl = document.querySelector('.slides');
    const h = DECK.slides.findIndex((s) => '#' + s.id === location.hash);
    idx = h > 0 ? h : 0;
    fit();
    build();
    bind();
    setTimeout(api.ready, 9000);
  };
  return api;
})();
