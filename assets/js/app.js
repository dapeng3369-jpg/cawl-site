/* China–Australia Workforce Link — front-end behaviour
   - EN / 中文 switching (client side, no reload)
   - mobile navigation
   - enquiry tabs, validation, spam trap, submission
   No third-party scripts are loaded on this page. */
(function () {
  'use strict';

  var CFG = window.CAWL_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ------------------------------------------------------------------ */
  /* Language                                                            */
  /* ------------------------------------------------------------------ */
  var META = {
    en: {
      title: (document.body.getAttribute('data-title-en') || document.title),
      desc: document.body.getAttribute('data-desc-en') || ''
    },
    zh: {
      title: (document.body.getAttribute('data-title-zh') || document.title),
      desc: document.body.getAttribute('data-desc-zh') || ''
    }
  };

  var MSG = {
    en: {
      required: 'This field is required.',
      email: 'Please enter a valid business email address.',
      url: 'Please enter a valid website address, e.g. www.company.com.au',
      trades: 'Please select at least one trade.',
      consent: 'Please confirm that you have read the Privacy Policy.',
      sending: 'Sending…',
      submit: 'Submit Enquiry',
      failed: 'We could not submit your enquiry right now. Please try again, or email us directly at ',
      tooMany: 'Too many enquiries from this connection in a short time. Please try again later, or email us directly at ',
      otherTrade: 'Please tell us which trade you need.'
    },
    zh: {
      required: '此项为必填。',
      email: '请输入有效的企业邮箱地址。',
      url: '请输入有效的网址，例如 www.company.com.au',
      trades: '请至少选择一个工种。',
      consent: '请确认您已阅读隐私政策。',
      sending: '提交中…',
      submit: '提交申请',
      failed: '暂时无法提交，请稍后重试，或直接发邮件至 ',
      tooMany: '短时间内提交次数过多，请稍后再试，或直接发邮件至 ',
      otherTrade: '请说明您需要的工种。'
    }
  };

  function currentLang() {
    return document.documentElement.lang === 'zh' ? 'zh' : 'en';
  }

  function setLang(lang) {
    lang = lang === 'zh' ? 'zh' : 'en';
    document.documentElement.lang = lang;
    try { localStorage.setItem('cawl_lang', lang); } catch (e) {}
    $$('.lang-switch button').forEach(function (b) {
      var on = b.getAttribute('data-lang') === lang;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (META[lang].title) { document.title = META[lang].title; }
    var md = $('meta[name="description"]');
    if (md && META[lang].desc) { md.setAttribute('content', META[lang].desc); }
    $$('[data-en-placeholder]').forEach(function (el) {
      var v = el.getAttribute('data-' + lang + '-placeholder');
      if (v !== null) { el.setAttribute('placeholder', v); }
    });
    $$('.submit-label').forEach(function (el) {
      el.textContent = MSG[lang].submit;
    });
  }

  $$('.lang-switch button').forEach(function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
  });

  var savedLang = null;
  try { savedLang = localStorage.getItem('cawl_lang'); } catch (e) {}
  if (!savedLang) {
    savedLang = (navigator.language || '').toLowerCase().indexOf('zh') === 0 ? 'zh' : 'en';
  }
  setLang(savedLang);

  /* ------------------------------------------------------------------ */
  /* Mobile navigation                                                   */
  /* ------------------------------------------------------------------ */
  var header = $('.site-header');
  var navToggle = $('.nav-toggle');
  if (navToggle && header) {
    navToggle.addEventListener('click', function () {
      var open = header.classList.toggle('nav-open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('.nav-links a').forEach(function (a) {
      a.addEventListener('click', function () {
        header.classList.remove('nav-open');
        navToggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* Enquiry tabs                                                        */
  /* ------------------------------------------------------------------ */
  function activateTab(name) {
    $$('.tab').forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.form-pane').forEach(function (p) {
      p.classList.toggle('active', p.getAttribute('data-pane') === name);
    });
  }

  $$('.tab').forEach(function (t) {
    t.addEventListener('click', function () { activateTab(t.getAttribute('data-tab')); });
  });

  $$('[data-open-tab]').forEach(function (a) {
    a.addEventListener('click', function () { activateTab(a.getAttribute('data-open-tab')); });
  });

  /* ------------------------------------------------------------------ */
  /* Attribution (UTM) capture — first touch kept for the session        */
  /* ------------------------------------------------------------------ */
  var ATTR_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'ref'];
  function captureAttribution() {
    var params = new URLSearchParams(window.location.search);
    var found = {};
    var any = false;
    ATTR_KEYS.forEach(function (k) {
      var v = params.get(k);
      if (v) { found[k] = v.slice(0, 80); any = true; }
    });
    try {
      var existing = sessionStorage.getItem('cawl_attr');
      if (any) { sessionStorage.setItem('cawl_attr', JSON.stringify(found)); return found; }
      return existing ? JSON.parse(existing) : {};
    } catch (e) { return found; }
  }
  var attribution = captureAttribution();

  /* ------------------------------------------------------------------ */
  /* Form validation + submit                                            */
  /* ------------------------------------------------------------------ */
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/;
  var URL_RE = /^(https?:\/\/)?([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(:\d+)?(\/[^\s]*)?$/i;

  function fieldError(el, msgKey, show) {
    var wrap = el.closest('.field') || el.closest('.consent-block') || el.parentElement;
    var box = wrap ? wrap.querySelector('.err') : null;
    el.classList.toggle('invalid', !!show);
    if (box) {
      if (show) {
        var m = MSG[currentLang()][msgKey] || msgKey;
        box.textContent = (msgKey === 'required' && el.getAttribute('data-label-en'))
          ? (currentLang() === 'zh' ? '必填：' : 'Required: ') + (currentLang() === 'zh' ? el.getAttribute('data-label-zh') : el.getAttribute('data-label-en'))
          : m;
        box.classList.add('show');
      } else {
        box.classList.remove('show');
      }
    }
    if (show) { el.setAttribute('aria-invalid', 'true'); } else { el.removeAttribute('aria-invalid'); }
  }

  function validate(form) {
    var ok = true;
    var firstBad = null;
    // clear
    $$('.invalid', form).forEach(function (el) { el.classList.remove('invalid'); });
    $$('.err.show', form).forEach(function (el) { el.classList.remove('show'); });

    $$('[required], [data-required]', form).forEach(function (el) {
      if (el.type === 'checkbox') { return; } // handled separately
      var v = (el.value || '').trim();
      if (!v) { fieldError(el, 'required', true); ok = false; firstBad = firstBad || el; return; }
      if (el.type === 'email' && !EMAIL_RE.test(v)) { fieldError(el, 'email', true); ok = false; firstBad = firstBad || el; return; }
      if (el.getAttribute('data-rule') === 'url' && !URL_RE.test(v)) { fieldError(el, 'url', true); ok = false; firstBad = firstBad || el; return; }
    });

    // trade checkboxes
    var boxes = $$('input[name="trades"]', form);
    if (boxes.length) {
      var checked = boxes.filter(function (b) { return b.checked; });
      if (!checked.length) {
        var wrap = $('.trade-checks', form);
        var box = wrap && wrap.parentElement.querySelector('.err');
        if (wrap) { wrap.style.borderColor = '#b4362a'; }
        if (box) { box.textContent = MSG[currentLang()].trades; box.classList.add('show'); }
        ok = false; firstBad = firstBad || boxes[0];
      } else if ($('.trade-checks', form)) {
        $('.trade-checks', form).style.borderColor = '';
      }
      // "Other" trade needs a description
      var other = $('input[name="trades"][value="Other"]', form);
      var otherText = $('input[name="trade_other"]', form);
      if (other && other.checked && otherText && !otherText.value.trim()) {
        fieldError(otherText, 'otherTrade', true); ok = false; firstBad = firstBad || otherText;
      }
    }

    // consent
    var consent = $('input[name="consent_privacy"]', form);
    if (consent && !consent.checked) {
      var cbox = consent.closest('.consent-block').querySelector('.err');
      if (cbox) { cbox.textContent = MSG[currentLang()].consent; cbox.classList.add('show'); }
      ok = false; firstBad = firstBad || consent;
    }

    if (firstBad && firstBad.focus) { try { firstBad.focus({ preventScroll: false }); } catch (e) { firstBad.focus(); } }
    return ok;
  }

  function serialize(form) {
    var fd = new FormData(form);
    var out = { type: form.getAttribute('data-type') };
    var trades = [];
    fd.forEach(function (value, key) {
      if (key === 'trades') { trades.push(String(value)); return; }
      if (key === 'hp_website' || key === '_ts') { return; }
      if (key === 'consent_privacy' || key === 'marketing_optin') { out[key] = true; return; }
      out[key] = typeof value === 'string' ? value.trim().slice(0, 4000) : value;
    });
    if (!out.consent_privacy) { out.consent_privacy = false; }
    out.marketing_optin = !!$('input[name="marketing_optin"]', form) && $('input[name="marketing_optin"]', form).checked;
    if (trades.length) { out.trades = trades; }
    out.attribution = attribution;
    out.page_url = window.location.href;
    out.hp_website = (form.querySelector('input[name="hp_website"]') || {}).value || '';
    out.elapsed_ms = Date.now() - form._startedAt;
    return out;
  }

  function showAlert(form, text) {
    var box = form.querySelector('.form-alert');
    if (!box) { return; }
    box.innerHTML = '';
    box.appendChild(document.createTextNode(text));
    var mail = document.createElement('a');
    mail.href = 'mailto:' + (CFG.fallbackEmail || '');
    mail.textContent = CFG.fallbackEmail || '';
    box.appendChild(mail);
    box.classList.add('show');
    box.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }

  function initForm(form) {
    form._startedAt = Date.now();
    form.setAttribute('novalidate', 'novalidate');

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var alertBox = form.querySelector('.form-alert');
      if (alertBox) { alertBox.classList.remove('show'); }

      var honey = (form.querySelector('input[name="hp_website"]') || {}).value || '';
      if (honey.trim() !== '' || (Date.now() - form._startedAt) < 2500) {
        // silently accept for bots, never store
        window.location.href = 'thank-you.html?type=' + form.getAttribute('data-type');
        return;
      }

      if (!validate(form)) { return; }

      var btn = form.querySelector('button[type="submit"]');
      var label = btn ? btn.querySelector('.submit-label') : null;
      var original = label ? label.textContent : '';
      if (btn) { btn.disabled = true; }
      if (label) { label.textContent = MSG[currentLang()].sending; }

      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, 20000);

      fetch((CFG.apiBase || '') + '/api/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(serialize(form)),
        signal: ctrl.signal
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) { return { status: res.status, data: data }; });
      }).then(function (r) {
        clearTimeout(timer);
        if (r.status === 200 && r.data && r.data.ok) {
          window.location.href = 'thank-you.html?type=' + form.getAttribute('data-type');
          return;
        }
        if (r.status === 429) { showAlert(form, MSG[currentLang()].tooMany); }
        else { showAlert(form, MSG[currentLang()].failed); }
      }).catch(function () {
        clearTimeout(timer);
        showAlert(form, MSG[currentLang()].failed);
      }).finally(function () {
        if (btn) { btn.disabled = false; }
        if (label) { label.textContent = original || MSG[currentLang()].submit; }
      });
    });

    // live clearing of errors
    form.addEventListener('input', function (ev) {
      var el = ev.target;
      if (el && el.classList && el.classList.contains('invalid')) {
        fieldError(el, 'required', false);
      }
    });
    form.addEventListener('change', function (ev) {
      var t = ev.target;
      if (t && t.name === 'trades') {
        var wrap = form.querySelector('.trade-checks');
        if (wrap) { wrap.style.borderColor = ''; }
        var box = wrap && wrap.parentElement.querySelector('.err');
        if (box) { box.classList.remove('show'); }
      }
    });
  }

  $$('form.enq-form').forEach(initForm);

  /* ------------------------------------------------------------------ */
  /* Footer year                                                         */
  /* ------------------------------------------------------------------ */
  $$('[data-year]').forEach(function (el) { el.textContent = String(new Date().getFullYear()); });
})();
