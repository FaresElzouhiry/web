/* SPORT BARBECUE — Riyadh 2027 */
(() => {
  'use strict';

  // رابط Google Apps Script Web App لنموذج التواصل (انظر google-apps-script.gs). اتركه فارغًا حتى النشر.
  const FORM_ENDPOINT = '';

  const de = document.documentElement;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sections = $$('section[data-web]');
  const dots = $$('[data-dot]');
  const navLinks = $$('[data-nav]');
  const header = $('.site-header-1');
  const counter = $('[data-counter]');
  const prevBtn = $('[data-prev]');
  const nextBtn = $('[data-next]');
  const hint = $('[data-hint]');
  const topBtn = $('.x-top');
  const menu = $('#x-menu');
  const TILT = 0.5; // mouse-tilt strength (0 = off, 1 = full)
  const mobile = window.matchMedia('(max-width: 899px)');
  let lang = de.lang === 'en' ? 'en' : 'ar';

  // Desktop: each slide is a 1920×1080 canvas fitted to the viewport.
  // Mobile: slides reflow on a 720px-wide canvas scaled to the screen width.
  let lastW = 0;
  const fit = () => {
    const w = de.clientWidth, h = window.innerHeight;
    if (mobile.matches) {
      const s = w / 720;
      de.style.setProperty('--s', s.toFixed(5));
      de.style.setProperty('--sw', '720px');
      de.style.setProperty('--sh', 'auto');
      if (w !== lastW) de.style.setProperty('--mh', (h / s).toFixed(2) + 'px');
    } else {
      const s = Math.min(w / 1920, h / 1080);
      de.style.setProperty('--s', s.toFixed(5));
      de.style.setProperty('--sw', (w / s).toFixed(2) + 'px');
      de.style.setProperty('--sh', Math.min(h / s, 1440).toFixed(2) + 'px');
    }
    lastW = w;
  };
  fit();
  window.addEventListener('resize', fit);

  /* ---------- language (AR / EN) ---------- */
  const swapAttr = (key, attr) => {
    const arKey = 'ar' + key.slice(2);
    $$(`[data-${key.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())}]`).forEach((el) => {
      if (el.dataset[arKey] === undefined) el.dataset[arKey] = el.getAttribute(attr) || '';
      el.setAttribute(attr, lang === 'en' ? el.dataset[key] : el.dataset[arKey]);
    });
  };
  const applyLang = () => {
    const dir = lang === 'en' ? 'ltr' : 'rtl';
    de.lang = lang;
    de.dir = dir;
    sections.forEach((s) => s.setAttribute('dir', dir));
    $$('[data-en]').forEach((el) => {
      if (el.dataset.ar === undefined) el.dataset.ar = el.innerHTML;
      el.innerHTML = lang === 'en' ? el.dataset.en : el.dataset.ar;
    });
    swapAttr('enTitle', 'title');
    swapAttr('enAria', 'aria-label');
    $$('[data-lang]').forEach((b) => { b.textContent = lang === 'en' ? 'ع' : 'EN'; });
    if (expDlg && expDlg.open) openExp(expDlg.dataset.id);
    if (form) $$('small', form).forEach((s) => { s.textContent = ''; });
    de.classList.remove('i18n-pending');
  };

  /* ---------- count-up ---------- */
  const countUp = (section) => {
    if (reduce) return;
    section.querySelectorAll('[data-count]').forEach((el) => {
      const node = el.firstChild;
      if (!node || node.nodeType !== 3) return;
      const final = el.dataset.final || node.nodeValue;
      el.dataset.final = final;
      const m = final.match(/^(\D*)([\d,]+(?:\.\d+)?)(.*)$/);
      if (!m) return;
      const target = parseFloat(m[2].replace(/,/g, ''));
      const dec = (m[2].split('.')[1] || '').length;
      const commas = m[2].includes(',');
      const t0 = performance.now() + 450;
      const dur = 1600;
      const step = (t) => {
        const k = Math.min(1, Math.max(0, (t - t0) / dur));
        const e = 1 - Math.pow(2, -10 * k);
        let v = (target * e).toFixed(dec);
        if (commas) v = Number(v).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec });
        node.nodeValue = k >= 1 ? final : m[1] + v + m[3];
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  };

  // Play each slide's entrance every time it comes into view
  if (reduce || !('IntersectionObserver' in window)) {
    sections.forEach((s) => s.setAttribute('data-active', ''));
  } else {
    sections.forEach((s) => s.setAttribute('data-armed', ''));
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        const s = en.target;
        const need = Math.min(en.boundingClientRect.height, window.innerHeight) * 0.5;
        if (en.isIntersecting && en.intersectionRect.height >= need && !s.hasAttribute('data-active')) {
          s.setAttribute('data-active', '');
          countUp(s);
        } else if (!en.isIntersecting) {
          s.removeAttribute('data-active');
        }
      });
    }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) });
    sections.forEach((s) => io.observe(s));
  }

  /* ---------- slide navigation ---------- */
  let idx = 0;
  let lockUntil = 0;
  const go = (i) => {
    idx = Math.max(0, Math.min(sections.length - 1, i));
    lockUntil = performance.now() + 900;
    const top = sections[idx].getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
    hint && hint.setAttribute('data-gone', '');
  };

  /* ---------- dialogs & menu ---------- */
  const expDlg = $('#x-exp');
  const privDlg = $('#x-privacy');
  const closeDialogs = () => $$('dialog[open]').forEach((d) => d.close());
  [expDlg, privDlg].forEach((d) => d && d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
  function openExp(id) {
    const src = $(`[data-exp-detail="${id}"]`);
    if (!src || !expDlg) return;
    expDlg.dataset.id = id;
    $('.x-dlg-g', expDlg).innerHTML = src.innerHTML;
    if (!expDlg.open) expDlg.showModal();
  }
  const toggleMenu = (on) => {
    if (!menu) return;
    menu.toggleAttribute('data-open', on);
    document.body.style.overflow = on ? 'hidden' : '';
  };

  /* ---------- interactive slides ---------- */
  const setOn = (list, i) => list.forEach((el, k) => el.toggleAttribute('data-on', k === i));

  const storyEl = $('[data-story]');
  let sIdx = 0, sUser = false;
  const setStory = (i) => {
    if (!storyEl) return;
    const tabs = $$('[data-story-tab]', storyEl);
    sIdx = (i + tabs.length) % tabs.length;
    setOn(tabs, sIdx);
    setOn($$('[data-story-panel]', storyEl), sIdx);
    setOn($$('[data-story-img]', storyEl), sIdx);
    const tag = $('[data-story-tag]', storyEl);
    if (tag) tag.textContent = tabs[sIdx].dataset.step;
  };

  const jrEl = $('[data-jr]');
  let jIdx = 0, jUser = false;
  const setJr = (i) => {
    if (!jrEl) return;
    const nodes = $$('[data-jr-i]', jrEl);
    jIdx = (i + nodes.length) % nodes.length;
    nodes.forEach((b, k) => { b.toggleAttribute('data-on', k === jIdx); b.toggleAttribute('data-done', k < jIdx); });
    setOn($$('[data-jr-img]', jrEl), jIdx);
    setOn($$('[data-jr-text]', jrEl), jIdx);
    jrEl.style.setProperty('--jp', (jIdx / (nodes.length - 1)).toFixed(3));
  };

  const isActive = (el) => !!el && el.closest('section').hasAttribute('data-active');
  if (!reduce) {
    setInterval(() => {
      if (!sUser && isActive(storyEl)) setStory(sIdx + 1);
      if (!jUser && isActive(jrEl)) setJr(jIdx + 1);
    }, 6000);
  }

  const setZone = (id) => {
    $$('[data-zp]').forEach((p) => p.toggleAttribute('data-on', p.dataset.zp === id));
    $$('[data-zone]').forEach((b) => b.toggleAttribute('data-on', b.dataset.zone === id));
  };
  const setCat = (id) => {
    $$('[data-cp]').forEach((p) => p.toggleAttribute('data-on', p.dataset.cp === id));
    $$('[data-cat]').forEach((b) => b.toggleAttribute('data-on', b.dataset.cat === id));
  };
  const setWhy = (card) => $$('.x-why-c').forEach((c) => c.toggleAttribute('data-on', c === card));
  document.addEventListener('mouseover', (e) => {
    const c = e.target.closest('.x-why-c');
    if (c && !mobile.matches && !c.hasAttribute('data-on')) setWhy(c);
  });

  /* ---------- contact form ---------- */
  const form = $('#x-form');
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
  const setType = (t) => { if (form && t) form.elements.inquiry_type.value = t; };
  const setTopic = (topic) => {
    if (!form || !topic) return;
    const m = form.elements.message;
    if (!m.value.trim()) m.value = (lang === 'en' ? 'Regarding: ' : 'بخصوص: ') + topic + '\n';
  };
  if (form) {
    const F = (n) => form.elements[n];
    const rules = {
      full_name: (v) => v.trim().length >= 2,
      email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()),
      phone: (v) => /^\+?[\d\s()-]{8,20}$/.test(v.trim()),
      inquiry_type: (v) => !!v,
      message: (v) => v.trim().length >= 5
    };
    const check = (n) => {
      const el = F(n);
      const field = el.closest('.x-field');
      let msg = '';
      if (!el.value.trim()) msg = M('required');
      else if (!rules[n](el.value)) msg = n === 'email' ? M('email') : n === 'phone' ? M('phone') : M('required');
      field.toggleAttribute('data-err', !!msg);
      el.setAttribute('aria-invalid', String(!!msg));
      $('small', field).textContent = msg;
      return !msg;
    };
    Object.keys(rules).forEach((n) => {
      F(n).addEventListener('blur', () => { if (F(n).value) check(n); });
      F(n).addEventListener('input', () => { if (F(n).closest('.x-field').hasAttribute('data-err')) check(n); });
    });
    const status = $('.x-status', form);
    const btn = $('[type=submit]', form);
    const say = (kind, text) => {
      status.toggleAttribute('data-ok', kind === 'ok');
      status.toggleAttribute('data-bad', kind === 'bad');
      status.textContent = text;
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const ok = Object.keys(rules).map(check).every(Boolean);
      const consent = F('consent');
      $('.x-consent small', form).textContent = consent.checked ? '' : M('consent');
      if (!ok || !consent.checked) {
        const bad = $('.x-field[data-err] input, .x-field[data-err] select, .x-field[data-err] textarea', form) || consent;
        bad.focus({ preventScroll: true });
        return;
      }
      if (F('website').value) { form.reset(); say('ok', M('ok')); return; } // spam trap
      if (!FORM_ENDPOINT) { say('bad', M('off')); return; }
      const data = new FormData(form);
      data.delete('website');
      const opt = F('inquiry_type').selectedOptions[0];
      data.set('inquiry_label', opt ? opt.textContent : '');
      data.set('lang', lang);
      data.set('page', location.href);
      const label = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = `<span class="x-spin"></span>${M('sending')}`;
      say('', '');
      try {
        const res = await fetch(FORM_ENDPOINT, { method: 'POST', body: data });
        const j = await res.json().catch(() => ({ result: res.ok ? 'success' : 'error' }));
        if (j.result !== 'success') throw new Error(j.error || 'failed');
        form.reset();
        say('ok', M('ok'));
      } catch (err) {
        say('bad', M('err'));
      } finally {
        btn.disabled = false;
        btn.innerHTML = label;
      }
    });
  }

  /* ---------- clicks ---------- */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-lang],[data-menu],[data-exp],[data-dlg-close],[data-privacy],[data-story-tab],[data-jr-i],[data-zone],[data-cat],.x-why-c,[data-prev],[data-next],[data-top],[data-target]');
    if (!t) return;
    if (t.matches('[data-lang]')) {
      lang = lang === 'en' ? 'ar' : 'en';
      try { localStorage.setItem('sb-lang', lang); } catch (_) { /* private mode */ }
      applyLang();
      toggleMenu(false);
      return;
    }
    if (t.matches('[data-menu]')) { toggleMenu(!menu.hasAttribute('data-open')); return; }
    if (t.matches('[data-exp]')) { openExp(t.dataset.exp); return; }
    if (t.matches('[data-dlg-close]')) { closeDialogs(); return; }
    if (t.matches('[data-privacy]')) { e.preventDefault(); closeDialogs(); privDlg && privDlg.showModal(); return; }
    if (t.matches('[data-story-tab]')) { sUser = true; setStory(+t.dataset.storyTab); return; }
    if (t.matches('[data-jr-i]')) { jUser = true; setJr(+t.dataset.jrI); return; }
    if (t.matches('[data-zone]')) { setZone(t.dataset.zone); return; }
    if (t.matches('[data-cat]')) { setCat(t.dataset.cat); return; }
    if (t.matches('.x-why-c')) { setWhy(t); return; }
    if (t.matches('[data-prev]')) { go(idx - 1); return; }
    if (t.matches('[data-next]')) { go(idx + 1); return; }
    if (t.matches('[data-top]')) { go(0); return; }
    e.preventDefault();
    closeDialogs();
    toggleMenu(false);
    if (t.dataset.type) setType(t.dataset.type);
    if (t.dataset.topic) setTopic(t.dataset.topic);
    if (t.dataset.zoneGo) setZone(t.dataset.zoneGo);
    go(Number(t.dataset.target) - 1);
  });

  // Keyboard: → ↓ PageDown Space = next · ← ↑ PageUp Shift+Space = previous · Home / End
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menu && menu.hasAttribute('data-open')) { toggleMenu(false); return; }
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if ($('dialog[open]') || (menu && menu.hasAttribute('data-open'))) return;
    if (e.target instanceof Element && e.target.closest('input, textarea, select, button, [contenteditable]') && e.key === ' ') return;
    if (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable]')) return;
    let n = null;
    switch (e.key) {
      case 'ArrowRight': case 'ArrowDown': case 'PageDown': n = idx + 1; break;
      case 'ArrowLeft': case 'ArrowUp': case 'PageUp': n = idx - 1; break;
      case ' ': n = e.shiftKey ? idx - 1 : idx + 1; break;
      case 'Home': n = 0; break;
      case 'End': n = sections.length - 1; break;
    }
    if (n === null) return;
    e.preventDefault();
    go(n);
  });

  // Mouse-driven 3D tilt
  let tx = 0, ty = 0, cx = 0, cy = 0;
  window.addEventListener('pointermove', (e) => {
    const k = mobile.matches || e.pointerType !== 'mouse' ? 0 : TILT;
    tx = ((e.clientX / window.innerWidth) * 2 - 1) * k;
    ty = ((e.clientY / window.innerHeight) * 2 - 1) * k;
  });

  // Highlight the header link for the current chapter
  const navTargets = navLinks.map((a) => Number(a.dataset.target));
  const setNav = (slide) => {
    let on = -1;
    navTargets.forEach((t, i) => { if (slide >= t) on = i; });
    navLinks.forEach((a, i) => a.toggleAttribute('data-on', i === on));
  };

  // Frame loop: tilt easing, scroll progress, parallax, rail state
  let shown = -1;
  const loop = () => {
    if (!reduce) {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      de.style.setProperty('--mx', cx.toFixed(4));
      de.style.setProperty('--my', cy.toFixed(4));
    }
    const max = Math.max(1, de.scrollHeight - window.innerHeight);
    de.style.setProperty('--prog', Math.min(1, window.scrollY / max).toFixed(4));

    const vh = window.innerHeight;
    let best = 0, bestD = Infinity;
    sections.forEach((s, i) => {
      const r = s.getBoundingClientRect();
      if (!reduce && r.bottom > -200 && r.top < vh + 200) {
        const sp = Math.max(-1, Math.min(1, (r.top + r.height / 2 - vh / 2) / vh));
        s.style.setProperty('--sp', sp.toFixed(4));
      }
      const d = Math.abs(r.top + r.height / 2 - vh / 2);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (performance.now() > lockUntil) idx = best;

    if (best !== shown) {
      shown = best;
      dots.forEach((d, i) => d.toggleAttribute('data-on', i === best));
      if (counter) counter.textContent = String(best + 1).padStart(2, '0');
      if (prevBtn) prevBtn.disabled = best === 0;
      if (nextBtn) nextBtn.disabled = best === sections.length - 1;
      header && header.toggleAttribute('data-solid', best > 0);
      topBtn && topBtn.toggleAttribute('data-show', best > 0);
      if (best > 0 && hint) hint.setAttribute('data-gone', '');
      setNav(best + 1);
    }
    requestAnimationFrame(loop);
  };

  if (lang === 'en') applyLang(); else de.classList.remove('i18n-pending');
  loop();

  // PWA: register the service worker; when a new version takes over, reload once
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloading) return;
      reloading = true;
      window.location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('service-worker.js', { updateViaCache: 'none' }).then((reg) => {
        const check = () => reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
        setInterval(check, 30 * 60 * 1000);
      }).catch(() => {});
    });
  }
})();
