/* IAM policy evaluator widget UI ('iam-eval', BUILD-PROMPT A8 item 1). The logic is src/widgets/iam-eval.js (IamEval);
   this file only builds the form, runs IamEval.evaluate() and steps through the result with Widgets.controls().
   Contract: docs/CONTENT-SCHEMA.md section 10. Styles: src/styles/60-w-iam-eval.css (all under .w-iam-eval). */
(function () {
  'use strict';
  if (typeof Widgets === 'undefined' || typeof IamEval === 'undefined') return;

  var MAX_POLICIES = 5;
  var BASE_MS = 1400;
  var TYPE_OPTIONS = [
    ['identity', 'Identity-based policy'], ['resource', 'Resource-based policy'], ['boundary', 'Permissions boundary'],
    ['scp', 'Service control policy (SCP)'], ['rcp', 'Resource control policy (RCP)'], ['session', 'Session policy']
  ];
  var PRINCIPAL_OPTIONS = [
    ['user', 'IAM user'], ['role', 'IAM role'], ['assumed-role', 'Role session (assumed role)'],
    ['service', 'AWS service principal'], ['federated', 'Federated (OIDC or SAML)']
  ];
  var LEVEL_OPTIONS = [['account', 'Account'], ['ou', 'Organisational unit (OU)'], ['root', 'Organisation root']];
  var CONTEXT_KEYS = ['aws:SourceIp', 'aws:SecureTransport', 'aws:RequestedRegion', 'aws:PrincipalOrgID', 'aws:SourceArn',
    'aws:SourceAccount', 'aws:MultiFactorAuthPresent', 'aws:ViaAWSService', 'aws:SourceVpce', 'aws:TagKeys', 'aws:CurrentTime',
    'aws:TokenIssueTime', 'aws:PrincipalTag/team', 'kms:ViaService', 'kms:CallerAccount', 's3:prefix',
    'token.actions.githubusercontent.com:sub', 'token.actions.githubusercontent.com:aud'];
  var RESULT_TEXT = { deny: 'Explicit deny', allow: 'Allow', 'no-match': 'No match', 'not-applicable': 'Not applicable', 'implicit-deny': 'Implicit deny' };
  var RESULT_BADGE = { deny: 'badge-bad', allow: 'badge-ok', 'no-match': 'badge-muted', 'not-applicable': 'badge-muted', 'implicit-deny': 'badge-warn' };
  var DECISION_TEXT = { Allow: 'Allowed', ExplicitDeny: 'Explicit deny', ImplicitDeny: 'Implicit deny' };
  var DECISION_BADGE = { Allow: 'badge-ok', ExplicitDeny: 'badge-bad', ImplicitDeny: 'badge-warn' };
  var counter = 0;

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on' && typeof v === 'function') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? '' : String(v));
    });
    [].concat(kids === undefined || kids === null ? [] : kids).forEach(function (c) { if (c !== null && c !== undefined && c !== false) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function options(select, list, value) {
    list.forEach(function (o) { var opt = el('option', { value: o[0], text: o[1] }); if (o[0] === value) opt.selected = true; select.appendChild(opt); });
    return select;
  }
  function field(id, labelText, control, hint) {
    control.id = id;
    var kids = [el('label', { 'for': id }, labelText), control];
    if (hint) { var hid = id + '-hint'; control.setAttribute('aria-describedby', hid); kids.push(el('p', { 'class': 'hint', id: hid, text: hint })); }
    return el('div', { 'class': 'field' }, kids);
  }
  function wide(node) { node.classList.add('iam-wide'); return node; }
  function optionalLabel(text) { return [text + ' ', el('span', { 'class': 'muted iam-opt', text: '(optional)' })]; }
  function pretty(doc) { if (typeof doc === 'string') return doc; try { return JSON.stringify(doc, null, 2); } catch (e) { return ''; } }
  function parseValue(raw) {
    var v = String(raw).trim();
    if (v.charAt(0) === '[' && v.charAt(v.length - 1) === ']') {
      try { var arr = JSON.parse(v); if (Object.prototype.toString.call(arr) === '[object Array]') return arr.map(String); } catch (e) { /* fall through */ }
      var inner = v.slice(1, -1).trim();
      return inner ? inner.split(',').map(function (x) { return x.trim().replace(/^["']|["']$/g, ''); }) : [];
    }
    return v;
  }
  function showValue(v) { return Object.prototype.toString.call(v) === '[object Array]' ? '[' + v.join(', ') + ']' : String(v); }
  function parseTags(text) {
    var out = {};
    String(text || '').split(',').forEach(function (pair) { var i = pair.indexOf('='); if (i > 0) { var k = pair.slice(0, i).trim(); if (k) out[k] = pair.slice(i + 1).trim(); } });
    return out;
  }
  function tagsText(tags) { return tags ? Object.keys(tags).map(function (k) { return k + '=' + tags[k]; }).join(', ') : ''; }

  function mount(host, opts) {
    opts = opts || {};
    var id = 'iam' + (++counter);
    var presetId = IamEval.presets[opts.preset] ? opts.preset : IamEval.presetIds[0];
    var variantId = opts.variant || null;
    var state = { policies: [], result: null, input: null, index: 0, timer: null, speed: 1, stale: false, predicted: null };
    var cleanups = [];
    function emit(ev) { if (typeof opts.onEvent === 'function') { try { opts.onEvent(ev); } catch (e) { /* a host error must not break the widget */ } } }

    host.innerHTML = '';
    var root = el('div', { 'class': 'w-iam-eval' });
    host.appendChild(root);

    // ---------------------------------------------------------------- header and scenario picker
    root.appendChild(el('div', { 'class': 'iam-head' }, [
      el('p', { 'class': 'iam-title' }, [el('strong', { text: 'IAM policy evaluator' }), ' ', el('span', { 'class': 'badge badge-warn', text: 'Simulated' })]),
      el('p', { 'class': 'iam-sim', text: 'Simulation of documented behaviour. Confirm real cases with the IAM policy simulator and CloudTrail.' })
    ]));
    var presetSel = el('select', { 'class': 'select' });
    IamEval.presetIds.forEach(function (pid) { var o = el('option', { value: pid, text: IamEval.presets[pid].title }); if (pid === presetId) o.selected = true; presetSel.appendChild(o); });
    var variantSel = el('select', { 'class': 'select' });
    var variantField = field(id + '-variant', 'Request variant', variantSel);
    var resetBtn = el('button', { type: 'button', 'class': 'btn btn-sm', text: 'Reload scenario' });
    root.appendChild(el('div', { 'class': 'iam-scenario' }, [field(id + '-preset', 'Scenario', presetSel), variantField, el('div', { 'class': 'iam-scenario-actions' }, [resetBtn])]));
    var goal = el('p', { 'class': 'iam-goal' });
    root.appendChild(goal);

    // ---------------------------------------------------------------- policies
    var grid = el('div', { 'class': 'iam-grid' });
    root.appendChild(grid);
    var polTitleId = id + '-pol-title';
    var policyList = el('div', { 'class': 'iam-policy-list' });
    var addBtn = el('button', { type: 'button', 'class': 'btn btn-sm', text: 'Add policy' });
    var addNote = el('p', { 'class': 'hint iam-add-note', 'aria-live': 'polite' });
    grid.appendChild(el('div', { 'class': 'iam-col iam-policies', role: 'group', 'aria-labelledby': polTitleId }, [
      el('p', { 'class': 'iam-section-title', id: polTitleId }, ['Policies ', el('span', { 'class': 'muted iam-opt', text: '(up to five)' })]),
      policyList, el('div', { 'class': 'row' }, [addBtn, addNote])
    ]));

    // ---------------------------------------------------------------- request form
    var f = {
      principalArn: el('input', { 'class': 'input input-sm', type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' }),
      principalType: options(el('select', { 'class': 'select' }), PRINCIPAL_OPTIONS),
      principalAccount: el('input', { 'class': 'input input-sm', type: 'text', inputmode: 'numeric', autocomplete: 'off' }),
      orgId: el('input', { 'class': 'input input-sm', type: 'text', autocomplete: 'off', spellcheck: 'false' }),
      tags: el('input', { 'class': 'input input-sm', type: 'text', autocomplete: 'off', spellcheck: 'false' }),
      mgmt: el('input', { 'class': 'input input-sm', type: 'text', inputmode: 'numeric', autocomplete: 'off' }),
      action: el('input', { 'class': 'input input-sm', type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' }),
      resourceArn: el('input', { 'class': 'input input-sm', type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off' }),
      resourceAccount: el('input', { 'class': 'input input-sm', type: 'text', inputmode: 'numeric', autocomplete: 'off' })
    };
    var listId = id + '-keys';
    var datalist = el('datalist', { id: listId });
    CONTEXT_KEYS.forEach(function (k) { datalist.appendChild(el('option', { value: k })); });
    var ctxRows = el('div', { 'class': 'iam-ctx-rows' });
    var addCtxBtn = el('button', { type: 'button', 'class': 'btn btn-sm', text: 'Add context key' });
    var derivedNote = el('p', { 'class': 'hint iam-derived' });
    grid.appendChild(el('fieldset', { 'class': 'iam-col iam-request' }, [
      el('legend', { 'class': 'iam-section-title', text: 'Request' }),
      el('div', { 'class': 'iam-fields' }, [
        wide(field(id + '-parn', 'Principal ARN', f.principalArn)),
        field(id + '-ptype', 'Principal type', f.principalType),
        field(id + '-pacct', 'Principal account', f.principalAccount),
        field(id + '-org', optionalLabel('Organisation ID'), f.orgId),
        field(id + '-tags', optionalLabel('Principal tags'), f.tags, 'key=value, separated by commas'),
        field(id + '-mgmt', optionalLabel('Management account'), f.mgmt, 'SCPs and RCPs do not apply to this account'),
        field(id + '-action', 'Action', f.action, 'service:Action, for example s3:GetObject'),
        wide(field(id + '-rarn', 'Resource ARN', f.resourceArn, 'Use * for actions without a resource')),
        field(id + '-racct', 'Resource account', f.resourceAccount)
      ]),
      el('fieldset', { 'class': 'iam-context' }, [
        el('legend', { text: 'Context keys' }),
        ctxRows, datalist,
        el('div', { 'class': 'row' }, [addCtxBtn]),
        el('p', { 'class': 'hint', text: 'Values are text, true or false, numbers, dates or IP addresses. Write [a, b] for a list and [] for an empty list.' }),
        derivedNote
      ])
    ]));

    // ---------------------------------------------------------------- predict and evaluate
    var predName = id + '-predict';
    var predAllow = el('input', { type: 'radio', name: predName, value: 'Allow' });
    var predDeny = el('input', { type: 'radio', name: predName, value: 'Deny' });
    var evalBtn = el('button', { type: 'button', 'class': 'btn btn-primary', text: 'Evaluate' });
    var runMsg = el('p', { 'class': 'iam-run-msg', role: 'status' });
    root.appendChild(el('div', { 'class': 'iam-run card card-flat' }, [
      el('fieldset', { 'class': 'iam-predict' }, [
        el('legend', { text: 'Predict first: will AWS allow this request?' }),
        el('div', { 'class': 'seg' }, [el('label', null, [predAllow, el('span', { text: 'Allow' })]), el('label', null, [predDeny, el('span', { text: 'Deny' })])])
      ]),
      evalBtn, runMsg
    ]));

    // ---------------------------------------------------------------- result and step-through
    var resTitleId = id + '-res-title';
    var verdict = el('div', { 'class': 'iam-verdict', hidden: true });
    var progress = el('p', { 'class': 'iam-progress' });
    var now = el('div', { 'class': 'iam-now', 'aria-live': 'polite' });
    var stepsList = el('ol', { 'class': 'iam-steps', 'aria-label': 'Evaluation steps so far' });
    var view = el('div', { 'class': 'iam-view' });
    var staleNote = el('p', { 'class': 'iam-stale', hidden: true, text: 'You changed the scenario after this evaluation. Press Evaluate again to update it.' });
    var controls = Widgets.controls({
      label: 'Step-through controls',
      onPlay: play, onPause: pause, onStep: function () { pause(); controls.setPlaying(false); next(); },
      onReset: function () { pause(); state.index = 0; renderSteps(); }, onSpeed: function (s) { state.speed = s || 1; if (state.timer) { pause(); play(); } }
    });
    cleanups.push(function () { controls.destroy(); });
    var result = el('section', { 'class': 'iam-result', 'aria-labelledby': resTitleId, hidden: true }, [
      el('p', { 'class': 'iam-section-title', id: resTitleId, text: 'Evaluation, step by step' }),
      staleNote, verdict, controls.el, progress,
      el('div', { 'class': 'iam-result-grid' }, [el('div', { 'class': 'iam-result-main' }, [now, stepsList]), view])
    ]);
    root.appendChild(result);

    // ---------------------------------------------------------------- policy cards
    function policyCard(p) {
      var n = ++counter;
      var card = { type: p.type || 'identity' };
      var titleId = id + '-pt' + n, msgId = id + '-pm' + n;
      card.title = el('p', { 'class': 'iam-policy-title', id: titleId });
      card.name = el('input', { 'class': 'input input-sm', type: 'text', value: p.name || '', autocomplete: 'off' });
      card.typeSel = options(el('select', { 'class': 'select' }), TYPE_OPTIONS, card.type);
      card.account = el('input', { 'class': 'input input-sm', type: 'text', inputmode: 'numeric', autocomplete: 'off', value: p.account || '' });
      card.attached = el('input', { 'class': 'input input-sm', type: 'text', spellcheck: 'false', autocomplete: 'off', value: [].concat(p.attachedTo || []).join(', ') });
      card.level = options(el('select', { 'class': 'select' }), LEVEL_OPTIONS, p.level || 'account');
      card.json = el('textarea', { 'class': 'textarea iam-json', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-describedby': msgId });
      card.json.value = pretty(p.document);
      card.msg = el('div', { 'class': 'iam-msg', id: msgId });
      card.remove = el('button', { type: 'button', 'class': 'btn btn-sm btn-ghost btn-danger', text: 'Remove' });
      card.attachedField = field(id + '-pa' + n, optionalLabel('Attached to (resource ARN)'), card.attached);
      card.levelField = field(id + '-pl' + n, 'Attached at', card.level);
      card.el = el('div', { 'class': 'iam-policy card card-flat', role: 'group', 'aria-labelledby': titleId }, [
        el('div', { 'class': 'iam-policy-head' }, [card.title, card.remove]),
        el('div', { 'class': 'iam-policy-fields' }, [
          field(id + '-pn' + n, 'Name', card.name),
          field(id + '-py' + n, 'Type', card.typeSel),
          field(id + '-pc' + n, optionalLabel('Account'), card.account),
          card.attachedField, card.levelField
        ]),
        field(id + '-pj' + n, 'Policy JSON', card.json),
        card.msg
      ]);
      var timer = null;
      card.json.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { validate(card); }, 250); markStale(); });
      card.typeSel.addEventListener('change', function () { card.type = card.typeSel.value; syncCard(card); validate(card); markStale(); });
      [card.name, card.account, card.attached, card.level].forEach(function (c) { c.addEventListener('input', function () { if (c === card.name) titles(); markStale(); }); c.addEventListener('change', markStale); });
      card.remove.addEventListener('click', function () { removePolicy(card); });
      syncCard(card);
      validate(card);
      return card;
    }
    function syncCard(card) {
      card.attachedField.hidden = card.type !== 'resource';
      card.levelField.hidden = card.type !== 'scp';
      card.account.placeholder = card.type === 'resource' || card.type === 'rcp' ? 'the resource\'s account' : 'the principal\'s account';
      card.attached.placeholder = 'the requested resource';
      var lines = card.json.value.split('\n').length;
      card.json.rows = Math.max(6, Math.min(18, lines + 1));
    }
    function validate(card) {
      var v = IamEval.validatePolicy(card.json.value, card.type);
      card.msg.innerHTML = '';
      card.json.setAttribute('aria-invalid', v.ok ? 'false' : 'true');
      if (v.ok && !v.warnings.length) card.msg.appendChild(el('p', { 'class': 'iam-ok', text: 'Valid policy.' }));
      if (v.errors.length) card.msg.appendChild(el('ul', { 'class': 'iam-errors' }, v.errors.map(function (e) { return el('li', null, [e.path ? el('code', { text: e.path }) : null, e.path ? ' ' : '', e.message]); })));
      if (v.warnings.length) card.msg.appendChild(el('ul', { 'class': 'iam-warnings' }, v.warnings.map(function (e) { return el('li', null, [el('span', { 'class': 'iam-warn-label', text: 'Note: ' }), e.message]); })));
      card.valid = v.ok;
      return v;
    }
    function titles() {
      state.policies.forEach(function (c, i) {
        c.title.textContent = 'Policy ' + (i + 1);
        c.remove.setAttribute('aria-label', 'Remove policy ' + (i + 1) + (c.name.value ? ' (' + c.name.value + ')' : ''));
      });
      addBtn.disabled = state.policies.length >= MAX_POLICIES;
      addNote.textContent = state.policies.length >= MAX_POLICIES ? 'Five policies is the maximum.' : '';
    }
    function addPolicy(p, focus) {
      if (state.policies.length >= MAX_POLICIES) return;
      var card = policyCard(p || { type: 'identity', name: '', document: { Version: '2012-10-17', Statement: [{ Effect: 'Allow', Action: 's3:GetObject', Resource: '*' }] } });
      state.policies.push(card);
      policyList.appendChild(card.el);
      titles();
      if (focus) card.name.focus();
    }
    function removePolicy(card) {
      var i = state.policies.indexOf(card);
      if (i < 0) return;
      state.policies.splice(i, 1);
      card.el.remove();
      titles();
      markStale();
      var nextCard = state.policies[i] || state.policies[i - 1];
      if (nextCard) nextCard.name.focus(); else addBtn.focus();
    }
    addBtn.addEventListener('click', function () { addPolicy(null, true); markStale(); });

    // ---------------------------------------------------------------- context rows
    function addContext(key, value, focus) {
      var n = ++counter;
      var k = el('input', { 'class': 'input input-sm iam-ctx-key', type: 'text', list: listId, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', id: id + '-ck' + n, value: key || '' });
      var v = el('input', { 'class': 'input input-sm iam-ctx-value', type: 'text', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', id: id + '-cv' + n, value: value === undefined ? '' : showValue(value) });
      var rm = el('button', { type: 'button', 'class': 'btn btn-sm btn-ghost iam-ctx-remove', text: 'Remove' });
      var row = el('div', { 'class': 'iam-ctx-row' }, [
        el('label', { 'class': 'visually-hidden', 'for': k.id, text: 'Context key' }), k,
        el('label', { 'class': 'visually-hidden', 'for': v.id, text: 'Value' }), v, rm
      ]);
      function label() { rm.setAttribute('aria-label', 'Remove context key ' + (k.value || '(empty)')); v.setAttribute('aria-label', 'Value for ' + (k.value || 'the context key')); }
      label();
      k.addEventListener('input', function () { label(); markStale(); });
      v.addEventListener('input', markStale);
      rm.addEventListener('click', function () {
        var rows = Array.prototype.slice.call(ctxRows.children), i = rows.indexOf(row);
        row.remove(); markStale();
        var nextRow = ctxRows.children[i] || ctxRows.children[i - 1];
        if (nextRow) nextRow.querySelector('input').focus(); else addCtxBtn.focus();
      });
      ctxRows.appendChild(row);
      if (focus) k.focus();
    }
    addCtxBtn.addEventListener('click', function () { addContext('', '', true); markStale(); });
    Object.keys(f).forEach(function (k) { f[k].addEventListener('input', markStale); f[k].addEventListener('change', markStale); });

    // ---------------------------------------------------------------- load a scenario
    function fillVariants() {
      var p = IamEval.presets[presetId];
      variantSel.innerHTML = '';
      p.variants.forEach(function (v) { var o = el('option', { value: v.id, text: v.label }); if (v.id === variantId) o.selected = true; variantSel.appendChild(o); });
      if (!p.variants.some(function (v) { return v.id === variantId; })) variantId = p.variants[0].id;
      variantField.hidden = p.variants.length < 2;
    }
    function load() {
      pause();
      var s = IamEval.scenario(presetId, variantId);
      goal.innerHTML = '';
      goal.appendChild(el('span', { 'class': 'badge badge-accent', text: 'Goal' }));
      goal.appendChild(document.createTextNode(' ' + s.goal));
      state.policies.forEach(function (c) { c.el.remove(); });
      state.policies = [];
      s.policies.forEach(function (p) { addPolicy(p, false); });
      var r = s.request || {}, pr = r.principal || {}, res = r.resource || {};
      f.principalArn.value = pr.arn || '';
      f.principalType.value = pr.type || 'user';
      f.principalAccount.value = pr.account || '';
      f.orgId.value = pr.orgId || '';
      f.tags.value = tagsText(pr.tags);
      f.mgmt.value = (s.organization && s.organization.managementAccount) || '';
      f.action.value = r.action || '';
      f.resourceArn.value = res.arn || '';
      f.resourceAccount.value = res.account || '';
      ctxRows.innerHTML = '';
      Object.keys(r.context || {}).forEach(function (k) { addContext(k, r.context[k], false); });
      state.extraPrincipal = { roleArn: pr.roleArn, userid: pr.userid };
      predAllow.checked = false; predDeny.checked = false;
      runMsg.textContent = '';
      clearResult();
    }
    presetSel.addEventListener('change', function () { presetId = presetSel.value; variantId = null; fillVariants(); load(); });
    variantSel.addEventListener('change', function () { variantId = variantSel.value; load(); });
    resetBtn.addEventListener('click', function () { load(); runMsg.textContent = 'Scenario reloaded.'; });

    // ---------------------------------------------------------------- gather the input
    function gather() {
      var context = {};
      Array.prototype.forEach.call(ctxRows.children, function (row) {
        var ins = row.querySelectorAll('input');
        var key = ins[0].value.trim();
        if (key) context[key] = parseValue(ins[1].value);
      });
      var principal = { arn: f.principalArn.value.trim(), type: f.principalType.value, account: f.principalAccount.value.trim() };
      if (f.orgId.value.trim()) principal.orgId = f.orgId.value.trim();
      var tags = parseTags(f.tags.value);
      if (Object.keys(tags).length) principal.tags = tags;
      if (state.extraPrincipal && state.extraPrincipal.userid) principal.userid = state.extraPrincipal.userid;
      return {
        request: { principal: principal, action: f.action.value.trim(), resource: { arn: f.resourceArn.value.trim(), account: f.resourceAccount.value.trim() }, context: context },
        policies: state.policies.map(function (c) {
          var p = { type: c.type, name: c.name.value.trim(), document: c.json.value };
          if (c.account.value.trim()) p.account = c.account.value.trim();
          if (c.type === 'resource' && c.attached.value.trim()) p.attachedTo = c.attached.value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
          if (c.type === 'scp') p.level = c.level.value;
          return p;
        }),
        organization: { id: f.orgId.value.trim() || undefined, managementAccount: f.mgmt.value.trim() || undefined }
      };
    }

    // ---------------------------------------------------------------- evaluate and step through
    function evaluate() {
      var predicted = predAllow.checked ? 'Allow' : predDeny.checked ? 'Deny' : null;
      if (!predicted) { runMsg.textContent = 'Predict first: choose Allow or Deny, then press Evaluate.'; predAllow.focus(); return; }
      var missing = [[f.principalArn, 'a principal ARN'], [f.action, 'an action'], [f.resourceArn, 'a resource ARN']].filter(function (x) { return !x[0].value.trim(); })[0];
      if (missing) { runMsg.textContent = 'The request needs ' + missing[1] + '.'; missing[0].focus(); return; }
      var input = gather();
      var res = IamEval.evaluate(input);
      var skipped = state.policies.filter(function (c) { return !validate(c).ok; }).length;
      state.result = res; state.input = input; state.index = 0; state.stale = false; state.predicted = predicted;
      runMsg.textContent = skipped ? skipped + (skipped === 1 ? ' policy has' : ' policies have') + ' errors; the evaluator uses what it can read and skips invalid JSON. Step through the result below.' : 'Evaluated. Step through the result below, or press Play.';
      var derived = res.context.filter(function (c) { return c.source === 'derived'; });
      derivedNote.textContent = derived.length ? 'Added for this evaluation: ' + derived.map(function (c) { return c.key + ' = ' + showValue(c.value); }).join('; ') + '.' : '';
      result.hidden = false;
      staleNote.hidden = true;
      renderSteps();
      emit({ type: 'evaluate', preset: presetId, variant: variantId, decision: res.decision, predicted: predicted, correct: matches(predicted, res.decision) });
    }
    evalBtn.addEventListener('click', evaluate);
    function matches(predicted, decision) { return predicted === 'Allow' ? decision === 'Allow' : decision !== 'Allow'; }

    function clearResult() { pause(); state.result = null; result.hidden = true; derivedNote.textContent = ''; }
    function markStale() { if (state.result && !state.stale) { state.stale = true; staleNote.hidden = false; pause(); } }
    function play() {
      if (!state.result) { controls.setPlaying(false); return; }
      if (state.index >= state.result.steps.length - 1) state.index = -1;
      pause();
      state.timer = setInterval(function () { if (!next()) { pause(); controls.setPlaying(false); } }, BASE_MS / (state.speed || 1));
      next();
      controls.setPlaying(true);
    }
    function pause() { if (state.timer) { clearInterval(state.timer); state.timer = null; } }
    function next() {
      if (!state.result || state.index >= state.result.steps.length - 1) return false;
      state.index++;
      renderSteps();
      return state.index < state.result.steps.length - 1;
    }

    function policyType(t) { var o = TYPE_OPTIONS.filter(function (x) { return x[0] === t; })[0]; return o ? o[1] : t; }
    function stepMeta(s) {
      var bits = [];
      if (s.policyName) bits.push(policyType(s.policyType) + ': ' + s.policyName);
      if (s.statement) bits.push('statement ' + (s.statement.index + 1) + (s.statement.sid ? ' (' + s.statement.sid + ')' : ''));
      return bits.join(' · ');
    }
    function renderSteps() {
      var r = state.result;
      if (!r) return;
      var steps = r.steps, i = state.index, s = steps[i], last = i === steps.length - 1;
      var stepBtn = controls.el.querySelector('.sim-step');
      // A disabled button drops keyboard focus, so move it to Reset before the last step disables Step.
      if (last && stepBtn && document.activeElement === stepBtn) controls.el.querySelector('.sim-reset').focus();
      controls.setStepEnabled(!last);
      progress.textContent = 'Step ' + (i + 1) + ' of ' + steps.length;
      stepsList.innerHTML = '';
      for (var k = 0; k <= i; k++) {
        var st = steps[k];
        stepsList.appendChild(el('li', { 'class': 'iam-step r-' + st.result + (k === i ? ' is-current' : ''), 'aria-current': k === i ? 'step' : null }, [
          el('div', { 'class': 'iam-step-head' }, [
            el('span', { 'class': 'iam-step-num', text: String(k + 1) }),
            el('span', { 'class': 'iam-step-stage', text: st.stageName }),
            el('span', { 'class': 'badge ' + RESULT_BADGE[st.result], text: RESULT_TEXT[st.result] })
          ]),
          stepMeta(st) ? el('p', { 'class': 'iam-step-meta', text: stepMeta(st) }) : null,
          k === i ? null : el('p', { 'class': 'iam-step-reason', text: st.reason })
        ]));
      }
      now.innerHTML = '';
      now.appendChild(el('p', { 'class': 'iam-now-head' }, [el('span', { 'class': 'iam-now-step', text: 'Step ' + (i + 1) + ' of ' + steps.length + ': ' }), el('strong', { text: s.stageName }), ' ', el('span', { 'class': 'badge ' + RESULT_BADGE[s.result], text: RESULT_TEXT[s.result] })]));
      if (stepMeta(s)) now.appendChild(el('p', { 'class': 'iam-step-meta', text: stepMeta(s) }));
      now.appendChild(el('p', { 'class': 'iam-now-text', text: s.reason }));
      renderView(s);
      if (last) {
        verdict.hidden = false;
        verdict.innerHTML = '';
        var ok = matches(state.predicted, r.decision);
        verdict.appendChild(el('p', { 'class': 'iam-verdict-head' }, [el('span', { 'class': 'badge ' + DECISION_BADGE[r.decision], text: DECISION_TEXT[r.decision] }), ' ', el('strong', { text: r.action + ' on ' + r.resource.arn })]));
        verdict.appendChild(el('p', { 'class': 'iam-verdict-pred ' + (ok ? 'is-right' : 'is-wrong'), text: 'You predicted ' + state.predicted + ': ' + (ok ? 'correct.' : 'not this time.') + (r.decision === 'ImplicitDeny' ? ' No statement denied it; a required Allow was missing.' : r.decision === 'ExplicitDeny' ? ' A Deny statement matched.' : '') }));
        if (!state.finished) emit({ type: 'complete', preset: presetId, variant: variantId, decision: r.decision, predicted: state.predicted, correct: ok });
        state.finished = true;
      } else { verdict.hidden = true; state.finished = false; }
    }
    function renderView(s) {
      view.innerHTML = '';
      var r = state.result, pIndex = s.stage === 'decision' ? s.statementPolicyIndex : s.policyIndex;
      if (pIndex === null || pIndex === undefined) {
        var words = { scp: 'an SCP level', resource: 'the resource-based policy', identity: 'an identity-based policy', boundary: 'the permissions boundary', session: 'the session policy' };
        view.appendChild(el('p', { 'class': 'iam-view-empty', text: s.stage === 'decision' && r.decision === 'ImplicitDeny' ? 'No single statement decided this. The request was denied because these did not allow it: ' + r.missing.map(function (m) { return words[m] || m; }).join(' and ') + '.' : 'This step does not involve a statement in your policies.' }));
        return;
      }
      var p = state.input.policies[pIndex], doc = null;
      try { doc = typeof p.document === 'string' ? JSON.parse(p.document) : p.document; } catch (e) { doc = null; }
      view.appendChild(el('p', { 'class': 'iam-view-title' }, [el('span', { 'class': 'muted', text: policyType(p.type) + ': ' }), el('strong', { text: p.name || ('Policy ' + (pIndex + 1)) })]));
      if (!doc || !doc.Statement) { view.appendChild(el('p', { 'class': 'iam-view-empty', text: 'This policy is not valid JSON, so it was skipped.' })); return; }
      var list = [].concat(doc.Statement), hit = s.statement ? s.statement.index : -1;
      var deny = s.result === 'deny' || (s.stage === 'decision' && r.decision === 'ExplicitDeny');
      var box = el('div', { 'class': 'iam-stmts' });
      list.forEach(function (st, i) {
        var isHit = i === hit;
        var label = 'Statement ' + (i + 1) + (st && st.Sid ? ' (' + st.Sid + ')' : '') + (isHit ? (deny ? ', the matching Deny' : ', the matching statement') : '');
        box.appendChild(el('div', { 'class': 'iam-stmt-wrap' + (isHit ? ' is-hit' + (deny ? ' is-deny' : '') : '') }, [
          el('p', { 'class': 'iam-stmt-label', text: label }),
          el('pre', { 'class': 'iam-stmt', tabindex: '0', 'aria-label': label }, [el('code', { text: JSON.stringify(st, null, 2) })])
        ]));
      });
      if (hit < 0) view.appendChild(el('p', { 'class': 'iam-view-empty', text: s.result === 'not-applicable' ? 'This policy does not take part in this request.' : 'No statement in this policy matched at this step.' }));
      view.appendChild(box);
    }

    fillVariants();
    load();
    return {
      destroy: function () { pause(); cleanups.forEach(function (fn) { fn(); }); host.innerHTML = ''; },
      evaluate: evaluate
    };
  }

  Widgets.define('iam-eval', { title: 'IAM policy evaluator', mount: mount });
})();
