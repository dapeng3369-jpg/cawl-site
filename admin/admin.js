/* CAWL Business Lead Console — talks to /api/leads (GET list, PATCH update).
   No third-party libraries. The admin token is kept in sessionStorage only. */
(function () {
  'use strict';
  var TOKEN_KEY = 'cawl_admin_token';
  var STATUSES = ['New', 'Pending Verification', 'Qualified', 'Contacted', 'Negotiating', 'Converted', 'Rejected'];
  var $ = function (s) { return document.querySelector(s); };
  var state = { token: '', all: [], rows: [], active: null };

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(iso) {
    if (!iso) { return ''; }
    var d = new Date(iso);
    return isNaN(d) ? iso : d.toLocaleString('en-AU', { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
  }
  function badge(status) {
    var cls = String(status || 'New').split(' ')[0];
    return '<span class="badge status-' + esc(cls) + '">' + esc(status || 'New') + '</span>';
  }
  function api(path, opts) {
    opts = opts || {};
    opts.headers = Object.assign({ 'X-Admin-Token': state.token, 'Content-Type': 'application/json' }, opts.headers || {});
    return fetch(path, opts).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || ('HTTP ' + r.status)); e.status = r.status; throw e; }
        return d;
      });
    });
  }

  /* ---------------- gate ---------------- */
  function showGate(msg) {
    $('#gate').hidden = false; $('#app').hidden = true;
    $('#gate-error').textContent = msg || '';
  }
  function showApp() { $('#gate').hidden = true; $('#app').hidden = false; }

  $('#gate-form').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var t = $('#token').value.trim();
    if (!t) { $('#gate-error').textContent = 'Please enter the access token.'; return; }
    state.token = t;
    api('/api/leads').then(function (d) {
      try { sessionStorage.setItem(TOKEN_KEY, t); } catch (e) {}
      showApp(); state.all = d.leads || []; buildFilters(); state.rows = state.all.slice(); render(); $('#token').value = '';
    }).catch(function (err) {
      showGate(err.status === 401 ? 'Token not recognised.' : 'Could not load leads: ' + err.message);
    });
  });

  $('#logout').addEventListener('click', function () {
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) {}
    state.token = ''; state.all = []; showGate('');
  });

  /* ---------------- filters ---------------- */
  function uniq(key) {
    var s = {};
    state.all.forEach(function (l) { if (l[key]) { s[l[key]] = 1; } });
    return Object.keys(s).sort();
  }
  function fillSelect(sel, values, label) {
    var cur = sel.value;
    sel.innerHTML = '<option value="">' + label + '</option>' + values.map(function (v) {
      return '<option value="' + esc(v) + '">' + esc(v) + '</option>';
    }).join('');
    sel.value = cur;
  }
  function buildFilters() {
    fillSelect($('#f-status'), STATUSES, 'All statuses');
    fillSelect($('#f-industry'), uniq('industry'), 'All industries');
    fillSelect($('#f-city'), uniq('city'), 'All cities');
    fillSelect($('#f-workers'), uniq('worker_quantity'), 'All worker bands');
    fillSelect($('#f-source'), uniq('lead_source'), 'All sources');
  }
  function applyFilters() {
    var q = $('#f-q').value.trim().toLowerCase();
    var st = $('#f-status').value, ty = $('#f-type').value, ind = $('#f-industry').value;
    var city = $('#f-city').value, wk = $('#f-workers').value, src = $('#f-source').value;
    state.rows = state.all.filter(function (l) {
      if (st && l.status !== st) { return false; }
      if (ty && l.type !== ty) { return false; }
      if (ind && l.industry !== ind) { return false; }
      if (city && l.city !== city) { return false; }
      if (wk && l.worker_quantity !== wk) { return false; }
      if (src && l.lead_source !== src) { return false; }
      if (q) {
        var hay = [l.id, l.company, l.contact_name, l.email, l.required_trades, l.industry, l.city, l.description, l.business_role, l.cooperation_type].join(' ').toLowerCase();
        if (hay.indexOf(q) === -1) { return false; }
      }
      return true;
    });
    render();
  }
  ['#f-q', '#f-status', '#f-type', '#f-industry', '#f-city', '#f-workers', '#f-source'].forEach(function (s) {
    $(s).addEventListener('input', applyFilters);
    $(s).addEventListener('change', applyFilters);
  });
  $('#f-clear').addEventListener('click', function () {
    ['#f-q', '#f-status', '#f-type', '#f-industry', '#f-city', '#f-workers', '#f-source'].forEach(function (s) { $(s).value = ''; });
    applyFilters();
  });

  /* ---------------- render ---------------- */
  function render() {
    var rows = state.rows;
    $('#empty').hidden = rows.length > 0;
    $('#tbody').innerHTML = rows.map(function (l) {
      return '<tr data-id="' + esc(l.id) + '">' +
        '<td><strong>' + esc(l.id) + '</strong></td>' +
        '<td>' + esc(fmtDate(l.created_at)) + '</td>' +
        '<td>' + (l.type === 'employer' ? 'Employer' : 'Partnership') + '</td>' +
        '<td>' + esc(l.company) + '</td>' +
        '<td>' + esc(l.contact_name) + (l.position ? '<br><span style="color:#7b8a9c;font-size:11.5px">' + esc(l.position) + '</span>' : '') + '</td>' +
        '<td>' + esc(l.city) + '</td>' +
        '<td>' + esc(l.industry) + '</td>' +
        '<td class="trades">' + esc(l.required_trades || l.cooperation_type || '') + '</td>' +
        '<td>' + esc(l.worker_quantity || '—') + '</td>' +
        '<td>' + esc(l.lead_source || '') + '</td>' +
        '<td>' + badge(l.status) + '</td>' +
        '</tr>';
    }).join('');
    var counts = {};
    state.all.forEach(function (l) { counts[l.status] = (counts[l.status] || 0) + 1; });
    var kpis = [
      ['Total leads', state.all.length],
      ['New', counts['New'] || 0],
      ['Pending verification', counts['Pending Verification'] || 0],
      ['Qualified or later', (counts['Qualified'] || 0) + (counts['Contacted'] || 0) + (counts['Negotiating'] || 0) + (counts['Converted'] || 0)],
      ['Converted', counts['Converted'] || 0]
    ];
    $('#kpis').innerHTML = kpis.map(function (k) { return '<div class="kpi"><b>' + k[1] + '</b><span>' + k[0] + '</span></div>'; }).join('');
  }

  $('#tbody').addEventListener('click', function (ev) {
    var tr = ev.target.closest('tr[data-id]');
    if (!tr) { return; }
    var lead = state.all.filter(function (l) { return l.id === tr.getAttribute('data-id'); })[0];
    if (lead) { openDrawer(lead); }
  });

  /* ---------------- drawer ---------------- */
  function row(label, value) {
    return '<dt>' + esc(label) + '</dt><dd>' + (value === '' || value == null ? '—' : esc(value)) + '</dd>';
  }
  function openDrawer(l) {
    state.active = l;
    $('#d-title').textContent = l.company || 'Lead';
    $('#d-sub').textContent = l.id + ' · ' + (l.type === 'employer' ? 'Australian Employer' : 'Business Partnership') + ' · ' + fmtDate(l.created_at);
    var html = '<dl class="kv">' +
      row('Contact', l.contact_name) +
      row('Position / Role', l.position || l.business_role) +
      row('Email', l.email) +
      row('Website', l.website) +
      row('City / Location', l.city) +
      row('Industry', l.industry) +
      row('Trades', l.required_trades) +
      row('Workers', l.worker_quantity) +
      row('Timeline', l.timeline) +
      row('Cooperation type', l.cooperation_type) +
      row('Lead source', l.lead_source) +
      row('UTM', l.utm) +
      row('Consent', (l.consent_privacy ? 'Given ' + fmtDate(l.consent_at) : 'Not recorded') + (l.marketing_optin ? ' · marketing opt-in' : '')) +
      row('Page', l.page_url) +
      '<dt>Description</dt><dd class="block">' + esc(l.description || '—') + '</dd>' +
      '<dt>Additional</dt><dd class="block">' + esc(l.additional_info || '—') + '</dd>' +
      '</dl>';
    $('#d-body').innerHTML = html;
    $('#d-status').innerHTML = STATUSES.map(function (s) { return '<option>' + s + '</option>'; }).join('');
    $('#d-status').value = STATUSES.indexOf(l.status) >= 0 ? l.status : 'New';
    $('#d-verification').value = l.verification_status || 'Unverified';
    $('#d-followup').value = l.follow_up_date || '';
    $('#d-notes').value = l.admin_notes || '';
    $('#d-msg').textContent = '';
    $('#d-msg').className = 'd-msg';
    $('#drawer').hidden = false;
  }
  $('#d-close').addEventListener('click', function () { $('#drawer').hidden = true; });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { $('#drawer').hidden = true; } });

  $('#d-save').addEventListener('click', function () {
    if (!state.active) { return; }
    var body = {
      id: state.active.id,
      status: $('#d-status').value,
      verification_status: $('#d-verification').value,
      follow_up_date: $('#d-followup').value,
      admin_notes: $('#d-notes').value
    };
    var msg = $('#d-msg');
    msg.className = 'd-msg'; msg.textContent = 'Saving…';
    api('/api/leads', { method: 'PATCH', body: JSON.stringify(body) }).then(function () {
      Object.assign(state.active, body, { updated_at: new Date().toISOString() });
      msg.textContent = 'Saved';
      render();
    }).catch(function (e) {
      msg.className = 'd-msg err'; msg.textContent = 'Save failed: ' + e.message;
    });
  });

  /* ---------------- CSV export ---------------- */
  var CSV_COLS = ['id', 'created_at', 'type', 'company', 'contact_name', 'position', 'email', 'website', 'city', 'industry',
    'required_trades', 'worker_quantity', 'cooperation_type', 'business_role', 'timeline', 'description', 'additional_info',
    'marketing_optin', 'consent_privacy', 'consent_at', 'lead_source', 'utm', 'status', 'verification_status', 'follow_up_date', 'admin_notes'];
  function csvCell(v) {
    var s = String(v == null ? '' : v).replace(/"/g, '""');
    return /[",\n]/.test(s) ? '"' + s + '"' : s;
  }
  $('#export').addEventListener('click', function () {
    var rows = state.rows.length ? state.rows : state.all;
    var csv = '\ufeff' + [CSV_COLS.join(',')].concat(rows.map(function (l) {
      return CSV_COLS.map(function (c) { return csvCell(l[c]); }).join(',');
    })).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'cawl-leads-' + new Date().toISOString().slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
  });

  $('#refresh').addEventListener('click', function () { load(); });
  function load() {
    return api('/api/leads').then(function (d) {
      state.all = d.leads || []; buildFilters(); state.rows = state.all.slice(); render();
    }).catch(function (e) {
      if (e.status === 401) { showGate('Session expired — please enter the token again.'); throw e; }
    });
  }

  /* ---------------- boot ---------------- */
  var saved = null;
  try { saved = sessionStorage.getItem(TOKEN_KEY); } catch (e) {}
  if (saved) { state.token = saved; load().then(function () { showApp(); }).catch(function () { showGate(''); }); }
  else { showGate(''); }
})();
