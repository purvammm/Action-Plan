/* IAM policy evaluator: the pure logic behind the 'iam-eval' widget (BUILD-PROMPT A8 item 1). No DOM.
   UMD-style: sets the global IamEval and module.exports. The UI is src/app/60-w-iam-eval.js; the tests are
   tests/widgets/iam-eval.test.mjs with the documented cases in tests/widgets/iam-eval-cases.json.

   API
     IamEval.evaluate(input)        -> { decision: 'Allow'|'ExplicitDeny'|'ImplicitDeny', steps, decidingStatement,
                                         decidingPolicyType, decidingStage, missing, grants, explanation,
                                         crossAccount, context, errors }
     IamEval.validatePolicy(doc, type?) -> { ok, errors: [{ path, message }], warnings: [{ path, message }], policy }
     IamEval.presets                keyed by the 'iam-eval' preset ids in src/lib/widget-catalog.js
     IamEval.scenario(id, variant?) -> a fresh copy of one preset variant: { policies, request, organization, expected, ... }
     IamEval.matchers               wildcard, ARN, IP and condition helpers (exported for the tests)

   Input
     { request: { principal: { arn, account, type: 'user'|'role'|'assumed-role'|'service'|'federated', orgId?, tags?, roleArn?, userid? },
                  action, resource: { arn, account, orgId? }, context: { key: value | [values] } },
       policies: [{ type: 'identity'|'resource'|'boundary'|'scp'|'rcp'|'session', name, document (object or JSON string),
                    account?, attachedTo?, level? }],
       organization?: { id?, managementAccount? } }
     Two small extensions to the task's input shape: `attachedTo` (resource-based policies only) is the ARN pattern, or list
     of patterns, of the resource the policy is attached to; empty means "attached to the requested resource". `level`
     (SCPs only) is where the SCP is attached: 'root', 'ou' or 'account' (default 'account').

   Evaluation order, from the IAM User Guide, checked on 23 December 2026:
     "How AWS enforcement code logic evaluates requests to allow or deny access"
       https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic_policy-eval-denyallow.html
     "Cross-account policy evaluation logic"
       https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic-cross-account.html
     1 Deny evaluation (every applicable policy; one explicit Deny ends it) -> 2 RCPs -> 3 SCPs -> 4 resource-based policies
     -> 5 identity-based policies -> 6 permissions boundary -> 7 session policy.
   Other pages used: condition operators, single-valued vs multivalued context keys, NotPrincipal, Resource (wildcards),
   policy variables, Principal, permissions boundaries, AWS global condition context keys (IAM User Guide); SCPs, SCP syntax,
   RCPs and RCP syntax (AWS Organizations User Guide).

   Simplifications (the UI says "Simulation of documented behaviour. Confirm real cases with the IAM policy simulator
   and CloudTrail."):
   - One request, at most five policies. Not modelled: IAM groups, KMS grants, S3 ACLs and Object Ownership, access points,
     VPC endpoint policies, RAM permissions, service-linked roles, the root user, AWS STS federated user sessions
     (GetFederationToken) and service-specific authorisation beyond KMS key policies and role trust policies.
   - SCPs: every level present (root, ou, account) needs at least one Allow; SCPs without a level count as attached to the
     account. FullAWSAccess is not added for you, so a level with only Deny statements allows nothing (as in AWS).
     Service and federated principals are not affected by SCPs.
   - RCPs: customer managed RCPs can only Deny and RCPFullAWSAccess is always attached, so an RCP can only deny. RCPs
     apply to resources in member accounts, for the services listed on the RCP page (list copied 23 December 2026).
   - Management account (organization.managementAccount): SCPs do not apply to its principals, RCPs not to its resources.
   - Same-account resource-based policies: an Allow that names the IAM user, the role session ARN, "*", a service or a
     federated principal decides Allow on its own; one that names the role ARN still needs the permissions boundary and
     the session policy to allow; one that names the account (id or :root) delegates to identity-based policies.
     KMS key policies and role trust policies must allow the request (directly or by delegating to the account).
   - Cross-account: the identity side (principal's account) and the resource-based policy (resource's account) must both
     allow. The step-through checks both sides and lists every missing one, even after the resource side has failed.
   - NotPrincipal (Deny only): the principal escapes the Deny only when its account and its user, role or session ARN are
     listed, and never when it has a permissions boundary (both documented on the NotPrincipal page).
   - A multivalued context value used without ForAnyValue or ForAllValues is compared like ForAnyValue.
   - Context keys you leave out are absent, except aws:SecureTransport (always present in AWS; default true) and keys
     derived from the principal and resource: aws:PrincipalArn, aws:PrincipalAccount, aws:PrincipalOrgID,
     aws:PrincipalTag/*, aws:PrincipalType, aws:username, aws:userid (when given), aws:PrincipalIsAWSService,
     aws:PrincipalServiceName, aws:ResourceAccount, aws:ResourceOrgID. Values you enter win. aws:RequestedRegion is not
     derived: enter it.
   - The Null operator treats an empty list as absent. Date values are ISO 8601 or epoch seconds. Policy variables are
     substituted anywhere in Resource (AWS allows them only after the fifth colon) and in String and ARN condition values.
   - Invalid policy documents are skipped (AWS would refuse to save them) and reported in `errors`. */
(function (root) {
  'use strict';

  // ------------------------------------------------------------------ constants
  var TYPE_ORDER = ['rcp', 'scp', 'resource', 'identity', 'boundary', 'session'];
  var TYPE_NAMES = {
    identity: 'identity-based policy', resource: 'resource-based policy', boundary: 'permissions boundary',
    scp: 'SCP', rcp: 'RCP', session: 'session policy'
  };
  var STAGE_NAMES = {
    deny: 'Explicit deny check', rcp: 'Resource control policies (RCPs)', scp: 'Service control policies (SCPs)',
    resource: 'Resource-based policy', identity: 'Identity-based policies', boundary: 'Permissions boundary',
    session: 'Session policy', decision: 'Decision'
  };
  var PRINCIPAL_TYPES = ['user', 'role', 'assumed-role', 'service', 'federated'];
  var IAM_PRINCIPAL = { user: true, role: true, 'assumed-role': true };
  var SCP_LEVELS = ['root', 'ou', 'account'];
  // Service prefixes whose resources RCPs apply to (AWS Organizations User Guide, "Resource control policies (RCPs)",
  // "List of AWS services that support RCPs", copied 23 December 2026).
  var RCP_SERVICES = ('appflow app-integrations appstream dsql bedrock-agentcore clouddirectory cloudfront cloudsearch ' +
    'cloudwatch internetmonitor logs networkmonitor rum cognito-identity cognito-idp comprehend comprehendmedical firehose ' +
    'devops-guru dynamodb dax autoscaling ebs ecr ecr-public elasticfilesystem schemas gamelift inspector-scan kendra ' +
    'kinesisvideo macie2 managedblockchain grafana memorydb aoss personalize polly s3 securitylake sns swf sqs textract ' +
    'timestream-influxdb transcribe translate workspaces agent-registry amplify appconfig application-autoscaling ' +
    'auditmanager autoscaling-plans backup budgets cleanrooms servicediscovery cloudtrail-data codeartifact codebuild ' +
    'codecommit codepipeline compute-optimizer cost-optimization-hub events fms fis health rolesanywhere kms ' +
    'refactor-spaces opensearch pricing pca-connector-ad acm-pca resiliencehub resource-groups secretsmanager ' +
    'ssm-incidents sts signin signer support transfer notifications wafv2 xray').split(' ');
  var TRUST_ACTIONS = ['sts:assumerole', 'sts:assumerolewithwebidentity', 'sts:assumerolewithsaml', 'sts:tagsession',
    'sts:setsourceidentity', 'sts:setcontext'];

  // ------------------------------------------------------------------ small helpers
  function isArr(x) { return Object.prototype.toString.call(x) === '[object Array]'; }
  function isObj(x) { return !!x && typeof x === 'object' && !isArr(x); }
  function has(o, k) { return isObj(o) && Object.prototype.hasOwnProperty.call(o, k); }
  function toList(x) { return x === undefined || x === null ? [] : isArr(x) ? x : [x]; }
  function str(x) { return x === undefined || x === null ? '' : String(x); }
  function lc(x) { return str(x).toLowerCase(); }
  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function escRe(s) { return str(s).replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); }
  function scalar(v) { return typeof v === 'boolean' ? (v ? 'true' : 'false') : str(v); }
  function accountFromArn(arn) { var m = /^arn:[^:]*:[^:]*:[^:]*:(\d{12}):/.exec(str(arn)); return m ? m[1] : ''; }
  function quote(s) { return '"' + s + '"'; }
  function cap(s) { s = str(s); return s.charAt(0).toUpperCase() + s.slice(1); }

  // ------------------------------------------------------------------ wildcards and policy variables
  // Turns a policy pattern into a RegExp. mode 'action': case-insensitive, * and ? anywhere. mode 'string': case-sensitive
  // (StringLike, one ARN component). mode 'resource': the Resource element rule: * and ? stay inside an ARN segment, but a
  // * that is the last character of a segment may expand beyond the colon. vars resolves ${...} (null = no variables);
  // a variable without a value makes the whole pattern match nothing (returns null).
  function compilePattern(pattern, mode, vars) {
    var p = str(pattern), src = '', i = 0;
    while (i < p.length) {
      var c = p.charAt(i);
      if (c === '$' && p.charAt(i + 1) === '{' && vars) {
        var end = p.indexOf('}', i + 2);
        if (end > 0) {
          var v = vars(p.slice(i + 2, end));
          if (v === null) return null;
          src += escRe(v);
          i = end + 1;
          continue;
        }
      }
      if (c === '*') {
        if (mode === 'resource') { var nx = p.charAt(i + 1); src += (nx === ':' || nx === '') ? '.*' : '[^:]*'; }
        else src += '[\\s\\S]*';
      } else if (c === '?') src += mode === 'resource' ? '[^:]' : '[\\s\\S]';
      else src += escRe(c);
      i++;
    }
    return new RegExp('^' + src + '$', mode === 'action' ? 'i' : '');
  }

  function wildcardMatch(pattern, value, mode, vars) {
    var re = compilePattern(pattern, mode, vars);
    return !!re && re.test(str(value));
  }

  // ${name}, ${name, 'default'}, ${*}, ${?}, ${$}. Multivalued keys cannot be variables.
  function makeVars(ctx, enabled) {
    if (!enabled) return null;
    return function (inner) {
      var name = inner, def = null;
      var m = /^\s*([^,]+?)\s*,\s*'([^']*)'\s*$/.exec(inner);
      if (m) { name = m[1]; def = m[2]; }
      name = str(name).trim();
      if (name === '*' || name === '?' || name === '$') return name;
      var v = ctx.get(name);
      if (v === undefined || v === null || isArr(v)) return def;
      return scalar(v);
    };
  }

  function substitute(value, vars) {
    var s = str(value);
    if (!vars) return s;
    var out = '', i = 0;
    while (i < s.length) {
      if (s.charAt(i) === '$' && s.charAt(i + 1) === '{') {
        var end = s.indexOf('}', i + 2);
        if (end > 0) {
          var v = vars(s.slice(i + 2, end));
          if (v === null) return null;
          out += v;
          i = end + 1;
          continue;
        }
      }
      out += s.charAt(i);
      i++;
    }
    return out;
  }

  // ------------------------------------------------------------------ ARNs, IP addresses, numbers, dates
  function arnParts(s) {
    var parts = str(s).split(':');
    if (parts.length < 6 || parts[0] !== 'arn') return null;
    return parts.slice(0, 5).concat([parts.slice(5).join(':')]);
  }

  // ArnEquals and ArnLike: case-sensitive, each of the six colon-delimited components checked separately.
  function arnLike(value, pattern) {
    if (pattern === '*') return true;
    var v = arnParts(value), p = arnParts(pattern);
    if (!v || !p) return false;
    for (var i = 0; i < 6; i++) if (!wildcardMatch(p[i], v[i], 'string', null)) return false;
    return true;
  }

  function parse4(s) {
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(s)) return null;
    var b = s.split('.').map(Number);
    for (var i = 0; i < 4; i++) if (b[i] > 255) return null;
    return [(b[0] << 8) | b[1], (b[2] << 8) | b[3]];
  }

  function parse6(s) {
    var m = /^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/.exec(s);
    if (m) {
      var v4 = parse4(m[2]);
      if (!v4) return null;
      s = m[1] + v4[0].toString(16) + ':' + v4[1].toString(16);
    }
    var halves = s.split('::');
    if (halves.length > 2) return null;
    function groups(part) {
      if (part === '') return [];
      var gs = part.split(':'), out = [];
      for (var i = 0; i < gs.length; i++) {
        if (!/^[0-9a-fA-F]{1,4}$/.test(gs[i])) return null;
        out.push(parseInt(gs[i], 16));
      }
      return out;
    }
    var head = groups(halves[0]);
    if (!head) return null;
    if (halves.length === 1) return head.length === 8 ? head : null;
    var tail = groups(halves[1]);
    if (!tail) return null;
    var fill = 8 - head.length - tail.length;
    if (fill < 1) return null;
    var zeros = [];
    for (var z = 0; z < fill; z++) zeros.push(0);
    return head.concat(zeros, tail);
  }

  function parseIp(s) {
    s = str(s).trim();
    var g = parse4(s);
    if (g) return { v: 4, g: g, bits: 32 };
    if (s.indexOf(':') >= 0) { g = parse6(s); if (g) return { v: 6, g: g, bits: 128 }; }
    return null;
  }

  // CIDR such as 203.0.113.0/24 or 2001:DB8:1234:5678::/64; an address without a prefix means /32 (or /128).
  function parseCidr(s) {
    var parts = str(s).trim().split('/');
    if (parts.length > 2) return null;
    var ip = parseIp(parts[0]);
    if (!ip) return null;
    var len = ip.bits;
    if (parts.length === 2) {
      if (!/^\d{1,3}$/.test(parts[1])) return null;
      len = parseInt(parts[1], 10);
      if (len > ip.bits) return null;
    }
    return { v: ip.v, g: ip.g, len: len };
  }

  function ipInCidr(ip, cidr) {
    var a = parseIp(ip), c = parseCidr(cidr);
    if (!a || !c || a.v !== c.v) return false;
    var len = c.len;
    for (var i = 0; len > 0; i++, len -= 16) {
      var bits = Math.min(16, len), mask = (0xFFFF << (16 - bits)) & 0xFFFF;
      if ((a.g[i] & mask) !== (c.g[i] & mask)) return false;
    }
    return true;
  }

  function toNumber(s) {
    var t = str(s).trim();
    return /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(t) ? parseFloat(t) : NaN;
  }

  function toDate(s) {
    var t = str(s).trim();
    if (/^\d+(\.\d+)?$/.test(t)) return parseFloat(t) * 1000;
    if (!/^\d{4}-\d{2}(-\d{2})?/.test(t)) return NaN;
    var ms = Date.parse(t);
    return isNaN(ms) ? NaN : ms;
  }

  // ------------------------------------------------------------------ condition operators
  // cmp: how one request value is compared with one policy value; neg: negated operator; vars: policy variables allowed.
  var OPS = {
    StringEquals: { cmp: 'eq', vars: true },
    StringNotEquals: { cmp: 'eq', neg: true, vars: true },
    StringEqualsIgnoreCase: { cmp: 'eqi', vars: true },
    StringNotEqualsIgnoreCase: { cmp: 'eqi', neg: true, vars: true },
    StringLike: { cmp: 'like', vars: true },
    StringNotLike: { cmp: 'like', neg: true, vars: true },
    NumericEquals: { cmp: 'num', rel: 'eq' },
    NumericNotEquals: { cmp: 'num', rel: 'eq', neg: true },
    NumericLessThan: { cmp: 'num', rel: 'lt' },
    NumericLessThanEquals: { cmp: 'num', rel: 'le' },
    NumericGreaterThan: { cmp: 'num', rel: 'gt' },
    NumericGreaterThanEquals: { cmp: 'num', rel: 'ge' },
    DateEquals: { cmp: 'date', rel: 'eq' },
    DateNotEquals: { cmp: 'date', rel: 'eq', neg: true },
    DateLessThan: { cmp: 'date', rel: 'lt' },
    DateLessThanEquals: { cmp: 'date', rel: 'le' },
    DateGreaterThan: { cmp: 'date', rel: 'gt' },
    DateGreaterThanEquals: { cmp: 'date', rel: 'ge' },
    Bool: { cmp: 'bool' },
    BinaryEquals: { cmp: 'bin' },
    IpAddress: { cmp: 'ip' },
    NotIpAddress: { cmp: 'ip', neg: true },
    ArnEquals: { cmp: 'arn', vars: true },
    ArnLike: { cmp: 'arn', vars: true },
    ArnNotEquals: { cmp: 'arn', neg: true, vars: true },
    ArnNotLike: { cmp: 'arn', neg: true, vars: true },
    Null: { cmp: 'null' }
  };
  var OP_NAMES = Object.keys(OPS);

  function parseOperator(name) {
    var n = str(name), set = null, ifExists = false;
    var m = /^(ForAnyValue|ForAllValues):(.+)$/.exec(n);
    if (m) { set = m[1] === 'ForAnyValue' ? 'any' : 'all'; n = m[2]; }
    if (/IfExists$/.test(n)) { ifExists = true; n = n.slice(0, -8); }
    if (!has(OPS, n)) return null;
    if (n === 'Null' && (ifExists || set)) return null;
    return { name: str(name), base: n, set: set, ifExists: ifExists, def: OPS[n] };
  }

  function relate(rel, a, b) {
    return rel === 'eq' ? a === b : rel === 'lt' ? a < b : rel === 'le' ? a <= b : rel === 'gt' ? a > b : a >= b;
  }

  // One request value against one policy value, before negation.
  function compareOne(def, v, pv, vars) {
    var s;
    switch (def.cmp) {
      case 'eq': s = substitute(pv, vars); return s !== null && v === s;
      case 'eqi': s = substitute(pv, vars); return s !== null && lc(v) === lc(s);
      case 'like': return wildcardMatch(pv, v, 'string', vars);
      case 'num': var a = toNumber(v), b = toNumber(pv); return !isNaN(a) && !isNaN(b) && relate(def.rel, a, b);
      case 'date': var d1 = toDate(v), d2 = toDate(pv); return !isNaN(d1) && !isNaN(d2) && relate(def.rel, d1, d2);
      case 'bool': return lc(v) === lc(scalar(pv)) && (lc(v) === 'true' || lc(v) === 'false');
      case 'bin': return v === str(pv);
      case 'ip': return ipInCidr(v, pv);
      case 'arn': s = substitute(pv, vars); return s !== null && arnLike(v, s);
    }
    return false;
  }

  // Evaluates one condition key under one operator. Returns { op, key, values, actual, ok, note }.
  function evalKey(op, key, policyValues, ctx, vars) {
    var raw = ctx.get(key);
    var present = raw !== undefined && raw !== null;
    var list = !present ? [] : isArr(raw) ? raw.map(scalar) : [scalar(raw)];
    var values = policyValues.map(scalar);
    var r = { op: op.name, key: key, values: values, actual: present ? (isArr(raw) ? list : list[0]) : undefined, ok: false, note: '' };
    if (op.base === 'Null') {
      var isNull = !present || (isArr(raw) && raw.length === 0);
      r.ok = values.some(function (pv) { return lc(pv) === 'true' ? isNull : lc(pv) === 'false' ? !isNull : false; });
      r.note = isNull ? 'the key is absent from the request' : 'the key is present in the request';
      return r;
    }
    var def = op.def, keyVars = def.vars ? vars : null;
    function single(v) {
      var any = values.some(function (pv) { return compareOne(def, v, pv, keyVars); });
      return def.neg ? !any : any;
    }
    if (op.set) {
      var empty = list.length === 0 || list.every(function (x) { return x === ''; });
      if (empty) {
        if (op.set === 'all') { r.ok = true; r.note = 'ForAllValues is true when the key is missing or empty'; }
        else if (op.ifExists) { r.ok = true; r.note = 'the key is missing, so ...IfExists makes this true'; }
        else { r.ok = false; r.note = 'ForAnyValue is false when the key is missing or empty'; }
        return r;
      }
      r.ok = op.set === 'all' ? list.every(single) : list.some(single);
      r.note = op.set === 'all' ? (r.ok ? 'every request value matches' : 'at least one request value does not match')
        : (r.ok ? 'at least one request value matches' : 'no request value matches');
      return r;
    }
    if (list.length === 0) {
      if (op.ifExists) { r.ok = true; r.note = 'the key is missing, so ...IfExists makes this true'; }
      else if (def.neg) { r.ok = true; r.note = 'the key is missing, and a negated operator is true for a missing key'; }
      else { r.ok = false; r.note = 'the key is missing from the request, so the condition is false'; }
      return r;
    }
    r.ok = list.some(single);
    return r;
  }

  // A Condition block: operators AND keys AND (values OR within a key). Collects every detail for the explanation.
  function evalCondition(cond, ctx, vars) {
    var details = [], ok = true;
    Object.keys(cond).forEach(function (opName) {
      var op = parseOperator(opName), block = cond[opName];
      if (!op || !isObj(block)) {
        details.push({ op: opName, key: '', values: [], actual: undefined, ok: false, note: 'unknown condition operator' });
        ok = false;
        return;
      }
      Object.keys(block).forEach(function (key) {
        var d = evalKey(op, key, toList(block[key]), ctx, vars);
        details.push(d);
        if (!d.ok) ok = false;
      });
    });
    return { ok: ok, details: details };
  }

  function describeDetail(d) {
    var have = d.actual === undefined ? 'no value' : isArr(d.actual) ? '[' + d.actual.join(', ') + ']' : d.actual;
    return d.op + ' ' + d.key + ' ' + (d.values.length > 1 ? '[' + d.values.join(', ') + ']' : (d.values[0] || '')) +
      ' is ' + (d.ok ? 'true' : 'false') + ' (request: ' + have + (d.note ? '; ' + d.note : '') + ')';
  }

  // ------------------------------------------------------------------ the request context
  function Context(entries) { this.map = {}; this.derived = []; var self = this; (entries || []).forEach(function (e) { self.set(e[0], e[1], e[2]); }); }
  Context.prototype.set = function (key, value, source) { this.map[lc(key)] = { key: key, value: value, source: source || 'request' }; };
  Context.prototype.get = function (key) { var e = this.map[lc(key)]; return e ? e.value : undefined; };
  Context.prototype.has = function (key) { return has(this.map, lc(key)); };
  Context.prototype.list = function () {
    var m = this.map;
    return Object.keys(m).map(function (k) { return { key: m[k].key, value: m[k].value, source: m[k].source }; });
  };

  function principalInfo(p) {
    p = p || {};
    var arn = str(p.arn).trim();
    var type = PRINCIPAL_TYPES.indexOf(p.type) >= 0 ? p.type : guessType(arn);
    var who = {
      type: type, arn: arn, account: str(p.account).trim() || accountFromArn(arn), orgId: str(p.orgId).trim(),
      tags: isObj(p.tags) ? p.tags : {}, userArn: null, roleArn: null, sessionArn: null, service: null, federated: null,
      name: '', sessionName: '', iam: !!IAM_PRINCIPAL[type], userid: str(p.userid).trim()
    };
    if (type === 'user') { who.userArn = arn; who.name = arn.split('/').pop(); }
    else if (type === 'role') { who.roleArn = arn; who.name = arn.split('/').pop(); }
    else if (type === 'assumed-role') {
      who.sessionArn = arn;
      var m = /^arn:([^:]+):sts::(\d{12}):assumed-role\/([^\/]+)\/(.+)$/.exec(arn);
      if (m) { who.roleArn = str(p.roleArn).trim() || ('arn:' + m[1] + ':iam::' + m[2] + ':role/' + m[3]); who.name = m[3]; who.sessionName = m[4]; }
      else who.roleArn = str(p.roleArn).trim() || null;
    } else if (type === 'service') { who.service = arn; who.account = ''; }
    else if (type === 'federated') { who.federated = arn; }
    return who;
  }

  function guessType(arn) {
    if (/:assumed-role\//.test(arn)) return 'assumed-role';
    if (/^arn:[^:]+:iam::\d{12}:user\//.test(arn)) return 'user';
    if (/^arn:[^:]+:iam::\d{12}:role\//.test(arn)) return 'role';
    if (/(oidc|saml)-provider\//.test(arn) || /^(accounts\.google\.com|graph\.facebook\.com|www\.amazon\.com|cognito-identity\.amazonaws\.com)$/.test(arn)) return 'federated';
    if (/\.amazonaws\.com$/.test(arn)) return 'service';
    return 'user';
  }

  function withArticle(label) { return (/^(IAM|AWS)\b/.test(label) || /^[aeiou]/i.test(label) ? 'an ' : 'a ') + label; }

  function principalLabel(who) {
    return who.type === 'user' ? 'IAM user' : who.type === 'role' ? 'IAM role' : who.type === 'assumed-role' ? 'role session'
      : who.type === 'service' ? 'AWS service principal' : 'federated (web identity or SAML) principal';
  }

  function buildContext(req, who, resource) {
    var ctx = new Context();
    var given = isObj(req.context) ? req.context : {};
    Object.keys(given).forEach(function (k) { if (str(k).trim()) ctx.set(str(k).trim(), given[k], 'request'); });
    function derive(key, value) { if (value === undefined || value === null || value === '') return; if (!ctx.has(key)) { ctx.set(key, value, 'derived'); ctx.derived.push(key); } }
    if (who.iam) {
      derive('aws:PrincipalArn', who.userArn || who.roleArn || who.arn);
      derive('aws:PrincipalAccount', who.account);
      derive('aws:PrincipalOrgID', who.orgId);
      derive('aws:PrincipalType', who.type === 'user' ? 'User' : 'AssumedRole');
      if (who.type === 'user') derive('aws:username', who.name);
      derive('aws:userid', who.userid);
      Object.keys(who.tags).forEach(function (t) { derive('aws:PrincipalTag/' + t, scalar(who.tags[t])); });
    }
    derive('aws:PrincipalIsAWSService', who.type === 'service' ? 'true' : 'false');
    if (who.type === 'service') derive('aws:PrincipalServiceName', who.service);
    derive('aws:ResourceAccount', resource.account);
    derive('aws:ResourceOrgID', resource.orgId);
    derive('aws:SecureTransport', 'true');
    return ctx;
  }

  // ------------------------------------------------------------------ policies and statements
  function normPrincipal(pr) {
    var out = { star: false, AWS: [], Service: [], Federated: [], CanonicalUser: [], invalid: false };
    if (pr === '*') { out.star = true; return out; }
    if (!isObj(pr)) { out.invalid = true; return out; }
    Object.keys(pr).forEach(function (k) {
      if (!has(out, k) || k === 'star' || k === 'invalid') { out.invalid = true; return; }
      var vals = toList(pr[k]).map(str);
      if (k === 'AWS' && vals.indexOf('*') >= 0) out.star = true;
      out[k] = out[k].concat(vals);
    });
    return out;
  }

  function normStatement(st, index) {
    st = isObj(st) ? st : {};
    function list(k) { return has(st, k) ? toList(st[k]).map(str) : null; }
    return {
      index: index, sid: has(st, 'Sid') ? str(st.Sid) : '', effect: str(st.Effect),
      action: list('Action'), notAction: list('NotAction'), resource: list('Resource'), notResource: list('NotResource'),
      principal: has(st, 'Principal') ? normPrincipal(st.Principal) : null,
      notPrincipal: has(st, 'NotPrincipal') ? normPrincipal(st.NotPrincipal) : null,
      condition: isObj(st.Condition) ? st.Condition : null, raw: st
    };
  }

  function preparePolicy(p, i) {
    p = p || {};
    var out = {
      index: i, type: TYPE_NAMES[p.type] ? p.type : 'identity', name: str(p.name).trim() || ('Policy ' + (i + 1)),
      account: str(p.account).trim(), attachedTo: toList(p.attachedTo).map(str).filter(function (x) { return x.trim(); }),
      level: SCP_LEVELS.indexOf(lc(p.level)) >= 0 ? lc(p.level) : 'account', valid: true, error: '', statements: [], varsEnabled: true
    };
    var doc = p.document;
    if (typeof doc === 'string') {
      try { doc = JSON.parse(doc); } catch (e) { out.valid = false; out.error = 'not valid JSON'; return out; }
    }
    if (!isObj(doc) || (!isObj(doc.Statement) && !isArr(doc.Statement))) { out.valid = false; out.error = 'no Statement element'; return out; }
    out.doc = doc;
    out.varsEnabled = doc.Version === '2012-10-17';
    out.statements = toList(doc.Statement).map(normStatement);
    return out;
  }

  function principalRank(how) { return !how ? 0 : how === 'account' ? 1 : how === 'role' ? 2 : 3; }
  function isAccountEntry(e) { var m = /^(?:(\d{12})|arn:[^:]+:iam::(\d{12}):root)$/.exec(str(e)); return m ? (m[1] || m[2]) : ''; }

  // How a Principal block names the requester: 'star', 'user', 'session', 'service', 'federated' (direct), 'role',
  // 'account' (delegation to the account), or null.
  function principalMatch(block, who) {
    if (!block || block.invalid) return null;
    if (block.star) return 'star';
    var best = null;
    function take(how) { if (principalRank(how) > principalRank(best)) best = how; }
    block.AWS.forEach(function (e) {
      var acct = isAccountEntry(e);
      if (acct) { if (who.iam && who.account === acct) take('account'); }
      else if (who.sessionArn && e === who.sessionArn) take('session');
      else if (who.userArn && e === who.userArn) take('user');
      else if (who.roleArn && e === who.roleArn) take('role');
    });
    block.Service.forEach(function (e) { if (who.service && lc(e) === lc(who.service)) take('service'); });
    block.Federated.forEach(function (e) { if (who.federated && e === who.federated) take('federated'); });
    return best;
  }

  // NotPrincipal in a Deny: true when the requester is excluded (the Deny does not apply to it).
  function notPrincipalExcludes(block, who, hasBoundary) {
    if (!block || block.invalid) return false;
    if (block.star) return true;
    if (who.iam && hasBoundary) return false;
    if (who.service) return block.Service.some(function (e) { return lc(e) === lc(who.service); });
    if (who.federated) return block.Federated.indexOf(who.federated) >= 0;
    var acctListed = block.AWS.some(function (e) { return isAccountEntry(e) === who.account; });
    var entityListed = block.AWS.some(function (e) { return e === who.userArn || e === who.roleArn || e === who.sessionArn; });
    return acctListed && entityListed;
  }

  var PROGRESS = { effect: 0, action: 1, resource: 2, principal: 3, condition: 4, applies: 5 };

  // Matches one statement against the request. Returns { applies, how, failed, details }.
  function matchStatement(s, p, env) {
    var r = { applies: false, how: null, failed: null, details: [], statement: s };
    var vars = makeVars(env.ctx, p.varsEnabled);
    var actionOk = s.action ? s.action.some(function (a) { return wildcardMatch(a, env.action, 'action', null); })
      : s.notAction ? !s.notAction.some(function (a) { return wildcardMatch(a, env.action, 'action', null); }) : false;
    if (!actionOk) { r.failed = 'action'; return r; }
    var resOk;
    if (s.resource) resOk = s.resource.some(function (x) { return wildcardMatch(x, env.resourceArn, 'resource', vars); });
    else if (s.notResource) resOk = !s.notResource.some(function (x) { return wildcardMatch(x, env.resourceArn, 'resource', vars); });
    else resOk = p.type === 'resource';
    if (!resOk) { r.failed = 'resource'; return r; }
    if (p.type === 'resource' || p.type === 'rcp') {
      if (s.principal && !s.notPrincipal) {
        r.how = principalMatch(s.principal, env.who);
        if (!r.how) { r.failed = 'principal'; return r; }
      } else if (s.notPrincipal && !s.principal && s.effect === 'Deny') {
        if (notPrincipalExcludes(s.notPrincipal, env.who, env.hasBoundary)) { r.failed = 'principal'; return r; }
        r.how = 'not-principal';
      } else { r.failed = 'principal'; return r; }
    }
    if (s.condition) {
      var c = evalCondition(s.condition, env.ctx, vars);
      r.details = c.details;
      if (!c.ok) { r.failed = 'condition'; return r; }
    }
    r.applies = true;
    return r;
  }

  // The first statement with this effect that applies, and otherwise the closest miss (for the explanation).
  function scan(p, effect, env, better) {
    var hit = null, near = null;
    p.statements.forEach(function (s) {
      if (s.effect !== effect) return;
      var m = matchStatement(s, p, env);
      if (m.applies) { if (!hit || (better && better(m, hit))) hit = m; }
      else if (!near || PROGRESS[m.failed] > PROGRESS[near.failed]) near = m;
    });
    return { hit: hit, near: near };
  }

  function stmtRef(m) { return m ? { index: m.statement.index, sid: m.statement.sid } : null; }
  function stmtLabel(s) { return 'statement ' + (s.index + 1) + (s.sid ? ' (' + s.sid + ')' : ''); }
  function policyLabel(p) { return 'the ' + TYPE_NAMES[p.type] + ' ' + quote(p.name); }

  function nearText(near) {
    if (!near) return '';
    var s = near.statement;
    if (near.failed === 'action') return '';
    if (near.failed === 'resource') return ' The closest, ' + stmtLabel(s) + ', covers the action but not this resource.';
    if (near.failed === 'principal') return ' The closest, ' + stmtLabel(s) + ', covers the action and resource but does not name this principal.';
    if (near.failed === 'condition') {
      var bad = near.details.filter(function (d) { return !d.ok; })[0];
      return ' The closest, ' + stmtLabel(s) + ', covers the action and resource, but its condition is not met: ' + (bad ? describeDetail(bad) : 'a condition is false') + '.';
    }
    return '';
  }

  function conditionText(m) {
    if (!m || !m.details.length) return '';
    return ' Its condition is met: ' + m.details.map(describeDetail).join('; ') + '.';
  }

  function howText(how, who) {
    switch (how) {
      case 'star': return 'it names every principal ("*")';
      case 'user': return 'it names the IAM user ' + who.userArn + ' directly';
      case 'session': return 'it names the role session ' + who.sessionArn + ' directly';
      case 'role': return 'it names the role ARN ' + who.roleArn;
      case 'account': return 'it names account ' + who.account + ', which delegates the decision to that account\'s identity-based policies';
      case 'service': return 'it names the service principal ' + who.service;
      case 'federated': return 'it names the identity provider ' + who.federated;
    }
    return 'it matches';
  }

  function requiresResourcePolicy(env) {
    if (env.service === 'kms' && /^arn:[^:]+:kms:[^:]*:\d{12}:key\//.test(env.resourceArn)) return 'kms';
    if (TRUST_ACTIONS.indexOf(lc(env.action)) >= 0 && /^arn:[^:]+:iam::\d{12}:role\//.test(env.resourceArn)) return 'trust';
    return '';
  }

  // Whether a policy takes part in this request, and why not.
  function applicability(p, env) {
    var w = env.who;
    function no(reason) { return { ok: false, reason: reason }; }
    switch (p.type) {
      case 'identity':
      case 'boundary':
        if (!w.iam) return no(cap(withArticle(principalLabel(w))) + ' has no ' + TYPE_NAMES[p.type] + ', so ' + quote(p.name) + ' does not take part.');
        if (p.account && p.account !== w.account) return no(quote(p.name) + ' belongs to account ' + p.account + ', but the principal is in account ' + w.account + '.');
        return { ok: true };
      case 'session':
        if (w.type !== 'role' && w.type !== 'assumed-role') return no('Session policies apply only to role sessions; this principal is ' + withArticle(principalLabel(w)) + '.');
        if (p.account && p.account !== w.account) return no(quote(p.name) + ' belongs to account ' + p.account + ', but the principal is in account ' + w.account + '.');
        return { ok: true };
      case 'scp':
        if (!w.iam) return no('SCPs limit only IAM users and roles in member accounts; ' + withArticle(principalLabel(w)) + ' is not affected.');
        if ((p.account || w.account) !== w.account) return no(quote(p.name) + ' applies to account ' + p.account + '; the principal is in account ' + w.account + '.');
        if (env.mgmt && w.account === env.mgmt) return no('The principal is in the management account (' + env.mgmt + '), and SCPs do not affect users or roles in the management account.');
        return { ok: true };
      case 'rcp':
        if ((p.account || env.resourceAccount) !== env.resourceAccount) return no(quote(p.name) + ' applies to resources in account ' + p.account + '; the resource is in account ' + env.resourceAccount + '.');
        if (env.mgmt && env.resourceAccount === env.mgmt) return no('The resource is in the management account (' + env.mgmt + '), and RCPs do not affect resources in the management account.');
        if (RCP_SERVICES.indexOf(env.service) < 0) return no('RCPs apply only to services that support them, and ' + (env.service || 'this service') + ' is not one of them.');
        return { ok: true };
      case 'resource':
        if (p.attachedTo.length && !p.attachedTo.some(function (x) { return wildcardMatch(x, env.resourceArn, 'resource', null); })) {
          return no(quote(p.name) + ' is attached to ' + p.attachedTo.join(', ') + ', not to the requested resource.');
        }
        return { ok: true };
    }
    return no('Unknown policy type.');
  }

  // ------------------------------------------------------------------ evaluate
  function evaluate(input) {
    input = input || {};
    var req = input.request || {};
    var who = principalInfo(req.principal);
    var resIn = req.resource || {};
    var action = str(req.action).trim();
    var resourceArn = str(resIn.arn).trim();
    var resourceAccount = str(resIn.account).trim() || accountFromArn(resourceArn) || who.account;
    var org = input.organization || {};
    var policies = (input.policies || []).map(preparePolicy);
    var errors = [];
    if (!action) errors.push('The request needs an action, for example s3:GetObject.');
    else if (action !== '*' && !/^[A-Za-z0-9-]+:[A-Za-z0-9*?]+$/.test(action)) errors.push('The action ' + quote(action) + ' should look like service:Action, for example s3:GetObject.');
    if (!resourceArn) errors.push('The request needs a resource ARN (or "*" for actions without a resource).');
    if (!who.arn) errors.push('The request needs a principal ARN.');
    policies.forEach(function (p) { if (!p.valid) errors.push(quote(p.name) + ' was skipped: ' + p.error + '.'); });

    var env = {
      who: who, action: action, resourceArn: resourceArn, resourceAccount: resourceAccount, service: lc(action.split(':')[0]),
      mgmt: str(org.managementAccount).trim(), hasBoundary: false, ctx: null
    };
    env.ctx = buildContext(req, who, { account: resourceAccount, orgId: str(resIn.orgId).trim() });
    var ordered = policies.slice().sort(function (a, b) { return (TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type)) || (a.index - b.index); });
    ordered.forEach(function (p) { if (p.valid) p.app = applicability(p, env); });
    function live(type) { return ordered.filter(function (p) { return p.type === type && p.valid && p.app.ok; }); }
    function all(type) { return ordered.filter(function (p) { return p.type === type && p.valid; }); }
    env.hasBoundary = live('boundary').length > 0;
    var crossAccount = who.iam && !!resourceAccount && !!who.account && resourceAccount !== who.account;

    var steps = [], missing = [], grants = [];
    function step(stage, p, result, m, reason, extra) {
      var s = {
        stage: stage, stageName: STAGE_NAMES[stage], policyType: p ? p.type : null, policyName: p ? p.name : null,
        policyIndex: p ? p.index : null, result: result, statement: stmtRef(m), reason: cap(reason)
      };
      if (extra) Object.keys(extra).forEach(function (k) { s[k] = extra[k]; });
      steps.push(s);
      return s;
    }
    function names(list) { return list.map(function (p) { return quote(p.name); }).join(', '); }
    function finish(decision, decidingType, decidingStage, deciding) {
      var ds = deciding ? { policyIndex: deciding.policy.index, policyName: deciding.policy.name, policyType: deciding.policy.type, index: deciding.m.statement.index, sid: deciding.m.statement.sid } : null;
      var out = {
        decision: decision, decidingPolicyType: decidingType, decidingStage: decidingStage, decidingStatement: ds,
        missing: missing.slice(), grants: grants.slice(), crossAccount: crossAccount, steps: steps, errors: errors,
        principal: { type: who.type, arn: who.arn, account: who.account, roleArn: who.roleArn },
        resource: { arn: resourceArn, account: resourceAccount }, action: action, context: env.ctx.list(),
        policies: policies.map(function (x) {
          return { index: x.index, name: x.name, type: x.type, valid: x.valid, applies: !!(x.valid && x.app && x.app.ok), reason: !x.valid ? x.error : (x.app && !x.app.ok ? x.app.reason : '') };
        })
      };
      TYPE_ORDER.forEach(function (t) {
        var st = steps.filter(function (x) { return x.stage === t; })[0];
        if (!st) return;
        ordered.forEach(function (x) { if (x.type === t && x.valid && x.app && !x.app.ok && st.reason.indexOf(x.app.reason) < 0) st.reason += ' Not used here: ' + x.app.reason; });
      });
      out.explanation = explain(out, env, policies);
      step('decision', null, decision === 'Allow' ? 'allow' : decision === 'ExplicitDeny' ? 'deny' : 'implicit-deny',
        deciding ? deciding.m : null, out.explanation, { statementPolicyIndex: ds ? ds.policyIndex : null });
      return out;
    }

    // 1. Deny evaluation: every applicable policy, in the documented order; the first explicit Deny decides.
    for (var i = 0; i < ordered.length; i++) {
      var p = ordered[i];
      if (!p.valid) { step('deny', p, 'not-applicable', null, quote(p.name) + ' is ' + p.error + ', so it was left out. AWS would refuse to save it.'); continue; }
      if (!p.app.ok) continue;
      var d = scan(p, 'Deny', env);
      if (d.hit) {
        step('deny', p, 'deny', d.hit, 'Explicit deny: ' + stmtLabel(d.hit.statement) + ' in ' + policyLabel(p) + ' matches ' + action + ' on ' + resourceArn + '.' + conditionText(d.hit) + ' An explicit Deny overrides every Allow.');
        return finish('ExplicitDeny', p.type, 'deny', { policy: p, m: d.hit });
      }
      step('deny', p, 'no-match', null, 'No Deny statement in ' + policyLabel(p) + ' matches the request.' + nearText(d.near));
    }

    // 2. RCPs: they can only deny (RCPFullAWSAccess is always attached), so this check passes once no RCP denied.
    var rcpAll = all('rcp'), rcpLive = live('rcp');
    if (!rcpAll.length) step('rcp', null, 'not-applicable', null, 'No RCP in this scenario. Without an organisation, or with only RCPFullAWSAccess attached, this check passes.');
    else if (!rcpLive.length) step('rcp', rcpAll[0], 'not-applicable', null, rcpAll[0].app.reason + ' This check passes.');
    else step('rcp', rcpLive[0], 'allow', null, 'No RCP denies the request, and RCPFullAWSAccess (attached automatically) lets it pass. RCPs never grant access; they only set limits for resources in member accounts.', { policyNames: rcpLive.map(function (x) { return x.name; }) });

    // 3. SCPs: every level that has SCPs must allow.
    var scpAll = all('scp'), scpLive = live('scp');
    if (!scpAll.length) step('scp', null, 'not-applicable', null, 'No SCP in this scenario. In an organisation, FullAWSAccess is attached to every level by default and allows everything.');
    else if (!scpLive.length) step('scp', scpAll[0], 'not-applicable', null, scpAll[0].app.reason + ' This check passes.');
    else {
      var levels = [];
      SCP_LEVELS.forEach(function (lv) { var ps = scpLive.filter(function (x) { return x.level === lv; }); if (ps.length) levels.push({ level: lv, policies: ps }); });
      var levelResults = levels.map(function (L) {
        var found = null;
        L.policies.forEach(function (x) { if (!found) { var a = scan(x, 'Allow', env); if (a.hit) found = { policy: x, m: a.hit }; } });
        return { level: L.level, policies: L.policies, found: found };
      });
      var failed = levelResults.filter(function (L) { return !L.found; })[0];
      var levelInfo = levelResults.map(function (L) { return { level: L.level, policyNames: L.policies.map(function (x) { return x.name; }), allowed: !!L.found, statement: L.found ? stmtRef(L.found.m) : null, policyIndex: L.found ? L.found.policy.index : null }; });
      if (failed) {
        missing.push('scp');
        step('scp', failed.policies[0], 'implicit-deny', null, 'At the ' + levelName(failed.level) + ' level, no SCP (' + names(failed.policies) + ') allows ' + action + '. Every level from the root down to the account must allow it, so the request is implicitly denied. A level whose SCPs only deny also needs FullAWSAccess.', { levels: levelInfo });
        return finish('ImplicitDeny', 'scp', 'scp', null);
      }
      var last = levelResults[levelResults.length - 1].found;
      step('scp', last.policy, 'allow', last.m, 'The SCPs allow ' + action + ' at every level (' + levelResults.map(function (L) { return levelName(L.level) + ': ' + stmtLabel(L.found.m.statement) + ' in ' + quote(L.found.policy.name); }).join('; ') + '). SCPs do not grant access; they set the maximum for the account.', { levels: levelInfo });
    }

    // 4. Resource-based policies.
    var rpAll = all('resource'), rpLive = live('resource');
    var needRp = requiresResourcePolicy(env);
    var rpWord = needRp === 'kms' ? 'key policy' : needRp === 'trust' ? 'role trust policy' : 'resource-based policy';
    var grant = null, rpNear = null;
    rpLive.forEach(function (x) {
      var a = scan(x, 'Allow', env, function (m, best) { return principalRank(m.how) > principalRank(best.how); });
      if (a.hit && (!grant || principalRank(a.hit.how) > principalRank(grant.m.how))) grant = { policy: x, m: a.hit };
      if (!a.hit && a.near && (!rpNear || PROGRESS[a.near.failed] > PROGRESS[rpNear.failed])) rpNear = a.near;
    });
    var notAttached = rpAll.length && !rpLive.length ? ' (' + rpAll[0].app.reason + ')' : '';
    var identityNeeded = true, sideB = true;
    if (!who.iam) {
      if (!grant) {
        missing.push('resource');
        step('resource', rpLive[0] || null, 'implicit-deny', null, (rpLive.length ? 'No statement in ' + names(rpLive) + ' allows this ' + principalLabel(who) + '.' + nearText(rpNear) : 'No ' + rpWord + ' is attached to this resource' + notAttached + '.') + ' ' + cap(withArticle(principalLabel(who))) + ' has no identity-based policy, so only the ' + rpWord + ' can allow it.');
        return finish('ImplicitDeny', 'resource', 'resource', null);
      }
      grants.push(grant);
      step('resource', grant.policy, 'allow', grant.m, stmtLabel(grant.m.statement) + ' in ' + policyLabel(grant.policy) + ' allows the request: ' + howText(grant.m.how, who) + '.' + conditionText(grant.m));
      return finish('Allow', 'resource', 'resource', grant);
    }
    if (!grant) {
      var none = rpLive.length ? 'No statement in ' + names(rpLive) + ' allows this principal to ' + action + '.' + nearText(rpNear) : 'No ' + rpWord + ' is attached to this resource' + notAttached + '.';
      if (crossAccount) {
        sideB = false;
        missing.push('resource');
        step('resource', rpLive[0] || null, 'implicit-deny', null, none + ' This is a cross-account request (principal in ' + who.account + ', resource in ' + resourceAccount + '), so account ' + resourceAccount + ' must allow it in the ' + rpWord + '. It does not, so its side fails. The other side is still checked below.');
      } else if (needRp) {
        missing.push('resource');
        step('resource', rpLive[0] || null, 'implicit-deny', null, none + (needRp === 'kms' ? ' A KMS key policy must allow access, directly or by delegating to the account with a statement for arn:aws:iam::' + resourceAccount + ':root; an identity-based policy alone cannot grant access to a KMS key.' : ' A role trust policy must allow the principal to assume the role; an identity-based policy alone is not enough.'));
        return finish('ImplicitDeny', 'resource', 'resource', null);
      } else {
        step('resource', rpLive[0] || null, rpLive.length ? 'no-match' : 'not-applicable', null, none + ' In the same account, an Allow in an identity-based policy is then enough.');
      }
    } else {
      grants.push(grant);
      var g = stmtLabel(grant.m.statement) + ' in ' + policyLabel(grant.policy) + ' allows ' + action + ': ' + howText(grant.m.how, who) + '.' + conditionText(grant.m);
      if (crossAccount) {
        step('resource', grant.policy, 'allow', grant.m, g + ' Account ' + resourceAccount + ' allows its side. Cross-account access also needs an Allow in an identity-based policy in account ' + who.account + '.');
      } else if (grant.m.how === 'account') {
        step('resource', grant.policy, 'allow', grant.m, g + ' Delegating to the account grants nothing on its own, so an identity-based policy must also allow the request.');
      } else if (grant.m.how === 'role') {
        identityNeeded = false;
        step('resource', grant.policy, 'allow', grant.m, g + ' In the same account this grant needs no identity-based Allow, but the role\'s permissions boundary and session policy still limit it.');
      } else {
        step('resource', grant.policy, 'allow', grant.m, g + ' In the same account, a grant that names the requester directly allows the request on its own: an implicit deny in identity-based policies, a permissions boundary or a session policy does not limit it.');
        return finish('Allow', 'resource', 'resource', grant);
      }
    }

    // 5. Identity-based policies.
    var idLive = live('identity'), idAll = all('identity');
    var idGrant = null, idNear = null;
    idLive.forEach(function (x) { var a = scan(x, 'Allow', env); if (a.hit && !idGrant) idGrant = { policy: x, m: a.hit }; if (!a.hit && a.near && (!idNear || PROGRESS[a.near.failed] > PROGRESS[idNear.failed])) idNear = a.near; });
    var idNone = idLive.length ? 'No statement in ' + names(idLive) + ' allows ' + action + ' on ' + resourceArn + '.' + nearText(idNear)
      : (idAll.length ? idAll[0].app.reason : 'No identity-based policy is attached to the principal.');
    if (idGrant) {
      grants.push(idGrant);
      step('identity', idGrant.policy, 'allow', idGrant.m, stmtLabel(idGrant.m.statement) + ' in ' + policyLabel(idGrant.policy) + ' allows ' + action + ' on ' + resourceArn + '.' + conditionText(idGrant.m));
    } else if (crossAccount) {
      missing.push('identity');
      step('identity', idLive[0] || null, 'implicit-deny', null, idNone + ' Cross-account access needs an Allow in an identity-based policy in account ' + who.account + ' as well as in the ' + rpWord + ' in account ' + resourceAccount + '.');
      return finish('ImplicitDeny', missing[0], missing[0], null);
    } else if (!identityNeeded) {
      step('identity', idLive[0] || null, 'no-match', null, idNone + ' None is needed here: the resource-based policy names the role ARN in the same account.');
    } else {
      missing.push('identity');
      step('identity', idLive[0] || null, 'implicit-deny', null, idNone + (grant ? ' The ' + rpWord + ' only delegates to the account, so without this Allow the request is implicitly denied.' : ' Nothing else allows it, so the request is implicitly denied (the default).'));
      return finish('ImplicitDeny', 'identity', 'identity', null);
    }

    // 6. Permissions boundary (users and roles; role sessions inherit the role's boundary).
    var bLive = live('boundary');
    if (!bLive.length) step('boundary', null, 'not-applicable', null, 'No permissions boundary is set for this principal, so this check passes.');
    else {
      var bHit = null, bNear = null;
      bLive.forEach(function (x) { var a = scan(x, 'Allow', env); if (a.hit && !bHit) bHit = { policy: x, m: a.hit }; if (!a.hit && a.near && (!bNear || PROGRESS[a.near.failed] > PROGRESS[bNear.failed])) bNear = a.near; });
      if (bHit) step('boundary', bHit.policy, 'allow', bHit.m, stmtLabel(bHit.m.statement) + ' in the permissions boundary ' + quote(bHit.policy.name) + ' allows ' + action + '. A boundary sets the maximum; it does not grant anything itself.');
      else {
        missing.push('boundary');
        step('boundary', bLive[0], 'implicit-deny', null, 'The permissions boundary ' + names(bLive) + ' does not allow ' + action + ' on ' + resourceArn + '.' + nearText(bNear) + ' The effective permissions are the overlap of the boundary and what was granted, so the request is implicitly denied.');
        return finish('ImplicitDeny', missing[0], missing[0], null);
      }
    }

    // 7. Session policy (role sessions only).
    var sLive = live('session'), sAll = all('session');
    if (who.type !== 'role' && who.type !== 'assumed-role') step('session', sAll[0] || null, 'not-applicable', null, 'The principal is ' + withArticle(principalLabel(who)) + ', not a role session, so session policies do not apply.');
    else if (!sLive.length) step('session', null, 'not-applicable', null, 'No session policy was passed when the role was assumed, so this check passes.');
    else {
      var sHit = null, sNear = null;
      sLive.forEach(function (x) { var a = scan(x, 'Allow', env); if (a.hit && !sHit) sHit = { policy: x, m: a.hit }; if (!a.hit && a.near && (!sNear || PROGRESS[a.near.failed] > PROGRESS[sNear.failed])) sNear = a.near; });
      if (sHit) step('session', sHit.policy, 'allow', sHit.m, stmtLabel(sHit.m.statement) + ' in the session policy ' + quote(sHit.policy.name) + ' allows ' + action + '. A session policy limits one session; it does not grant anything itself.');
      else {
        missing.push('session');
        step('session', sLive[0], 'implicit-deny', null, 'The session policy ' + names(sLive) + ' does not allow ' + action + ' on ' + resourceArn + '.' + nearText(sNear) + ' The session can do only what both the role\'s policies and the session policy allow, so the request is implicitly denied.');
        return finish('ImplicitDeny', missing[0], missing[0], null);
      }
    }

    if (!sideB) return finish('ImplicitDeny', 'resource', 'resource', null);
    var deciding = crossAccount ? (idGrant || grant) : (grant && grant.m.how === 'role' ? grant : (idGrant || grant));
    return finish('Allow', deciding ? deciding.policy.type : null, deciding && deciding.policy.type === 'resource' ? 'resource' : 'identity', deciding);
  }

  function levelName(lv) { return lv === 'root' ? 'organisation root' : lv === 'ou' ? 'OU' : 'account'; }

  // The final plain-English explanation.
  function explain(out, env, policies) {
    function ref(ds) { return 'statement ' + (ds.index + 1) + (ds.sid ? ' (' + ds.sid + ')' : '') + ' in the ' + TYPE_NAMES[ds.policyType] + ' "' + ds.policyName + '"'; }
    var who = env.who, what = out.action + ' on ' + out.resource.arn;
    if (out.decision === 'ExplicitDeny') {
      return 'Denied by an explicit Deny: ' + ref(out.decidingStatement) + ' matches ' + what + '. An explicit Deny in any policy overrides every Allow, so no other policy can change this result.';
    }
    if (out.decision === 'Allow') {
      var by = out.grants.map(function (g) { return 'statement ' + (g.m.statement.index + 1) + (g.m.statement.sid ? ' (' + g.m.statement.sid + ')' : '') + ' in "' + g.policy.name + '"'; });
      var t = 'Allowed. No Deny applies, and ' + (by.length ? by.join(' and ') : 'a policy') + (by.length > 1 ? ' allow ' : ' allows ') + what + '.';
      if (out.crossAccount) t += ' This is a cross-account request, and both sides allow it: the identity-based policy in account ' + who.account + ' and the resource-based policy in account ' + out.resource.account + '.';
      if (out.decidingPolicyType === 'resource' && !out.crossAccount && who.iam) t += ' In the same account, the resource-based policy\'s grant was enough without an identity-based Allow.';
      var limits = out.steps.filter(function (s) { return (s.stage === 'scp' || s.stage === 'boundary' || s.stage === 'session') && s.result === 'allow'; }).map(function (s) { return s.stageName; });
      if (limits.length) t += ' The limits that apply (' + limits.join(', ') + ') allow it too.';
      return t;
    }
    var m = out.missing;
    var parts = m.map(function (x) {
      switch (x) {
        case 'scp': return 'an SCP level does not allow it (SCPs set the maximum for every IAM principal in a member account, even an administrator)';
        case 'resource': return out.crossAccount ? 'the resource-based policy in account ' + out.resource.account + ' does not allow the principal (cross-account access needs this Allow)' : 'the required key policy or trust policy does not allow it';
        case 'identity': return out.crossAccount ? 'no identity-based policy in account ' + who.account + ' allows ' + out.action + ' on this resource' : 'no identity-based policy (and no resource-based policy) allows it';
        case 'boundary': return 'the permissions boundary does not allow it (a boundary caps what identity-based policies can grant)';
        case 'session': return 'the session policy does not allow it (a session policy narrows one role session)';
      }
      return x;
    });
    var s = 'Implicitly denied: no explicit Deny applies, but ' + parts.join(', and ') + '. Without every required Allow, AWS denies by default.';
    if (m.length > 1) s += ' ' + m.length + ' separate gaps must be fixed before the request can succeed.';
    return s;
  }

  // ------------------------------------------------------------------ validatePolicy
  var STATEMENT_KEYS = ['Sid', 'Effect', 'Principal', 'NotPrincipal', 'Action', 'NotAction', 'Resource', 'NotResource', 'Condition'];

  function jsonErrorMessage(text, e) {
    var msg = str(e && e.message).replace(/^JSON\.parse: /, '');
    var pos = /position (\d+)/.exec(msg);
    var where = '';
    var lineCol = /line (\d+) column (\d+)/.exec(msg);
    if (lineCol) where = ' Look near line ' + lineCol[1] + ', column ' + lineCol[2] + '.';
    else if (pos) {
      var before = text.slice(0, parseInt(pos[1], 10)).split('\n');
      where = ' Look near line ' + before.length + ', column ' + (before[before.length - 1].length + 1) + '.';
    }
    var hint = /,\s*[}\]]/.test(text) ? ' JSON does not allow a comma after the last item.' : /'/.test(text) && !/"/.test(text) ? ' JSON strings use double quotes.' : '';
    return 'This is not valid JSON (' + msg.replace(/\s*\(line \d+ column \d+\)/, '') + ').' + where + hint;
  }

  function validatePolicy(doc, type) {
    type = TYPE_NAMES[type] ? type : 'identity';
    var errors = [], warnings = [], obj = doc;
    function err(path, message) { errors.push({ path: path, message: message }); }
    function warn(path, message) { warnings.push({ path: path, message: message }); }
    if (typeof doc === 'string') {
      if (!doc.trim()) { err('', 'The policy is empty. Type or paste a JSON policy document.'); return { ok: false, errors: errors, warnings: warnings, policy: null }; }
      try { obj = JSON.parse(doc); } catch (e) { err('', jsonErrorMessage(doc, e)); return { ok: false, errors: errors, warnings: warnings, policy: null }; }
    }
    if (!isObj(obj)) { err('', 'A policy is a JSON object such as {"Version": "2012-10-17", "Statement": [ ... ]}.'); return { ok: false, errors: errors, warnings: warnings, policy: null }; }
    if (!has(obj, 'Version')) warn('Version', 'There is no Version. Without "Version": "2012-10-17", policy variables such as ${aws:username} are treated as plain text.');
    else if (obj.Version === '2008-10-17') warn('Version', 'Version 2008-10-17 does not support policy variables; use "2012-10-17".');
    else if (obj.Version !== '2012-10-17') err('Version', 'Version must be "2012-10-17" (the policy language version, not today\'s date).');
    Object.keys(obj).forEach(function (k) { if (['Version', 'Id', 'Statement'].indexOf(k) < 0) err(k, 'Unknown top-level element "' + k + '". A policy has Version, optional Id, and Statement.'); });
    if (!has(obj, 'Statement')) { err('Statement', 'The policy needs a Statement element (one statement object or a list of them).'); return { ok: false, errors: errors, warnings: warnings, policy: obj }; }
    var list = toList(obj.Statement);
    if (!isObj(obj.Statement) && !isArr(obj.Statement)) err('Statement', 'Statement must be an object or a list of objects.');
    else if (!list.length) err('Statement', 'Statement is an empty list, so the policy allows and denies nothing.');
    var sids = {};
    list.forEach(function (st, i) {
      var path = isArr(obj.Statement) ? 'Statement[' + i + ']' : 'Statement';
      if (!isObj(st)) { err(path, 'Each statement must be a JSON object.'); return; }
      Object.keys(st).forEach(function (k) { if (STATEMENT_KEYS.indexOf(k) < 0) err(path + '.' + k, 'Unknown element "' + k + '" in a statement.' + (STATEMENT_KEYS.some(function (x) { return lc(x) === lc(k); }) ? ' Element names are case-sensitive.' : '')); });
      if (has(st, 'Sid')) { if (typeof st.Sid !== 'string' || !/^[A-Za-z0-9]*$/.test(st.Sid)) warn(path + '.Sid', 'In IAM policies a Sid may contain only letters and digits.'); if (sids[st.Sid]) warn(path + '.Sid', 'The Sid "' + st.Sid + '" is used more than once.'); sids[st.Sid] = true; }
      if (!has(st, 'Effect')) err(path + '.Effect', 'The statement needs "Effect": "Allow" or "Effect": "Deny".');
      else if (st.Effect !== 'Allow' && st.Effect !== 'Deny') err(path + '.Effect', 'Effect must be "Allow" or "Deny" (case-sensitive).');
      var hasA = has(st, 'Action'), hasNA = has(st, 'NotAction');
      if (!hasA && !hasNA) err(path, 'The statement needs Action (or NotAction).');
      if (hasA && hasNA) err(path, 'Use either Action or NotAction in a statement, not both.');
      toList(hasA ? st.Action : st.NotAction).forEach(function (a) {
        if (typeof a !== 'string' || (a !== '*' && !/^[A-Za-z0-9-]+:[A-Za-z0-9*?]+$/.test(a))) err(path + (hasA ? '.Action' : '.NotAction'), 'Actions look like service:Action, for example s3:GetObject or s3:Get* (got ' + JSON.stringify(a) + ').');
      });
      if (hasNA && st.Effect === 'Allow') warn(path + '.NotAction', 'Allow with NotAction allows every action that is not listed, in every service. List the actions you want to allow instead.');
      var hasR = has(st, 'Resource'), hasNR = has(st, 'NotResource');
      if (hasR && hasNR) err(path, 'Use either Resource or NotResource in a statement, not both.');
      if (!hasR && !hasNR && type !== 'resource') err(path, 'The statement needs Resource (or NotResource). Use "*" for all resources.');
      toList(hasR ? st.Resource : st.NotResource).forEach(function (x) {
        if (typeof x !== 'string' || (x !== '*' && !/^arn:/.test(x))) err(path + (hasR ? '.Resource' : '.NotResource'), 'Resources are ARNs such as arn:aws:s3:::kl-invoices-x7k2/* or "*" (got ' + JSON.stringify(x) + ').');
      });
      var hasP = has(st, 'Principal'), hasNP = has(st, 'NotPrincipal');
      if (type === 'identity' || type === 'boundary' || type === 'session') {
        if (hasP || hasNP) err(path, 'An ' + TYPE_NAMES[type] + ' cannot have Principal or NotPrincipal: the principal is the identity the policy belongs to.');
      } else if (type === 'scp') {
        if (hasP || hasNP) err(path, 'SCPs do not support Principal or NotPrincipal. Use conditions such as aws:PrincipalArn.');
      } else if (type === 'rcp') {
        if (hasNP) err(path, 'RCPs do not support NotPrincipal.');
        if (!hasP) err(path, 'Each RCP statement needs "Principal": "*".');
        else if (st.Principal !== '*') err(path + '.Principal', 'In an RCP, Principal must be "*"; use conditions to choose principals.');
        if (st.Effect === 'Allow') err(path + '.Effect', 'Customer managed RCPs support only "Effect": "Deny". RCPFullAWSAccess, attached automatically, provides the Allow.');
        toList(st.Action).forEach(function (a) { if (a === '*') err(path + '.Action', 'A customer managed RCP must name a service in Action, for example "s3:*", not "*".'); });
      } else {
        if (!hasP && !hasNP) err(path, 'A resource-based policy statement needs Principal (who the statement is about).');
        if (hasP && hasNP) err(path, 'Use either Principal or NotPrincipal, not both.');
        if (hasNP && st.Effect === 'Allow') err(path + '.NotPrincipal', 'NotPrincipal works only with "Effect": "Deny".');
        if (hasNP && st.Effect === 'Deny') warn(path + '.NotPrincipal', 'AWS recommends "Principal": "*" with an ArnNotEquals condition on aws:PrincipalArn instead of NotPrincipal.');
        var block = hasP ? st.Principal : st.NotPrincipal;
        if (hasP || hasNP) {
          if (block !== '*' && !isObj(block)) err(path + '.Principal', 'Principal is "*" or an object such as {"AWS": "arn:aws:iam::111122223333:role/kl-app-role"}.');
          else if (isObj(block)) Object.keys(block).forEach(function (k) {
            if (['AWS', 'Service', 'Federated', 'CanonicalUser'].indexOf(k) < 0) err(path + '.Principal.' + k, 'Unknown principal type "' + k + '". Use AWS, Service, Federated or CanonicalUser.');
            toList(block[k]).forEach(function (v) { if (typeof v === 'string' && v !== '*' && v.indexOf('*') >= 0) err(path + '.Principal.' + k, 'Principal values cannot contain wildcards (' + v + '). Use "*" with a condition on aws:PrincipalArn.'); });
          });
        }
      }
      if (has(st, 'Condition')) {
        if (!isObj(st.Condition)) err(path + '.Condition', 'Condition must be an object such as {"StringEquals": {"aws:RequestedRegion": "ap-south-1"}}.');
        else Object.keys(st.Condition).forEach(function (opName) {
          var op = parseOperator(opName), block2 = st.Condition[opName];
          if (!op) { err(path + '.Condition.' + opName, 'Unknown condition operator "' + opName + '".' + (OP_NAMES.some(function (n) { return lc(opName).indexOf(lc(n)) >= 0; }) ? ' Operator names are case-sensitive.' : '')); return; }
          if (!isObj(block2)) { err(path + '.Condition.' + opName, 'The operator needs an object of condition keys, for example {"aws:SourceIp": "203.0.113.0/24"}.'); return; }
          Object.keys(block2).forEach(function (key) {
            var vals = toList(block2[key]);
            if (!vals.length) err(path + '.Condition.' + opName + '.' + key, 'The condition key ' + key + ' has no values.');
            vals.forEach(function (v) { if (typeof v !== 'string' && typeof v !== 'number' && typeof v !== 'boolean') err(path + '.Condition.' + opName + '.' + key, 'Condition values are strings (or lists of strings).'); });
            if (!op.def.vars && vals.some(function (v) { return /\$\{/.test(str(v)); })) warn(path + '.Condition.' + opName, 'Policy variables work only with String and ARN operators; here ${...} is compared as text.');
            if (op.base === 'Null' && vals.some(function (v) { return ['true', 'false'].indexOf(lc(v)) < 0; })) err(path + '.Condition.Null', 'Null takes "true" (the key must be absent) or "false" (the key must be present).');
            if (op.def.cmp === 'ip' && vals.some(function (v) { return !parseCidr(v); })) err(path + '.Condition.' + opName, 'IP conditions take CIDR ranges such as 203.0.113.0/24 or 2001:DB8::/32.');
            if (op.set === 'all' && st.Effect === 'Allow' && !(isObj(st.Condition.Null) && has(st.Condition.Null, key))) warn(path + '.Condition.' + opName, 'ForAllValues is true when ' + key + ' is missing or empty. Add "Null": {"' + key + '": "false"} so an empty request cannot match.');
            if (op.set === 'any' && st.Effect === 'Deny') warn(path + '.Condition.' + opName, 'ForAnyValue is false when ' + key + ' is missing, so this Deny does not apply to requests without the key.');
          });
        });
      }
    });
    return { ok: errors.length === 0, errors: errors, warnings: warnings, policy: obj };
  }

  // ------------------------------------------------------------------ presets (KiranaLoop names, docs/CONTENT-SCHEMA.md section 15)
  var A = '111122223333', B = '444455556666', EXT = '999988887777', MGMT = '777788889999', ORG = 'o-kl7x2m4p9q';
  var INVOICES = 'arn:aws:s3:::kl-invoices-x7k2';
  var ORDERS_TABLE = 'arn:aws:dynamodb:ap-south-1:' + A + ':table/kl-orders';
  var KEY_B = 'arn:aws:kms:ap-south-1:' + B + ':key/0f8e2c4a-6b1d-4e7f-9a3c-5d2b8e1f7a60';
  var KEY_A = 'arn:aws:kms:ap-south-1:' + A + ':key/1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d';
  var SECRET_A = 'arn:aws:secretsmanager:ap-south-1:' + A + ':secret:kl/orders/db-Ab12Cd';
  var LAB_INVOICES = 'arn:aws:s3:::kl-invoices-' + A;
  var MUMBAI = { 'aws:RequestedRegion': 'ap-south-1', 'aws:SecureTransport': 'true' };

  function docOf(statements) { return { Version: '2012-10-17', Statement: statements }; }
  function pol(type, name, statements, extra) {
    var p = { type: type, name: name, document: docOf(statements) };
    if (extra) Object.keys(extra).forEach(function (k) { p[k] = extra[k]; });
    return p;
  }
  function sess(account, role, session, orgId) {
    var p = { arn: 'arn:aws:sts::' + account + ':assumed-role/' + role + '/' + session, account: account, type: 'assumed-role' };
    if (orgId) p.orgId = orgId;
    return p;
  }
  function rq(principal, action, arn, account, context) {
    return { principal: principal, action: action, resource: { arn: arn, account: account }, context: context || {} };
  }
  function merge(a, b) { var o = {}; [a, b].forEach(function (x) { if (x) Object.keys(x).forEach(function (k) { o[k] = x[k]; }); }); return o; }

  var appSession = sess(A, 'kl-app-role', 'i-0a1b2c3d4e5f60718');
  var devSession = sess(A, 'kl-developer', 'purvam', ORG);
  var analytics = sess(A, 'kl-analytics', 'analytics-job', ORG);
  var GLOBAL_SERVICES = ['iam:*', 'sts:*', 'organizations:*', 'account:*', 'support:*', 'budgets:*', 'ce:*', 'cloudfront:*',
    'route53:*', 'route53domains:*', 'health:*', 'trustedadvisor:*', 'globalaccelerator:*', 'shield:*'];

  // M2 lab policies (labs/m02-permissions/solution/policies), with ACCOUNT_ID = 111122223333.
  var labDeveloper = pol('identity', 'kl-developer (developer.json)', [
    { Sid: 'DevBuckets', Effect: 'Allow', Action: ['s3:ListBucket', 's3:GetObject', 's3:PutObject', 's3:DeleteObject'], Resource: ['arn:aws:s3:::kl-dev-*', 'arn:aws:s3:::kl-dev-*/*'] },
    { Sid: 'PartnerCatalogueRead', Effect: 'Allow', Action: 's3:GetObject', Resource: 'arn:aws:s3:::kl-partner-*/catalogue/*' },
    { Sid: 'ReadOperationalData', Effect: 'Allow', Action: ['ec2:Describe*', 'logs:Describe*', 'logs:GetLogEvents', 'cloudwatch:GetMetricData', 'cloudwatch:ListMetrics'], Resource: '*' },
    { Sid: 'HomeRegionsOnly', Effect: 'Deny', NotAction: ['iam:*', 'sts:*', 'budgets:*', 'ce:*', 'cloudfront:*', 'route53:*', 'support:*'], Resource: '*', Condition: { StringNotEquals: { 'aws:RequestedRegion': ['ap-south-1', 'ap-south-2'] } } },
    { Sid: 'ProtectGuardrails', Effect: 'Deny', Action: ['cloudtrail:StopLogging', 'cloudtrail:DeleteTrail', 'cloudtrail:UpdateTrail', 'budgets:ModifyBudget'], Resource: '*' }
  ], { account: A });
  var labAuditor = pol('identity', 'kl-readonly-auditor (auditor.json)', [
    { Sid: 'ReadConfigurationNotData', Effect: 'Allow', Action: ['s3:ListAllMyBuckets', 's3:GetBucketPolicy', 's3:GetBucketTagging', 's3:GetEncryptionConfiguration', 's3:GetBucketPublicAccessBlock', 'iam:Get*', 'iam:List*', 'cloudtrail:DescribeTrails', 'cloudtrail:GetTrailStatus', 'cloudtrail:LookupEvents', 'kms:DescribeKey', 'kms:GetKeyPolicy', 'kms:ListAliases', 'secretsmanager:DescribeSecret', 'secretsmanager:ListSecrets', 'secretsmanager:GetResourcePolicy', 'budgets:ViewBudget'], Resource: '*' }
  ], { account: A });
  var labApp = pol('identity', 'kl-app-role (app.json)', [
    { Sid: 'OrdersDatabaseSecretOnly', Effect: 'Allow', Action: 'secretsmanager:GetSecretValue', Resource: 'arn:aws:secretsmanager:ap-south-1:' + A + ':secret:kl/orders/db-??????' },
    { Sid: 'AppKeyOnly', Effect: 'Allow', Action: ['kms:Decrypt', 'kms:GenerateDataKey'], Resource: 'arn:aws:kms:ap-south-1:' + A + ':key/*', Condition: { 'ForAnyValue:StringEquals': { 'kms:ResourceAliases': 'alias/kl-app' } } }
  ], { account: A });
  var labResources = [
    pol('resource', 'kl-invoices bucket policy', [
      { Sid: 'DenyInsecureTransport', Effect: 'Deny', Principal: '*', Action: 's3:*', Resource: [LAB_INVOICES, LAB_INVOICES + '/*'], Condition: { Bool: { 'aws:SecureTransport': 'false' } } }
    ], { account: A, attachedTo: [LAB_INVOICES, LAB_INVOICES + '/*'] }),
    pol('resource', 'kl/orders/db secret policy', [
      { Sid: 'OnlyTheAppReadsTheValue', Effect: 'Deny', Principal: '*', Action: 'secretsmanager:GetSecretValue', Resource: '*', Condition: { StringNotEquals: { 'aws:PrincipalArn': 'arn:aws:iam::' + A + ':role/kl-app-role' } } }
    ], { account: A, attachedTo: 'arn:aws:secretsmanager:ap-south-1:' + A + ':secret:kl/orders/db-*' }),
    pol('resource', 'alias/kl-app key policy', [
      { Sid: 'AccountManagesTheKeyThroughIam', Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::' + A + ':root' }, Action: 'kms:*', Resource: '*' },
      { Sid: 'AppRoleUsesTheKey', Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::' + A + ':role/kl-app-role' }, Action: ['kms:Decrypt', 'kms:GenerateDataKey', 'kms:DescribeKey'], Resource: '*' }
    ], { account: A, attachedTo: 'arn:aws:kms:ap-south-1:' + A + ':key/*' })
  ];
  var labDev = sess(A, 'kl-developer', 'purvam'), labAud = sess(A, 'kl-readonly-auditor', 'purvam'), labAppS = sess(A, 'kl-app-role', 'i-0a1b2c3d4e5f60718');
  function labRow(n, label, policy, principal, action, arn, ctx, expected, expectedType) {
    return { id: 'row-' + n, label: n + '. ' + label, policies: [policy].concat(labResources), request: rq(principal, action, arn, A, merge(MUMBAI, ctx)), expected: expected, expectedType: expectedType };
  }

  var kmsIdentityBroken = pol('identity', 'kl-analytics permissions (account A)', [
    { Sid: 'ReadReportObjects', Effect: 'Allow', Action: 's3:GetObject', Resource: 'arn:aws:s3:::kl-reports-x7k2/*' }
  ], { account: A });
  var kmsIdentityFixed = pol('identity', 'kl-analytics permissions (account A)', [
    { Sid: 'ReadReportObjects', Effect: 'Allow', Action: 's3:GetObject', Resource: 'arn:aws:s3:::kl-reports-x7k2/*' },
    { Sid: 'DecryptReportsKeyInAccountB', Effect: 'Allow', Action: 'kms:Decrypt', Resource: KEY_B }
  ], { account: A });
  var kmsBucketPolicy = pol('resource', 'kl-reports-x7k2 bucket policy (account B)', [
    { Sid: 'AnalyticsRoleReadsReports', Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::' + A + ':role/kl-analytics' }, Action: 's3:GetObject', Resource: 'arn:aws:s3:::kl-reports-x7k2/*' }
  ], { account: B, attachedTo: ['arn:aws:s3:::kl-reports-x7k2', 'arn:aws:s3:::kl-reports-x7k2/*'] });
  var kmsKeyBroken = pol('resource', 'alias/kl-reports key policy (account B)', [
    { Sid: 'EnableIamPoliciesInAccountB', Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::' + B + ':root' }, Action: 'kms:*', Resource: '*' }
  ], { account: B, attachedTo: KEY_B });
  var kmsKeyFixed = pol('resource', 'alias/kl-reports key policy (account B)', [
    { Sid: 'EnableIamPoliciesInAccountB', Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::' + B + ':root' }, Action: 'kms:*', Resource: '*' },
    { Sid: 'AnalyticsRoleDecryptsThroughS3', Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::' + A + ':role/kl-analytics' }, Action: 'kms:Decrypt', Resource: '*', Condition: { StringEquals: { 'kms:ViaService': 's3.ap-south-1.amazonaws.com' } } }
  ], { account: B, attachedTo: KEY_B });
  var kmsPrincipal = sess(A, 'kl-analytics', 'reports-download', ORG);
  var kmsContext = merge(MUMBAI, { 'kms:ViaService': 's3.ap-south-1.amazonaws.com', 'kms:CallerAccount': A, 'aws:ViaAWSService': 'true' });

  var crossIdentity = pol('identity', 'kl-analytics permissions (account A)', [
    { Sid: 'ReadInvoicesInDataAccount', Effect: 'Allow', Action: 's3:GetObject', Resource: INVOICES + '/*' }
  ], { account: A });
  var crossBucket = pol('resource', 'kl-invoices-x7k2 bucket policy (account B)', [
    { Sid: 'AnalyticsRoleReadsInvoices', Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::' + A + ':role/kl-analytics' }, Action: 's3:GetObject', Resource: INVOICES + '/*' }
  ], { account: B });
  var crossRequest = rq(analytics, 's3:GetObject', INVOICES + '/stores/ST-PUN-0042/2026-12/ORD-2026-000187.pdf', B, MUMBAI);

  var trust = pol('resource', 'kl-github-deploy trust policy', [
    { Sid: 'GitHubActionsMainBranchOnly', Effect: 'Allow', Principal: { Federated: 'arn:aws:iam::' + A + ':oidc-provider/token.actions.githubusercontent.com' }, Action: 'sts:AssumeRoleWithWebIdentity', Condition: { StringEquals: { 'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com', 'token.actions.githubusercontent.com:sub': 'repo:purvammm/kiranaloop-platform:ref:refs/heads/main' } } }
  ], { account: A, attachedTo: 'arn:aws:iam::' + A + ':role/kl-github-deploy' });
  var github = { arn: 'arn:aws:iam::' + A + ':oidc-provider/token.actions.githubusercontent.com', account: A, type: 'federated' };
  function oidcRequest(ref) {
    return rq(github, 'sts:AssumeRoleWithWebIdentity', 'arn:aws:iam::' + A + ':role/kl-github-deploy', A, {
      'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
      'token.actions.githubusercontent.com:sub': 'repo:purvammm/kiranaloop-platform:ref:' + ref, 'aws:SecureTransport': 'true'
    });
  }

  var PRESET_LIST = [
    {
      id: 'same-account-allow', title: 'Same account: an identity policy allows a read',
      goal: 'In one account, an identity-based Allow with no Deny anywhere is enough; anything it does not cover is denied by default.',
      policies: [pol('identity', 'kl-app-role: read invoices', [{ Sid: 'ReadInvoices', Effect: 'Allow', Action: 's3:GetObject', Resource: INVOICES + '/*' }], { account: A })],
      request: rq(appSession, 's3:GetObject', INVOICES + '/stores/ST-PUN-0042/ORD-2026-000187.pdf', A, MUMBAI),
      variants: [
        { id: 'invoice', label: 'Read an invoice', expected: 'Allow', expectedType: 'identity' },
        { id: 'images', label: 'Read from the product images bucket', request: rq(appSession, 's3:GetObject', 'arn:aws:s3:::kl-product-images-x7k2/PR-ATTA-5KG.jpg', A, MUMBAI), expected: 'ImplicitDeny', expectedType: 'identity' }
      ]
    },
    {
      id: 'explicit-deny', title: 'An explicit Deny beats s3:*',
      goal: 'An explicit Deny overrides any Allow, even s3:* in the same policy.',
      policies: [pol('identity', 'kl-developer: invoices', [
        { Sid: 'InvoicesFullAccess', Effect: 'Allow', Action: 's3:*', Resource: [INVOICES, INVOICES + '/*'] },
        { Sid: 'NeverDeleteInvoices', Effect: 'Deny', Action: 's3:DeleteObject', Resource: INVOICES + '/*' }
      ], { account: A })],
      request: rq(sess(A, 'kl-developer', 'purvam'), 's3:DeleteObject', INVOICES + '/stores/ST-PUN-0042/ORD-2026-000187.pdf', A, MUMBAI),
      variants: [
        { id: 'delete', label: 'Delete an invoice', expected: 'ExplicitDeny', expectedType: 'identity' },
        { id: 'read', label: 'Read the same invoice', request: rq(sess(A, 'kl-developer', 'purvam'), 's3:GetObject', INVOICES + '/stores/ST-PUN-0042/ORD-2026-000187.pdf', A, MUMBAI), expected: 'Allow', expectedType: 'identity' }
      ]
    },
    {
      id: 'boundary-gap', title: 'A permissions boundary leaves a gap',
      goal: 'A permissions boundary caps what identity-based policies can grant: an action needs an Allow in both.',
      policies: [
        pol('identity', 'kl-app-role: orders table', [{ Sid: 'WriteAndReadOrders', Effect: 'Allow', Action: ['dynamodb:PutItem', 'dynamodb:GetItem'], Resource: ORDERS_TABLE }], { account: A }),
        pol('boundary', 'kl-app-boundary', [{ Sid: 'ReadOrdersOnly', Effect: 'Allow', Action: ['dynamodb:GetItem', 'dynamodb:Query'], Resource: [ORDERS_TABLE, ORDERS_TABLE + '/index/*'] }], { account: A })
      ],
      request: rq(appSession, 'dynamodb:PutItem', ORDERS_TABLE, A, MUMBAI),
      variants: [
        { id: 'put', label: 'dynamodb:PutItem', expected: 'ImplicitDeny', expectedType: 'boundary' },
        { id: 'get', label: 'dynamodb:GetItem', request: rq(appSession, 'dynamodb:GetItem', ORDERS_TABLE, A, MUMBAI), expected: 'Allow', expectedType: 'identity' },
        { id: 'query', label: 'dynamodb:Query (the boundary allows it, nothing grants it)', request: rq(appSession, 'dynamodb:Query', ORDERS_TABLE, A, MUMBAI), expected: 'ImplicitDeny', expectedType: 'identity' }
      ]
    },
    {
      id: 'scp-region-deny', title: 'An SCP keeps work in the Indian Regions',
      goal: 'An SCP Deny stops even AdministratorAccess, and NotAction keeps global services such as IAM working.',
      organization: { id: ORG, managementAccount: MGMT },
      policies: [
        pol('scp', 'FullAWSAccess', [{ Effect: 'Allow', Action: '*', Resource: '*' }]),
        pol('scp', 'kl-region-guardrail', [{ Sid: 'DenyOutsideIndianRegions', Effect: 'Deny', NotAction: GLOBAL_SERVICES, Resource: '*', Condition: { StringNotEquals: { 'aws:RequestedRegion': ['ap-south-1', 'ap-south-2'] } } }]),
        pol('identity', 'AdministratorAccess', [{ Effect: 'Allow', Action: '*', Resource: '*' }], { account: A })
      ],
      request: rq(devSession, 'ec2:RunInstances', 'arn:aws:ec2:us-west-2:' + A + ':instance/*', A, { 'aws:RequestedRegion': 'us-west-2', 'aws:SecureTransport': 'true' }),
      variants: [
        { id: 'run-us-west-2', label: 'ec2:RunInstances in us-west-2', expected: 'ExplicitDeny', expectedType: 'scp' },
        { id: 'create-role', label: 'iam:CreateRole (IAM is global, us-east-1)', request: rq(devSession, 'iam:CreateRole', 'arn:aws:iam::' + A + ':role/kl-test-role', A, { 'aws:RequestedRegion': 'us-east-1', 'aws:SecureTransport': 'true' }), expected: 'Allow', expectedType: 'identity' },
        { id: 'run-mumbai', label: 'ec2:RunInstances in ap-south-1', request: rq(devSession, 'ec2:RunInstances', 'arn:aws:ec2:ap-south-1:' + A + ':instance/*', A, MUMBAI), expected: 'Allow', expectedType: 'identity' }
      ]
    },
    {
      id: 'rcp-external-deny', title: 'An RCP keeps outside principals away from S3',
      goal: 'An RCP sets a ceiling for resources: even a bucket policy that names an outside role cannot let it in.',
      organization: { id: ORG, managementAccount: MGMT },
      policies: [
        pol('rcp', 'kl-identity-perimeter', [{ Sid: 'OnlyOurOrganisationUsesS3', Effect: 'Deny', Principal: '*', Action: 's3:*', Resource: '*', Condition: { StringNotEqualsIfExists: { 'aws:PrincipalOrgID': ORG }, BoolIfExists: { 'aws:PrincipalIsAWSService': 'false' } } }], { account: B }),
        pol('resource', 'kl-invoices-x7k2 bucket policy (account B)', [
          { Sid: 'DistributorReadsStatements', Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::' + EXT + ':role/distributor-sync' }, Action: 's3:GetObject', Resource: INVOICES + '/statements/*' },
          { Sid: 'AnalyticsRoleReadsInvoices', Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::' + A + ':role/kl-analytics' }, Action: 's3:GetObject', Resource: INVOICES + '/*' }
        ], { account: B }),
        pol('identity', 'distributor-sync permissions (their account)', [{ Sid: 'ReadKiranaLoopStatements', Effect: 'Allow', Action: 's3:GetObject', Resource: INVOICES + '/statements/*' }], { account: EXT }),
        pol('identity', 'kl-analytics permissions (account A)', [{ Sid: 'ReadInvoicesInDataAccount', Effect: 'Allow', Action: 's3:GetObject', Resource: INVOICES + '/*' }], { account: A })
      ],
      request: rq(sess(EXT, 'distributor-sync', 'nightly-sync'), 's3:GetObject', INVOICES + '/statements/2026-12/DIST-0042.pdf', B, MUMBAI),
      variants: [
        { id: 'external', label: 'A distributor\'s role outside the organisation', expected: 'ExplicitDeny', expectedType: 'rcp' },
        { id: 'analytics', label: 'kl-analytics in account A (same organisation)', request: rq(analytics, 's3:GetObject', INVOICES + '/statements/2026-12/DIST-0042.pdf', B, MUMBAI), expected: 'Allow', expectedType: 'identity' }
      ]
    },
    {
      id: 'cross-account-s3-both', title: 'Cross-account read: both sides allow',
      goal: 'Cross-account access needs two Allows: the identity-based policy in account A and the bucket policy in account B.',
      organization: { id: ORG },
      policies: [crossIdentity, crossBucket],
      request: crossRequest,
      variants: [
        { id: 'read', label: 's3:GetObject (both sides allow)', expected: 'Allow', expectedType: 'identity' },
        { id: 'write', label: 's3:PutObject (neither side allows)', request: rq(analytics, 's3:PutObject', INVOICES + '/stores/ST-PUN-0042/2026-12/report.csv', B, MUMBAI), expected: 'ImplicitDeny', expectedType: 'resource' }
      ]
    },
    {
      id: 'cross-account-s3-missing-bucket-policy', title: 'Cross-account read without a bucket policy',
      goal: 'An identity-based policy alone cannot reach into another account: account B must grant access as well.',
      organization: { id: ORG },
      policies: [crossIdentity],
      request: crossRequest,
      variants: [
        { id: 'missing', label: 'Only the identity-based policy in account A', expected: 'ImplicitDeny', expectedType: 'resource' },
        { id: 'fixed', label: 'Fixed: bucket policy statement added in account B', policies: [crossIdentity, crossBucket], expected: 'Allow', expectedType: 'identity' }
      ]
    },
    {
      id: 'cross-account-kms-broken', title: 'Cross-account KMS decrypt with two missing statements',
      goal: 'Cross-account SSE-KMS needs kms:Decrypt allowed in both the key policy in account B and the identity policy in account A.',
      organization: { id: ORG },
      policies: [kmsIdentityBroken, kmsBucketPolicy, kmsKeyBroken],
      request: rq(kmsPrincipal, 'kms:Decrypt', KEY_B, B, kmsContext),
      variants: [
        { id: 'broken', label: 'kms:Decrypt, as deployed (broken)', expected: 'ImplicitDeny', expectedType: 'resource', missing: ['resource', 'identity'] },
        { id: 'fixed', label: 'kms:Decrypt, fixed (two statements added)', policies: [kmsIdentityFixed, kmsBucketPolicy, kmsKeyFixed], expected: 'Allow', expectedType: 'identity' },
        { id: 's3-side', label: 's3:GetObject on the report (already allowed)', request: rq(kmsPrincipal, 's3:GetObject', 'arn:aws:s3:::kl-reports-x7k2/invoice-summaries/2026-12.csv', B, MUMBAI), expected: 'Allow', expectedType: 'identity' }
      ]
    },
    {
      id: 'session-policy', title: 'A session policy limits a support session to one store',
      goal: 'A session policy narrows one role session below the role\'s own permissions; it never adds any.',
      policies: [
        pol('identity', 'kl-support: read invoices', [{ Sid: 'ReadAllInvoices', Effect: 'Allow', Action: 's3:GetObject', Resource: INVOICES + '/*' }], { account: A }),
        pol('session', 'Session policy for ticket 4821', [{ Sid: 'OnlyStorePun0042', Effect: 'Allow', Action: 's3:GetObject', Resource: INVOICES + '/stores/ST-PUN-0042/*' }], { account: A })
      ],
      request: rq(sess(A, 'kl-support', 'ticket-4821'), 's3:GetObject', INVOICES + '/stores/ST-PUN-0042/ORD-2026-000187.pdf', A, MUMBAI),
      variants: [
        { id: 'inside', label: 'Read inside stores/ST-PUN-0042/', expected: 'Allow', expectedType: 'identity' },
        { id: 'outside', label: 'Read another store\'s invoice', request: rq(sess(A, 'kl-support', 'ticket-4821'), 's3:GetObject', INVOICES + '/stores/ST-MUM-0007/ORD-2026-000412.pdf', A, MUMBAI), expected: 'ImplicitDeny', expectedType: 'session' }
      ]
    },
    {
      id: 'notaction-trap', title: 'The NotAction trap',
      goal: 'Allow with NotAction grants every action that is not listed, in every service; list the actions you mean instead.',
      policies: [pol('identity', 'kl-developer: everything except IAM', [{ Sid: 'EverythingExceptIam', Effect: 'Allow', NotAction: 'iam:*', Resource: '*' }], { account: A })],
      request: rq(sess(A, 'kl-developer', 'purvam'), 'dynamodb:DeleteTable', ORDERS_TABLE, A, MUMBAI),
      variants: [
        { id: 'delete-table', label: 'dynamodb:DeleteTable on kl-orders', expected: 'Allow', expectedType: 'identity' },
        { id: 'stop-logging', label: 'cloudtrail:StopLogging', request: rq(sess(A, 'kl-developer', 'purvam'), 'cloudtrail:StopLogging', 'arn:aws:cloudtrail:ap-south-1:' + A + ':trail/kl-trail', A, MUMBAI), expected: 'Allow', expectedType: 'identity' },
        { id: 'create-user', label: 'iam:CreateUser (the only thing it excludes)', request: rq(sess(A, 'kl-developer', 'purvam'), 'iam:CreateUser', 'arn:aws:iam::' + A + ':user/temp-admin', A, { 'aws:RequestedRegion': 'us-east-1', 'aws:SecureTransport': 'true' }), expected: 'ImplicitDeny', expectedType: 'identity' }
      ]
    },
    {
      id: 'condition-sourceip', title: 'Office network only (aws:SourceIp)',
      goal: 'A Deny with NotIpAddress blocks requests from outside the office range; inside it, the separate Allow decides.',
      policies: [pol('identity', 'purvam: office network only', [
        { Sid: 'ReadInvoices', Effect: 'Allow', Action: ['s3:GetObject', 's3:ListBucket'], Resource: [INVOICES, INVOICES + '/*'] },
        { Sid: 'DenyOutsideOffice', Effect: 'Deny', Action: '*', Resource: '*', Condition: { NotIpAddress: { 'aws:SourceIp': '203.0.113.0/24' }, Bool: { 'aws:ViaAWSService': 'false' } } }
      ], { account: A })],
      request: rq({ arn: 'arn:aws:iam::' + A + ':user/purvam', account: A, type: 'user' }, 's3:GetObject', INVOICES + '/stores/ST-PUN-0042/ORD-2026-000187.pdf', A, merge(MUMBAI, { 'aws:SourceIp': '49.36.10.20', 'aws:ViaAWSService': 'false' })),
      variants: [
        { id: 'outside', label: 'From 49.36.10.20 (mobile data)', expected: 'ExplicitDeny', expectedType: 'identity' },
        { id: 'office', label: 'From 203.0.113.25 (office)', request: rq({ arn: 'arn:aws:iam::' + A + ':user/purvam', account: A, type: 'user' }, 's3:GetObject', INVOICES + '/stores/ST-PUN-0042/ORD-2026-000187.pdf', A, merge(MUMBAI, { 'aws:SourceIp': '203.0.113.25', 'aws:ViaAWSService': 'false' })), expected: 'Allow', expectedType: 'identity' }
      ]
    },
    {
      id: 'secure-transport', title: 'HTTPS only (aws:SecureTransport)',
      goal: 'A bucket policy Deny on aws:SecureTransport = false rejects plain-HTTP requests, whatever else allows them.',
      policies: [
        pol('identity', 'kl-app-role: read invoices', [{ Sid: 'ReadInvoices', Effect: 'Allow', Action: 's3:GetObject', Resource: INVOICES + '/*' }], { account: A }),
        pol('resource', 'kl-invoices-x7k2 bucket policy', [{ Sid: 'DenyInsecureTransport', Effect: 'Deny', Principal: '*', Action: 's3:*', Resource: [INVOICES, INVOICES + '/*'], Condition: { Bool: { 'aws:SecureTransport': 'false' } } }], { account: A })
      ],
      request: rq(appSession, 's3:GetObject', INVOICES + '/stores/ST-PUN-0042/ORD-2026-000187.pdf', A, { 'aws:SecureTransport': 'false', 'aws:RequestedRegion': 'ap-south-1' }),
      variants: [
        { id: 'http', label: 'Old HTTP endpoint', expected: 'ExplicitDeny', expectedType: 'resource' },
        { id: 'https', label: 'HTTPS', request: rq(appSession, 's3:GetObject', INVOICES + '/stores/ST-PUN-0042/ORD-2026-000187.pdf', A, MUMBAI), expected: 'Allow', expectedType: 'identity' }
      ]
    },
    {
      id: 'oidc-trust', title: 'GitHub Actions OIDC trust for kl-github-deploy',
      goal: 'A role trust policy decides who may assume the role; the sub claim pins GitHub Actions to one repository and branch.',
      policies: [trust],
      request: oidcRequest('refs/heads/main'),
      variants: [
        { id: 'main', label: 'Token from the main branch', expected: 'Allow', expectedType: 'resource' },
        { id: 'feature', label: 'Token from a feature branch', request: oidcRequest('refs/heads/feature/upi-retry'), expected: 'ImplicitDeny', expectedType: 'resource' }
      ]
    },
    {
      id: 'm02-lab-model', title: 'The M2 lab permission model (ten predictions)',
      goal: 'Check the ten predictions from the M2 lab one request at a time, using the lab\'s solution policies.',
      policies: null, request: null,
      variants: [
        labRow(1, 'kl-developer: s3:PutObject hello.txt in the kl-dev bucket', labDeveloper, labDev, 's3:PutObject', 'arn:aws:s3:::kl-dev-' + A + '/hello.txt', null, 'Allow', 'identity'),
        labRow(2, 'kl-developer: s3:GetObject on an invoice', labDeveloper, labDev, 's3:GetObject', LAB_INVOICES + '/ORD-2026-000187.pdf', null, 'ImplicitDeny', 'identity'),
        labRow(3, 'kl-developer: ec2:DescribeInstances in us-west-2', labDeveloper, labDev, 'ec2:DescribeInstances', '*', { 'aws:RequestedRegion': 'us-west-2' }, 'ExplicitDeny', 'identity'),
        labRow(4, 'kl-developer: secretsmanager:GetSecretValue on kl/orders/db', labDeveloper, labDev, 'secretsmanager:GetSecretValue', SECRET_A, null, 'ExplicitDeny', 'resource'),
        labRow(5, 'kl-readonly-auditor: cloudtrail:LookupEvents', labAuditor, labAud, 'cloudtrail:LookupEvents', '*', null, 'Allow', 'identity'),
        labRow(6, 'kl-readonly-auditor: s3:GetBucketPolicy on kl-invoices', labAuditor, labAud, 's3:GetBucketPolicy', LAB_INVOICES, null, 'Allow', 'identity'),
        labRow(7, 'kl-readonly-auditor: s3:GetObject on an invoice', labAuditor, labAud, 's3:GetObject', LAB_INVOICES + '/ORD-2026-000187.pdf', null, 'ImplicitDeny', 'identity'),
        labRow(8, 'kl-readonly-auditor: kms:Decrypt with alias/kl-app', labAuditor, labAud, 'kms:Decrypt', KEY_A, { 'kms:ResourceAliases': ['alias/kl-app'] }, 'ImplicitDeny', 'identity'),
        labRow(9, 'kl-app-role: secretsmanager:GetSecretValue on kl/orders/db', labApp, labAppS, 'secretsmanager:GetSecretValue', SECRET_A, null, 'Allow', 'identity'),
        labRow(10, 'kl-app-role: s3:ListAllMyBuckets', labApp, labAppS, 's3:ListAllMyBuckets', '*', null, 'ImplicitDeny', 'identity')
      ]
    }
  ];

  var PRESETS = {};
  PRESET_LIST.forEach(function (p) {
    if (!p.policies) { p.policies = p.variants[0].policies; p.request = p.variants[0].request; }
    p.expected = p.variants[0].expected;
    PRESETS[p.id] = p;
  });

  // A fresh, editable copy of one preset variant.
  function scenario(id, variantId) {
    var p = PRESETS[id] || PRESET_LIST[0];
    var v = p.variants.filter(function (x) { return x.id === variantId; })[0] || p.variants[0];
    return {
      presetId: p.id, variantId: v.id, title: p.title, goal: p.goal, label: v.label,
      policies: clone(v.policies || p.policies), request: clone(v.request || p.request),
      organization: clone(v.organization || p.organization || {}), expected: v.expected, expectedType: v.expectedType,
      missing: v.missing ? v.missing.slice() : null
    };
  }

  var api = {
    evaluate: evaluate,
    validatePolicy: validatePolicy,
    presets: PRESETS,
    presetIds: PRESET_LIST.map(function (p) { return p.id; }),
    scenario: scenario,
    TYPE_NAMES: TYPE_NAMES,
    STAGE_NAMES: STAGE_NAMES,
    PRINCIPAL_TYPES: PRINCIPAL_TYPES,
    SCP_LEVELS: SCP_LEVELS,
    RCP_SERVICES: RCP_SERVICES,
    matchers: {
      wildcardMatch: wildcardMatch, arnLike: arnLike, ipInCidr: ipInCidr, parseCidr: parseCidr, parseIp: parseIp,
      parseOperator: parseOperator, evalCondition: function (cond, context, vars) {
        var ctx = new Context(Object.keys(context || {}).map(function (k) { return [k, context[k]]; }));
        return evalCondition(cond, ctx, vars ? makeVars(ctx, true) : null);
      }
    }
  };
  root.IamEval = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
