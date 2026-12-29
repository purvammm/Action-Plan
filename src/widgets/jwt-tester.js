// JWT and access-rule tester (lesson 8.5). Decodes a sample token, or one the learner pastes, with
// base64url only, and evaluates which endpoints of order-service and catalogue-service the lab's
// security configuration allows: decoder checks (algorithm, key, signature, exp with 60 s of skew,
// iss, aud), authorities, URL rules and the ownership check. It never verifies a signature and never
// stores a pasted token. The rules are matched to labs/m08-security and documented in
// research/models/jwt-tester.md.
{
  const ID = 'jwt-tester';
  const ISSUER = 'http://localhost:8180/realms/rasoi-rush';
  const PUBLISHED_KID = 'rr-2026-12';
  const SKEW = 60;
  const PEOPLE = [
    { id: 'ananya', label: 'Ananya, customer (rasoi-web)', sub: '8d3e3c5a-6f1b-4f7e-9a51-2c0f4b7e0042', user: 'ananya', name: 'Ananya', client: 'rasoi-web', roles: ['customer'] },
    { id: 'rohan', label: 'Rohan, customer (rasoi-web)', sub: '5b1f0e2c-3d4a-4c8e-8f6b-7a2d9c0b0456', user: 'rohan', name: 'Rohan', client: 'rasoi-web', roles: ['customer'] },
    { id: 'meera', label: 'Meera, customer (rasoi-web)', sub: 'c7a4e9d1-2b3f-4e6a-9d8c-1f5e3a7b0789', user: 'meera', name: 'Meera', client: 'rasoi-web', roles: ['customer'] },
    { id: 'kavya', label: 'Kavya, on call (realm role ops)', sub: '4a2c9e10-7f3b-4d5a-b6c8-0d1e2f3a4b5c', user: 'kavya', name: 'Kavya', client: 'rasoi-web', roles: ['ops'] },
    { id: 'admin', label: 'Catalogue back office (client credentials)', sub: '2f0c5a1e-9b7d-4e3a-8c6f-5d4b3a2c1e0f', user: null, name: 'the catalogue back office', client: 'catalogue-admin', roles: [] },
  ];
  const ORDERS = [
    { no: 'RR-PNQ-2027-000124', owner: 'ananya' },
    { no: 'RR-PNQ-2027-000123', owner: 'ananya' },
    { no: 'RR-BLR-2027-000456', owner: 'rohan' },
    { no: 'RR-HYD-2027-000789', owner: 'meera' },
  ];
  const ENDPOINTS = [
    { id: 'mine', svc: 'order-service', method: 'GET', path: '/orders/mine' },
    { id: 'order-123', svc: 'order-service', method: 'GET', path: '/orders/RR-PNQ-2027-000123', order: 'RR-PNQ-2027-000123' },
    { id: 'order-456', svc: 'order-service', method: 'GET', path: '/orders/RR-BLR-2027-000456', order: 'RR-BLR-2027-000456' },
    { id: 'note-123', svc: 'order-service', method: 'PATCH', path: '/orders/RR-PNQ-2027-000123/delivery-note', order: 'RR-PNQ-2027-000123', write: true },
    { id: 'health', svc: 'order-service', method: 'GET', path: '/actuator/health' },
    { id: 'env', svc: 'order-service', method: 'GET', path: '/actuator/env' },
    { id: 'product', svc: 'catalogue-service', method: 'GET', path: '/products/RR-SKU-0042' },
    { id: 'price', svc: 'catalogue-service', method: 'PUT', path: '/products/RR-SKU-0042/price' },
  ];
  const ISSUERS = [
    [ISSUER, 'the rasoi-rush realm (expected)'],
    ['https://login.example.com/realms/rasoi-rush', 'another server, same realm name'],
    ['http://localhost:8180/realms/master', 'Keycloak\'s master realm'],
  ];
  const AUDIENCES = ['order-service', 'catalogue-service', 'payment-service'];
  const SCOPES = ['openid', 'profile', 'orders:read', 'orders:write', 'catalogue:write'];
  const ROLES = ['customer', 'ops'];
  const EXPIRY = [
    ['300', 'valid for 5 more minutes'],
    ['-30', 'expired 30 seconds ago'],
    ['-120', 'expired 2 minutes ago'],
    ['3600', 'valid for 1 more hour'],
  ];
  const SIGNATURES = [
    ['ok', `RS256, signed with the published key ${PUBLISHED_KID}`],
    ['new-kid', 'RS256, signed with key rr-2027-01, not yet published'],
    ['edited', 'Claims edited after signing'],
    ['none', 'alg: none, no signature'],
    ['hs256', 'HS256, keyed with the public key'],
  ];
  const STATUS_OPTIONS = ['200', '401', '403', '404'];
  const DECODE = 'An error occurred while attempting to decode the Jwt: ';
  const INSUFFICIENT = 'The request requires higher privileges than provided by the access token.';
  const person = (id) => PEOPLE.find((p) => p.id === id);
  const personBySub = (sub) => PEOPLE.find((p) => p.sub === sub);
  const iso = (sec) => new Date(sec * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');

  // ---- base64url, UTF-8 safe
  function b64url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(part) {
    const s = part.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }
  // A stand-in for the signature segment: deterministic bytes of the right length. Nothing is signed.
  function standIn(seed, bytes) {
    const r = U.rng(U.hash(seed));
    let bin = '';
    for (let i = 0; i < bytes; i++) bin += String.fromCharCode(Math.floor(r() * 256));
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function sampleClaims(p, now) {
    const user = p.client === 'rasoi-web';
    return {
      sub: p.sub,
      iss: ISSUER,
      aud: user ? ['order-service', 'catalogue-service'] : ['catalogue-service'],
      scope: user ? ['openid', 'profile', 'orders:read', 'orders:write'] : ['catalogue:write'],
      roles: [...p.roles],
      expiry: '300',
      signature: 'ok',
      now,
    };
  }
  function payloadOf(c, p) {
    const exp = c.now + Number(c.expiry);
    const o = { exp, iat: exp - 300, jti: `${p.id}-${(U.hash(p.sub + c.now) % 1e8).toString(16)}`, iss: c.iss, aud: c.aud.length === 1 ? c.aud[0] : [...c.aud], sub: c.sub, typ: 'Bearer', azp: p.client };
    if (c.roles.length) o.realm_access = { roles: [...c.roles] };
    o.scope = c.scope.join(' ');
    if (p.user) o.preferred_username = p.user;
    return o;
  }
  function headerOf(c) {
    if (c.signature === 'none') return { alg: 'none', typ: 'JWT' };
    if (c.signature === 'hs256') return { alg: 'HS256', typ: 'JWT', kid: PUBLISHED_KID };
    return { alg: 'RS256', typ: 'JWT', kid: c.signature === 'new-kid' ? 'rr-2027-01' : PUBLISHED_KID };
  }
  function encode(c, p) {
    const head = b64url(JSON.stringify(headerOf(c)));
    const body = b64url(JSON.stringify(payloadOf(c, p)));
    if (c.signature === 'none') return { head, body, sig: '' };
    if (c.signature === 'hs256') return { head, body, sig: standIn(`${head}.${body}`, 32) };
    // Edited after signing: the signature still belongs to the claims the issuer signed.
    const signed = c.signature === 'edited' ? `${head}.${b64url(JSON.stringify(payloadOf(sampleClaims(p, c.now), p)))}` : `${head}.${body}`;
    return { head, body, sig: standIn(signed, 256) };
  }
  function decode(raw) {
    const parts = String(raw || '').trim().split('.');
    if (parts.length !== 3) throw new Error(`A JWT has three parts separated by dots; this text has ${parts.length}.`);
    let header;
    let payload;
    try {
      header = JSON.parse(unb64url(parts[0]));
      payload = JSON.parse(unb64url(parts[1]));
    } catch {
      throw new Error('The header or payload is not base64url-encoded JSON.');
    }
    if (!header || typeof header !== 'object' || !payload || typeof payload !== 'object') throw new Error('The header and payload must be JSON objects.');
    return { header, payload, sigLength: parts[2].length };
  }

  // ---- the rules, matched to labs/m08-security (solution and starter)
  const CONFIG = {
    solution: {
      label: 'Lab solution',
      properties: (svc) => [`spring.security.oauth2.resourceserver.jwt.jwk-set-uri=${ISSUER}/protocol/openid-connect/certs`, `spring.security.oauth2.resourceserver.jwt.issuer-uri=${ISSUER}`, `spring.security.oauth2.resourceserver.jwt.audiences=${svc}`, 'spring.security.oauth2.resourceserver.jwt.jws-algorithms=RS256'],
    },
    starter: {
      label: 'Lab starter (the first draft)',
      properties: () => [`spring.security.oauth2.resourceserver.jwt.jwk-set-uri=${ISSUER}/protocol/openid-connect/certs`],
    },
  };
  function ruleFor(config, ep) {
    if (config === 'starter') return { chain: 'the only chain', text: 'anyRequest().authenticated()', authenticated: true };
    if (ep.path.startsWith('/actuator')) {
      return ep.id === 'health' ? { chain: 'the Actuator chain, @Order(1)', text: 'EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class).permitAll()', permitAll: true } : { chain: 'the Actuator chain, @Order(1)', text: 'anyRequest().hasRole("OPS")', authority: 'ROLE_OPS' };
    }
    if (ep.svc === 'catalogue-service') return ep.method === 'GET' ? { chain: 'the API chain, @Order(2)', text: 'requestMatchers(GET, "/products/{sku}").permitAll()', permitAll: true } : { chain: 'the API chain, @Order(2)', text: 'requestMatchers(PUT, "/products/{sku}/price").hasAuthority("SCOPE_catalogue:write")', authority: 'SCOPE_catalogue:write' };
    if (ep.method === 'PATCH') return { chain: 'the API chain, @Order(2)', text: 'requestMatchers(PATCH, "/orders/{orderNumber}/delivery-note").hasAuthority("SCOPE_orders:write")', authority: 'SCOPE_orders:write' };
    return { chain: 'the API chain, @Order(2)', text: 'requestMatchers(GET, "/orders/mine", "/orders/{orderNumber}").hasAuthority("SCOPE_orders:read")', authority: 'SCOPE_orders:read' };
  }
  const audList = (aud) => (Array.isArray(aud) ? aud : aud == null ? [] : [aud]).map(String);
  const scopeList = (p) => (typeof p.scope === 'string' ? p.scope.split(/\s+/).filter(Boolean) : Array.isArray(p.scp) ? p.scp.map(String) : typeof p.scp === 'string' ? p.scp.split(/\s+/).filter(Boolean) : []);

  // token: null (no Authorization header) or { header, payload, sig: 'ok' | 'new-kid' | 'edited' | 'unverified' }
  function evaluate(token, config, ep, now) {
    const sol = config === 'solution';
    const rule = ruleFor(config, ep);
    const steps = [];
    const add = (title, text) => steps.push({ title, text });
    const out = (status, detail, extra = {}) => ({ status, detail, steps, rule, ...extra });
    add('FilterChainProxy picks a chain', sol ? `${ep.method} ${ep.path} matches ${rule.chain}${ep.path.startsWith('/actuator') ? ': its `securityMatcher(EndpointRequest.toAnyEndpoint())` takes every Actuator URL' : ', which takes everything the Actuator chain did not'}.` : 'The starter has one `SecurityFilterChain` for every request.');
    let authorities = [];
    let sub = null;
    if (!token) {
      add('BearerTokenAuthenticationFilter', 'No `Authorization` header, so the filter does nothing and the request continues as anonymous.');
    } else {
      add('BearerTokenAuthenticationFilter', '`DefaultBearerTokenResolver` reads `Authorization: Bearer <token>` and hands the token to `JwtAuthenticationProvider`, which calls the `JwtDecoder`.');
      const fail = (desc, why) => {
        add('401: the token is rejected', `${why} \`BearerTokenAuthenticationEntryPoint\` answers \`401\` with \`WWW-Authenticate: Bearer error="invalid_token", error_description="${desc}"\`. Even an endpoint that permits everyone answers 401 now: authentication failed before any rule was consulted.`);
        return out('401', `invalid_token: ${desc}`, { www: `Bearer error="invalid_token", error_description="${desc}"` });
      };
      const alg = String(token.header.alg || '');
      if (alg.toLowerCase() === 'none') return fail('Unsupported algorithm of none', 'The header says `alg: none`: an unsigned token. `NimbusJwtDecoder` refuses it before looking for a key.');
      if (alg !== 'RS256' || token.sig === 'new-kid') {
        return fail(`${DECODE}Signed JWT rejected: Another algorithm expected, or no matching key(s) found`, alg !== 'RS256' ? `The decoder accepts only \`RS256\` (\`jws-algorithms\`), and it takes keys from the JWK Set, never from the token: no key there allows \`${alg}\`. This is how the algorithm-confusion forgery fails.` : `The token names key \`${token.header.kid}\`, which the cached JWK Set does not list. The decoder downloads the set again for an unknown \`kid\`; the issuer has not published that key yet.`);
      }
      if (token.sig === 'edited') return fail(`${DECODE}Signed JWT rejected: Invalid signature`, `Key \`${token.header.kid}\` is published, but the signature was made over the claims the issuer signed, not these edited ones.`);
      add('NimbusJwtDecoder: algorithm, key and signature', token.untouched ? `Nothing has been edited yet, so the signature still matches the claims: key \`${token.header.kid}\` verifies it (simulated: this page verifies nothing). Change a claim to see the forgery fail.` : token.sig === 'unverified' ? `\`alg\` is \`RS256\`. The real decoder now finds key \`${token.header.kid || '(no kid)'}\` in the JWK Set and verifies the signature. **This page cannot do that**: it assumes the pasted token's signature is valid and its key published.` : `\`alg\` is \`RS256\`, an allowed algorithm; key \`${token.header.kid}\` is in the cached JWK Set; the signature verifies with its public key (simulated: this page verifies nothing).`);
      const p = token.payload;
      const errors = [];
      const typ = token.header.typ;
      // JwtTypeValidator.jwt(): JWT in any case, or an absent or blank typ.
      if (typ != null && String(typ).trim() !== '' && String(typ).toLowerCase() !== 'jwt') errors.push('the given typ value needs to be one of [JWT]');
      if (typeof p.exp === 'number' && now - SKEW > p.exp) errors.push(`Jwt expired at ${iso(p.exp)}`);
      if (typeof p.nbf === 'number' && now + SKEW < p.nbf) errors.push(`Jwt used before ${iso(p.nbf)}`);
      if (sol && p.iss !== ISSUER) errors.push('The iss claim is not valid');
      if (sol && !audList(p.aud).includes(ep.svc)) errors.push('The aud claim is not valid');
      const expNote = typeof p.exp === 'number' ? (p.exp >= now ? `\`exp\` ${iso(p.exp)} is in the future.` : now - SKEW > p.exp ? `\`exp\` ${iso(p.exp)} passed ${now - p.exp} s ago, more than the 60 s of clock skew.` : `\`exp\` ${iso(p.exp)} passed ${now - p.exp} s ago, inside the 60 s of clock skew, so it still counts as valid.`) : 'The token has no `exp`; the default validator allows that.';
      const issNote = sol ? (p.iss === ISSUER ? '`iss` equals `issuer-uri`.' : `\`iss\` is \`${p.iss}\`, not \`issuer-uri\`.`) : 'The starter sets no `issuer-uri`, so `iss` is not checked.';
      const audNote = sol ? (audList(p.aud).includes(ep.svc) ? `\`aud\` contains \`${ep.svc}\`.` : `\`aud\` (${audList(p.aud).join(', ') || 'missing'}) does not contain \`${ep.svc}\`.`) : 'The starter sets no `audiences`, so a token for any service of the realm passes.';
      if (errors.length) {
        add('Validators', `${expNote} ${issNote} ${audNote}`);
        const reason = errors[0] === 'the given typ value needs to be one of [JWT]' ? `The header's \`typ\` is \`${typ}\`; the default validator accepts only \`JWT\` or no \`typ\`.` : `The validators run in order (type, timestamps, issuer, audience) and the first failure becomes the description${errors.length > 1 ? `; ${errors.length} checks failed here` : ''}.`;
        return fail(`${DECODE}${errors[0]}`, reason);
      }
      add('Validators', `${expNote} ${issNote} ${audNote}`);
      sub = p.sub == null ? null : String(p.sub);
      const scopes = scopeList(p).map((s) => `SCOPE_${s}`);
      const roles = sol && p.realm_access && Array.isArray(p.realm_access.roles) ? p.realm_access.roles.map((r) => `ROLE_${String(r).toUpperCase()}`) : [];
      authorities = [...roles, 'FACTOR_BEARER', ...scopes];
      add('JwtAuthenticationConverter', `${sol ? 'The lab\'s Keycloak converter maps `scope` to `SCOPE_` authorities and `realm_access.roles` to `ROLE_` authorities' : 'The default converter maps only `scope` to `SCOPE_` authorities; the starter does not map Keycloak\'s realm roles'}: \`${authorities.join(', ')}\`. The principal name is \`sub\`, \`${sub}\`.`);
    }
    const anonymous = !token;
    let allowed;
    if (rule.permitAll) allowed = true;
    else if (anonymous) allowed = false;
    else if (rule.authenticated) allowed = true;
    else allowed = authorities.includes(rule.authority);
    if (!allowed && anonymous) {
      add('AuthorizationFilter', `Rule \`${rule.text}\`: an anonymous request is not enough. \`ExceptionTranslationFilter\` starts authentication: \`401\` with \`WWW-Authenticate: Bearer\` and no error, because no token was sent.`);
      return out('401', 'Bearer challenge without an error: no token was sent', { www: 'Bearer' });
    }
    if (!allowed) {
      add('AuthorizationFilter', `Rule \`${rule.text}\`: the token is valid but lacks \`${rule.authority}\`. \`BearerTokenAccessDeniedHandler\` answers \`403\` with \`error="insufficient_scope"\`, which it reports for every denial, a missing role included.`);
      return out('403', 'insufficient_scope', { www: `Bearer error="insufficient_scope", error_description="${INSUFFICIENT}"` });
    }
    add('AuthorizationFilter', rule.permitAll ? `Rule \`${rule.text}\`: everyone may call it${anonymous ? ', with or without a token' : ''}.` : `Rule \`${rule.text}\`: ${rule.authenticated ? 'any valid token is enough.' : `the token has \`${rule.authority}\`.`}`);
    // The controller
    const owner = personBySub(sub);
    if (ep.id === 'mine') {
      const mine = ORDERS.filter((o) => person(o.owner).sub === sub).map((o) => o.no);
      add('OrderController.mine', `\`findByCustomer(jwt.getSubject())\` returns the caller's orders only: ${mine.length ? mine.map((n) => `\`${n}\``).join(', ') : 'none'}.`);
      return out('200', mine.length ? `${mine.length} order${mine.length > 1 ? 's' : ''}: ${mine.join(', ')}` : 'an empty list: this subject owns no orders');
    }
    if (ep.order) {
      const o = ORDERS.find((x) => x.no === ep.order);
      const ownerName = person(o.owner).name;
      const isOwner = person(o.owner).sub === sub;
      if (sol && !isOwner) {
        add(ep.write ? 'OrderController.changeDeliveryNote' : 'OrderController.one', `The query is owner-scoped: \`where order_number = :number and customer_id = :customer\` with \`customer\` = the token's \`sub\`. ${ownerName}'s order does not match ${owner ? owner.name : 'this subject'}, so it looks exactly like an order that does not exist: \`404\` problem \`order-not-found\`.`);
        return out('404', 'problem order-not-found');
      }
      add(ep.write ? 'OrderController.changeDeliveryNote' : 'OrderController.one', sol ? `The owner-scoped query finds \`${o.no}\`: the token's \`sub\` is ${ownerName}'s.` : `The starter loads the order by number alone (\`findByOrderNumber\`). ${isOwner ? `It is ${ownerName}'s own order.` : `It belongs to ${ownerName}, and nothing checks that: this is the BOLA that leaked her address.`}`);
      return out('200', ep.write ? `delivery note of ${o.no} changed${!isOwner ? ` (${ownerName}'s order)` : ''}` : `order ${o.no}${!isOwner ? ` (${ownerName}'s)` : ''}`);
    }
    if (ep.id === 'health') {
      add('HealthEndpoint', '`{"status":"UP"}`; details only for `ROLE_OPS` (`show-details=when-authorized`).');
      return out('200', '{"status":"UP"}');
    }
    if (ep.id === 'env') {
      add('EnvironmentEndpoint', 'The environment, every value masked as `******` (`show-values` is `never`).');
      return out('200', 'the environment, values masked');
    }
    if (ep.id === 'product') {
      add('ProductController', 'The product: `{"sku":"RR-SKU-0042","name":"Toned milk 500 ml","price":30.00}`.');
      return out('200', 'RR-SKU-0042, Toned milk 500 ml, ₹30.00');
    }
    add('ProductController.changePrice', 'The price of `RR-SKU-0042` changes to ₹32.00.');
    return out('200', 'price changed to ₹32.00');
  }

  Widgets.register(ID, {
    title: 'JWT and access-rule tester',
    source: 'Simulated with a documented model: the security rules of labs/m08-security (Spring Boot 4.2.1, Spring Security 7.2.1)',
    model: { evaluate, decode, ENDPOINTS, PEOPLE, ISSUER },
    mount(el, ctx) {
      const { h } = ctx;
      const uid = U.uid('jwt');
      const now = Math.floor(Date.now() / 1000);
      const saved = ctx.load() || {};
      let personId = PEOPLE.some((p) => p.id === saved.person) ? saved.person : 'rohan';
      let config = saved.config === 'starter' ? 'starter' : 'solution';
      let source = 'sample';
      let claims = sampleClaims(person(personId), now);
      let pasted = null; // decoded pasted token, kept in memory only
      let stepper = null;
      const revealed = new Set();
      const results = new Map();

      const sourceSel = h('select', { id: `${uid}-src` }, PEOPLE.map((p) => h('option', { value: p.id, text: `Sample: ${p.label}`, selected: p.id === personId })), h('option', { value: 'paste', text: 'Paste a token (decoded here only)' }));
      const editor = h('div', { class: 'w-jwt-editor' });
      const pasteBox = h('div', { class: 'w-jwt-paste', hidden: true });
      const textarea = h('textarea', { id: `${uid}-paste`, rows: '4', spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-describedby': `${uid}-paste-hint` });
      const pasteMsg = h('p', { class: 'small w-jwt-paste-msg', 'aria-live': 'polite' });
      const encoded = h('div', { class: 'w-jwt-encoded', tabindex: '0', role: 'region', 'aria-label': 'The encoded token' });
      const decodedBox = h('div', { class: 'w-jwt-decoded' });
      const configSeg = h('div', { class: 'seg w-jwt-config', role: 'group', 'aria-labelledby': `${uid}-cfg` }, Object.entries(CONFIG).map(([k, c]) => h('button', { type: 'button', 'data-v': k, 'aria-pressed': k === config ? 'true' : 'false', text: c.label })));
      const configInfo = h('div', { class: 'w-jwt-config-info' });
      const list = h('ol', { class: 'w-jwt-endpoints' });
      const checkBtn = h('button', { type: 'button', class: 'btn btn-primary' }, ctx.icon('check'), 'Check my predictions');
      const feedback = h('div', { class: 'w-jwt-feedback', 'aria-live': 'polite' });
      const traceSel = h('select', { id: `${uid}-trace` });
      const traceBox = h('div', { class: 'w-jwt-trace' });
      const traceSection = h('section', { class: 'w-jwt-reveal', hidden: true, 'aria-labelledby': `${uid}-rev` }, h('h4', { id: `${uid}-rev`, text: '4. Trace one request through the filter chain' }), h('div', { class: 'field w-jwt-trace-field' }, h('label', { for: `${uid}-trace`, text: 'Request' }), traceSel), traceBox);

      function save() {
        ctx.save({ person: personId, config });
      }
      function currentToken() {
        if (source === 'paste') return pasted ? { header: pasted.header, payload: pasted.payload, sig: 'unverified' } : null;
        const p = person(personId);
        const payload = payloadOf(claims, p);
        // "Edited after signing" only breaks the signature if the claims really differ from what was signed.
        const untouched = claims.signature === 'edited' && JSON.stringify(payload) === JSON.stringify(payloadOf(sampleClaims(p, now), p));
        return { header: headerOf(claims), payload, sig: untouched ? 'ok' : claims.signature, untouched };
      }
      function resetReveal() {
        revealed.clear();
        results.clear();
        feedback.replaceChildren();
        feedback.className = 'w-jwt-feedback';
        traceSection.hidden = true;
        if (stepper) {
          stepper.destroy();
          stepper.remove();
          stepper = null;
        }
        drawEndpoints();
      }
      const group = (title, name, values, selected, labelOf) =>
        h('fieldset', { class: 'w-jwt-fs' }, h('legend', { text: title }), h('div', { class: 'w-jwt-checks' }, values.map((val) => h('label', { class: 'w-jwt-check' }, h('input', { type: 'checkbox', name: `${uid}-${name}`, value: val, checked: selected.includes(val), on: { change: (e) => { const set = new Set(claims[name]); e.target.checked ? set.add(val) : set.delete(val); claims[name] = values.filter((x) => set.has(x)); tokenChanged(); } } }), h('code', { text: labelOf ? labelOf(val) : val })))));
      const pick = (title, key, options) => {
        const id = `${uid}-${key}`;
        const s = h('select', { id }, options.map(([val, text]) => h('option', { value: val, text, selected: claims[key] === val })));
        s.addEventListener('change', () => {
          claims[key] = s.value;
          tokenChanged();
        });
        return h('div', { class: 'field' }, h('label', { for: id, text: title }), s);
      };
      function drawEditor() {
        editor.replaceChildren(
          h('div', { class: 'w-jwt-grid' }, pick('sub (who the token is for)', 'sub', PEOPLE.map((p) => [p.sub, `${p.sub.slice(0, 8)}…: ${p.name}`])), pick('iss (who issued it)', 'iss', ISSUERS.map(([v, l]) => [v, `${v} (${l})`])), pick('exp (expiry)', 'expiry', EXPIRY), pick('Signature', 'signature', SIGNATURES)),
          group('aud (which services it is for)', 'aud', AUDIENCES, claims.aud),
          group('scope', 'scope', SCOPES, claims.scope),
          group('realm_access.roles', 'roles', ROLES, claims.roles),
          h('p', { class: 'small muted', html: ctx.inline('Edits act as if the issuer had signed a token with these claims, as the lab\'s `TestIssuer` does. Choose *Claims edited after signing* to see what happens when someone edits a real token instead.') }),
        );
      }
      function drawToken() {
        const t = currentToken();
        if (source === 'paste') {
          encoded.replaceChildren(h('span', { class: 'muted', text: pasted ? 'The pasted token stays in this text box and in memory only.' : 'Nothing decoded yet.' }));
        } else {
          const e = encode(claims, person(personId));
          encoded.replaceChildren(h('span', { class: 'w-jwt-part w-jwt-h', title: 'header' }, e.head), h('span', { class: 'w-jwt-dot', text: '.' }), h('span', { class: 'w-jwt-part w-jwt-p', title: 'payload' }, e.body), h('span', { class: 'w-jwt-dot', text: '.' }), e.sig ? h('span', { class: 'w-jwt-part w-jwt-s', title: 'signature (a stand-in)' }, e.sig) : h('span', { class: 'muted', text: '(empty: no signature)' }));
        }
        decodedBox.replaceChildren(
          ...(t
            ? [
                h('div', { class: 'w-jwt-json' }, h('h5', null, h('span', { class: 'w-jwt-key w-jwt-h', 'aria-hidden': 'true' }), 'Header'), h('pre', { tabindex: '0' }, h('code', { text: JSON.stringify(t.header, null, 2) }))),
                h('div', { class: 'w-jwt-json' }, h('h5', null, h('span', { class: 'w-jwt-key w-jwt-p', 'aria-hidden': 'true' }), 'Payload (claims)'), h('pre', { tabindex: '0' }, h('code', { text: JSON.stringify(t.payload, null, 2) }))),
                h('div', { class: 'w-jwt-json' }, h('h5', null, h('span', { class: 'w-jwt-key w-jwt-s', 'aria-hidden': 'true' }), 'Signature'), h('p', { class: 'small', html: ctx.inline(source === 'paste' ? `${pasted.sigLength} characters, **not verified**: this page cannot check signatures.` : t.sig === 'none' ? 'None: `alg` is `none`.' : 'A stand-in of the right length. This page signs and verifies nothing; the simulated decoder knows which case you chose.') })),
              ]
            : []),
        );
      }
      function tokenChanged() {
        drawToken();
        resetReveal();
      }
      sourceSel.addEventListener('change', () => {
        if (sourceSel.value === 'paste') {
          source = 'paste';
          editor.hidden = true;
          pasteBox.hidden = false;
        } else {
          source = 'sample';
          personId = sourceSel.value;
          claims = sampleClaims(person(personId), now);
          pasted = null;
          textarea.value = '';
          pasteMsg.textContent = '';
          editor.hidden = false;
          pasteBox.hidden = true;
          drawEditor();
          save();
        }
        tokenChanged();
      });
      textarea.addEventListener('input', () => {
        const raw = textarea.value.trim();
        pasted = null;
        if (!raw) pasteMsg.textContent = '';
        else {
          try {
            pasted = decode(raw.replace(/^Bearer\s+/i, ''));
            pasteMsg.textContent = 'Decoded. The rules below treat the signature as valid, because this page cannot verify it.';
          } catch (err) {
            pasteMsg.textContent = `Not a JWT: ${err.message}`;
          }
        }
        tokenChanged();
      });
      const clearPaste = h('button', { type: 'button', class: 'btn btn-sm btn-ghost', text: 'Clear the pasted text', on: { click: () => { textarea.value = ''; pasted = null; pasteMsg.textContent = ''; tokenChanged(); textarea.focus(); } } });
      pasteBox.append(h('div', { class: 'field' }, h('label', { for: `${uid}-paste`, text: 'Token' }), textarea, h('span', { class: 'hint', id: `${uid}-paste-hint`, text: 'A test token only, never a real one. It is decoded in this page, not stored and not sent anywhere; leaving the page forgets it.' })), h('div', { class: 'btn-row' }, clearPaste), pasteMsg);

      function drawConfig() {
        for (const b of configSeg.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === config ? 'true' : 'false');
        const rules = config === 'solution' ? ['order-service, Actuator chain: health and info `permitAll()`, everything else `hasRole("OPS")`', 'order-service, API chain: `GET /orders/mine` and `/orders/{orderNumber}` need `SCOPE_orders:read`; `PATCH .../delivery-note` needs `SCOPE_orders:write`; anything else `denyAll()`', 'Ownership: orders are loaded with `customer_id = jwt.getSubject()`; someone else\'s order is a `404`', 'catalogue-service: `GET /products/{sku}` `permitAll()`; `PUT /products/{sku}/price` needs `SCOPE_catalogue:write`', 'Realm roles: `realm_access.roles` become `ROLE_` authorities'] : ['One chain: `anyRequest().authenticated()` on both services', 'No ownership check: `findByOrderNumber` loads any order', 'The default converter: scopes only, no realm roles', 'Actuator: every endpoint exposed (`exposure.include=*`), `health` needs a token'];
        configInfo.replaceChildren(h('details', { class: 'acc' }, h('summary', { text: `What the ${CONFIG[config].label.toLowerCase()} configures` }), h('div', { class: 'acc-body' }, h('pre', { class: 'w-jwt-props', tabindex: '0' }, h('code', { text: [...CONFIG[config].properties('order-service'), config === 'starter' ? '# catalogue-service: the same single line; no issuer, audience or algorithm settings' : '# catalogue-service: the same, with audiences=catalogue-service'].join('\n') })), h('ul', { class: 'small' }, rules.map((r) => h('li', { html: ctx.inline(r) }))))));
      }
      for (const b of configSeg.querySelectorAll('button')) {
        b.addEventListener('click', () => {
          config = b.dataset.v;
          save();
          drawConfig();
          resetReveal();
        });
      }

      function drawEndpoints() {
        const t = currentToken();
        list.replaceChildren(
          ...ENDPOINTS.map((ep) => {
            const id = `${uid}-ep-${ep.id}`;
            const prev = list.querySelector(`select[data-ep="${ep.id}"]`)?.value || '';
            const s = h('select', { id, 'data-ep': ep.id }, h('option', { value: '', text: 'Predict…' }), STATUS_OPTIONS.map((v) => h('option', { value: v, text: v, selected: v === prev })));
            s.addEventListener('change', () => {
              revealed.delete(ep.id);
              drawRow(ep, row);
            });
            const row = h('li', { class: 'w-jwt-ep', 'data-ep': ep.id }, h('div', { class: 'w-jwt-ep-head' }, h('span', { class: 'w-jwt-method', text: ep.method }), h('code', { class: 'w-jwt-path', text: ep.path }), h('span', { class: 'small muted', text: ep.svc })), h('div', { class: 'w-jwt-ep-pred' }, h('label', { for: id, class: 'small', text: 'Your prediction' }), s), h('div', { class: 'w-jwt-ep-res', 'aria-live': 'polite' }));
            results.set(ep.id, evaluate(t, config, ep, source === 'paste' ? Math.floor(Date.now() / 1000) : now));
            drawRow(ep, row);
            return row;
          }),
        );
        if (!t && source === 'paste') feedback.replaceChildren(h('p', { class: 'small muted', text: 'No token decoded: every request is evaluated without an Authorization header.' }));
      }
      function drawRow(ep, row) {
        const box = row.querySelector('.w-jwt-ep-res');
        const r = results.get(ep.id);
        const guess = row.querySelector('select').value;
        row.classList.remove('is-ok', 'is-bad');
        if (!revealed.has(ep.id)) {
          box.replaceChildren(h('span', { class: 'small muted', text: guess ? 'Press Check to compare.' : 'Predict, then check.' }));
          return;
        }
        const ok = guess === r.status;
        row.classList.add(ok ? 'is-ok' : 'is-bad');
        box.replaceChildren(...[h('p', { class: ['w-jwt-verdict', ok ? 'ok' : 'bad'] }, ctx.icon(ok ? 'check' : 'close'), h('span', null, h('strong', { text: `${r.status}${ok ? ', as you predicted' : `, not ${guess}`}` }), ` · ${r.detail}`)), r.www ? h('p', { class: 'small w-jwt-www' }, h('code', { text: `WWW-Authenticate: ${r.www}` })) : null].filter(Boolean));
      }
      function check() {
        const chosen = ENDPOINTS.filter((ep) => list.querySelector(`select[data-ep="${ep.id}"]`).value);
        if (!chosen.length) {
          feedback.className = 'w-jwt-feedback warn';
          feedback.replaceChildren(h('p', { text: 'Predict the status of at least one request first: only predicted rows are revealed.' }));
          ctx.announce('Predict at least one request first.');
          return;
        }
        for (const ep of chosen) revealed.add(ep.id);
        let right = 0;
        for (const ep of ENDPOINTS) {
          const row = list.querySelector(`li[data-ep="${ep.id}"]`);
          drawRow(ep, row);
          if (revealed.has(ep.id) && row.querySelector('select').value === results.get(ep.id).status) right++;
        }
        const total = revealed.size;
        const rest = ENDPOINTS.length - total;
        feedback.className = `w-jwt-feedback ${right === total ? 'ok' : 'bad'}`;
        feedback.replaceChildren(h('p', { text: `${right} of ${total} predictions right.${rest ? ` ${rest} request${rest > 1 ? 's' : ''} not predicted yet stay hidden.` : ''}` }), h('p', { class: 'small', text: 'Trace any revealed request below to see which check decided it.' }));
        ctx.announce(`${right} of ${total} predictions right.`);
        traceSel.replaceChildren(...ENDPOINTS.filter((ep) => revealed.has(ep.id)).map((ep) => h('option', { value: ep.id, text: `${ep.method} ${ep.path} (${ep.svc})` })));
        traceSection.hidden = false;
        buildTrace();
      }
      function buildTrace() {
        const ep = ENDPOINTS.find((x) => x.id === traceSel.value);
        if (!ep) return;
        const r = results.get(ep.id);
        if (stepper) {
          stepper.destroy();
          stepper.remove();
        }
        const lines = r.steps.map((s, i) => h('li', { class: 'w-jwt-tstep', hidden: true }, h('strong', { text: `${i + 1}. ${s.title}` })));
        const panel = h('ol', { class: 'w-jwt-tsteps', 'aria-label': 'Checks so far' }, lines);
        const result = h('p', { class: 'w-jwt-tresult', hidden: true }, h('strong', { text: `Response: ${r.status}` }), ` · ${r.detail}`);
        const show = (i) => {
          lines.forEach((ln, k) => {
            ln.hidden = i < 0 || k > i;
            ln.classList.toggle('on', k === i);
          });
          result.hidden = i < r.steps.length - 1;
        };
        stepper = ctx.stepper({ label: `Trace of ${ep.method} ${ep.path}`, intervalMs: 1700, onReset: () => show(-1), steps: r.steps.map((s, i) => ({ title: s.title, explain: s.text, run: () => show(i) })) });
        traceBox.replaceChildren(h('p', { class: 'small muted', text: `${ep.method} ${ep.path} on ${ep.svc}, ${CONFIG[config].label.toLowerCase()}. Play, Step or the right arrow key moves on; R resets.` }), stepper, panel, result);
        show(-1);
      }
      traceSel.addEventListener('change', buildTrace);
      checkBtn.addEventListener('click', check);

      el.append(
        h('aside', { class: 'callout callout-warn w-jwt-warn', role: 'note' }, h('p', { class: 'callout-title', text: 'Never paste a real token' }), h('p', { html: ctx.inline('Anyone who holds a bearer token can use it until it expires. This page decodes tokens with base64url only: it **does not verify signatures**, it stores nothing you paste and it sends nothing anywhere. Use the sample tokens, or test tokens from the lab\'s local realm.') })),
        h('section', { class: 'w-jwt-setup', 'aria-labelledby': `${uid}-s1` }, h('h4', { id: `${uid}-s1`, text: '1. Choose and edit a token' }), h('div', { class: 'field w-jwt-src' }, h('label', { for: `${uid}-src`, text: 'Token' }), sourceSel), editor, pasteBox, h('h5', { class: 'w-jwt-sub', text: 'Encoded' }), encoded, decodedBox),
        h('section', { class: 'w-jwt-cfg', 'aria-labelledby': `${uid}-s2` }, h('h4', { id: `${uid}-s2`, text: '2. Choose the security configuration' }), h('p', { class: 'w-jwt-label', id: `${uid}-cfg`, text: 'Configuration' }), configSeg, configInfo),
        h('section', { class: 'w-jwt-predict', 'aria-labelledby': `${uid}-s3` }, h('h4', { id: `${uid}-s3`, text: '3. Predict each status, then check' }), h('p', { class: 'small muted', html: ctx.inline(`Every request carries this token in \`Authorization: Bearer\`. The decoder's clock is this page's clock, with Spring Security's 60 s of skew.`) }), list, h('div', { class: 'btn-row' }, checkBtn), feedback),
        traceSection,
        h('p', { class: 'small muted w-jwt-meta', text: 'Rules matched to labs/m08-security: issuer http://localhost:8180/realms/rasoi-rush, users ananya, rohan and meera, the catalogue:write scope, issuer, audience and expiry checks, ownership on orders. Model and sources: research/models/jwt-tester.md.' }),
      );
      drawEditor();
      drawToken();
      drawConfig();
      drawEndpoints();
      return {
        destroy() {
          if (stepper) stepper.destroy();
          pasted = null;
          textarea.value = '';
        },
      };
    },
  });
}
