// Request path tracer (lesson 4.2). The learner injects one fault into a stock-adjustment request,
// predicts the status and the stage where the request stops, then replays the stages the real
// request passed in catalogue-service (Spring Boot 4.2.1: Spring MVC, a Spring Security JWT
// resource server, API versioning, the M04 lab's problem details) and reads the real response.
// Recorded by research/recorders/request-tracer/record.sh.
{
  const ID = 'request-tracer';

  const FAULTS = [
    { group: 'No fault', items: [['ok', 'None: the good request']] },
    { group: 'The token', items: [['no-token', 'No Authorization header'], ['expired-token', 'An expired token'], ['wrong-audience', 'A token issued for order-service'], ['read-only-token', 'A token without the catalogue:write scope']] },
    { group: 'Finding the handler', items: [['unknown-version', 'API-Version: 3.0 (not supported)'], ['version-2', 'API-Version: 2.0'], ['wrong-method', 'DELETE instead of POST'], ['path-typo', 'A typo in the path: /product/…'], ['wrong-content-type', 'Content-Type: text/plain'], ['not-acceptable', 'Accept: application/xml']] },
    { group: 'The body', items: [['malformed-json', 'Malformed JSON: no closing brace'], ['missing-int', 'No delta field (an int in the record)'], ['trailing-text', 'Text after the JSON object'], ['unknown-field', 'An extra field: "pricePaise": 100']] },
    { group: 'Validation and the controller', items: [['blank-reason', 'A blank reason (@NotBlank)'], ['unknown-sku', 'An unknown SKU: RR-SKU-9999'], ['below-zero', 'delta -100 with 40 units on hand']] },
  ];
  const STATUSES = [200, 400, 401, 403, 404, 405, 406, 415, 422, 500];
  const STOPS = [
    ['security', 'Servlet filters and the security chain'],
    ['mapping', 'DispatcherServlet\'s handler mapping'],
    ['read', 'Reading the body (message converter)'],
    ['validate', 'Bean Validation'],
    ['handler', 'The handler (controller or static resources)'],
    ['none', 'Nowhere: the controller\'s answer is written'],
  ];
  const LAYERS = [
    ['tomcat', 'Tomcat connector', 'a thread per request'],
    ['filter', 'Servlet filters', 'TraceFilter, ordered before security'],
    ['security', 'Spring Security filter chain', 'bearer token, then authorisation rules'],
    ['dispatcher', 'DispatcherServlet', 'one servlet for every request'],
    ['mapping', 'Handler mapping', 'path, method, consumes, produces, API version'],
    ['interceptor', 'Interceptors', 'preHandle, afterCompletion'],
    ['read', 'Argument resolvers and converters', '@RequestBody read by Jackson 3'],
    ['validate', 'Bean Validation', '@Valid on the body'],
    ['controller', 'Controller method', 'StockController.adjust'],
    ['write', 'Return value and converter', 'JSON or a problem detail'],
    ['resolvers', 'Exception resolvers', 'ApiErrors, then framework defaults'],
  ];
  const STOP_LAYER = { security: 'security', mapping: 'mapping', read: 'read', validate: 'validate', handler: 'controller' };

  // Why each recorded request ended as it did (shown in the feedback and the last step).
  const WHY = {
    ok: 'Every stage passed, and the converter wrote the controller\'s `StockLevel` as JSON: `200 OK` with the new stock level.',
    'no-token': 'Without a token Spring Security answers by itself: `401` with `WWW-Authenticate: Bearer` and an empty body. Spring Security 7 adds `resource_metadata`, the URL of the protected-resource metadata of RFC 9728. No Spring MVC code ran.',
    'expired-token': 'An expired token is not a credential: `BearerTokenAuthenticationFilter` answers `401` with `error="invalid_token"` and the reason in `error_description`.',
    'wrong-audience': 'The token was issued for `order-service`, so the audience check fails: `401 invalid_token`. Without the `aud` check, any token of the realm would be accepted here.',
    'read-only-token': 'The caller is known but not allowed to adjust stock: `403` with `error="insufficient_scope"`. Authenticated but not allowed is 403, not 401.',
    'unknown-version': 'The header says 3.0, but `spring.mvc.apiversion.supported` lists only 1.0 and 2.0. Version validation runs while the handler mappings look for a handler, so the request ends there with `400` and Framework 7\'s message.',
    'version-2': '2.0 is supported and the mapping `version = "1.0+"` is a baseline that serves every later version, so the request succeeds like 1.0.',
    'wrong-method': 'The path matches `StockController.adjust`, but only for POST, so `RequestMappingHandlerMapping` raises `405` and the `Allow` header lists the method that works.',
    'path-typo': 'No controller method matches `/product/…`, so `SimpleUrlHandlerMapping` hands the request to the static-resource handler, which finds no file: `404` from the framework, not from the catalogue.',
    'wrong-content-type': 'The mapping declares `consumes = application/json`; a `text/plain` body does not match, so the answer is `415` with an `Accept` header naming what would.',
    'not-acceptable': 'The mapping produces only `application/json` and the client accepts only `application/xml`: `406`. The problem detail itself is still written as `application/problem+json`.',
    'malformed-json': 'Jackson 3 could not parse the body because the closing brace is missing. `HttpMessageNotReadableException` becomes `400` with a generic detail; the parser\'s message stays in the server.',
    'missing-int': 'Jackson 3 refuses to turn a missing `int` into 0 (`FAIL_ON_NULL_FOR_PRIMITIVES` is on), so reading fails before validation and the controller never runs: `400`. Boot 3 with Jackson 2 would have adjusted the stock by 0.',
    'trailing-text': 'Jackson 3 rejects anything after the JSON value (`FAIL_ON_TRAILING_TOKENS` is on), so `{...} xyz` is a `400`.',
    'unknown-field': 'Jackson 3 ignores properties the record does not have (`FAIL_ON_UNKNOWN_PROPERTIES` is off), so the request succeeds and `pricePaise` is dropped. This is why a record per direction is safe and an entity is not.',
    'blank-reason': 'The body was read, then Bean Validation found `reason` blank, so the controller never ran. `ApiErrors` answers with the catalogue\'s `validation-failed` type and a JSON Pointer per invalid field.',
    'unknown-sku': 'The request was valid, so the controller ran and threw `ProductNotFoundException`. `ApiErrors.productNotFound` maps it to the catalogue\'s `product-not-found` type: `404`.',
    'below-zero': 'A well-formed request that breaks a business rule: the controller throws, and `ApiErrors` answers `422` with the catalogue\'s `insufficient-stock` type (lesson 4.1).',
  };

  function stopOf(trace) {
    const stages = trace.map((t) => t[0]);
    const texts = trace.map((t) => t[1]);
    if (texts.some((t) => /EntryPoint|AccessDeniedHandler/.test(t))) return 'security';
    if (!stages.includes('resolvers')) return 'none';
    if (!stages.includes('mapping')) return 'mapping';
    if (!stages.includes('read')) return texts.some((t) => /ResourceHttpRequestHandler/.test(t)) ? 'handler' : 'read';
    const v = trace.find((t) => t[0] === 'validate');
    if (v && !/no violations/.test(v[1])) return 'validate';
    return stages.includes('controller') ? 'handler' : 'read';
  }

  // A plain-words explanation for one recorded trace event.
  function explain(stage, text, sc) {
    const req = sc.request;
    if (stage === 'filter') return /in:/.test(text) ? 'A servlet filter ordered before Spring Security sees the request first. Filters wrap everything that follows, so they see every request, rejected ones included.' : `The response passes back out through the same filter with status ${sc.response.status}.`;
    if (stage === 'security') {
      if (/valid JWT/.test(text)) return '`BearerTokenAuthenticationFilter` read the `Authorization` header and validated the JWT: signature, `exp`, `iss` and `aud`. Each scope became a `SCOPE_` authority; `FACTOR_BEARER` is the factor authority Spring Security 7 adds to record how the caller authenticated.';
      if (/no bearer token/.test(text)) return 'There is no `Authorization` header, so the filter lets the request continue without authentication.';
      if (/EntryPoint/.test(text)) return /InvalidBearerToken/.test(text) ? 'The JWT failed validation, so `BearerTokenAuthenticationFilter` called the entry point at once. The request never reaches `DispatcherServlet`.' : '`AuthorizationFilter` refused the anonymous request, and `ExceptionTranslationFilter` called the entry point, which answers `401`. The request never reaches `DispatcherServlet`.';
      if (/AccessDeniedHandler/.test(text)) return 'The token is valid but has no `SCOPE_catalogue:write`, so `AuthorizationFilter` refused the request and `BearerTokenAccessDeniedHandler` answered `403`.';
      if (/access granted/.test(text)) return req.method === 'POST' && /^\/products\/[^/]+\/stock-adjustments$/.test(req.path) ? '`AuthorizationFilter` checked the rule for `POST /products/*/stock-adjustments`, `hasAuthority("SCOPE_catalogue:write")`, and let the request through.' : 'No specific rule matches this method or path, so the last rule, `anyRequest().authenticated()`, applies: a valid token is enough.';
    }
    if (stage === 'dispatcher') return 'The request leaves the filter chain. `DispatcherServlet` asks its handler mappings, in order, for a handler (the first one asked is the recorder\'s own, which only reports).';
    if (stage === 'mapping') return /ResourceHttpRequestHandler/.test(text) ? 'No controller method matches this path, so the request falls through to `SimpleUrlHandlerMapping`, which maps `/**` to static resources.' : '`RequestMappingHandlerMapping` matched the path, the method, `consumes`, `produces` and the API version: the mapping `version = "1.0+"` accepts it.';
    if (stage === 'interceptor') return /preHandle/.test(text) ? '`HandlerInterceptor.preHandle` runs before the handler; returning `false` here would stop the request.' : '`afterCompletion` runs at the end of every request that found a handler, even when it failed.';
    if (stage === 'read') return '`RequestResponseBodyMethodProcessor` picked `JacksonJsonHttpMessageConverter` (Jackson 3) for `application/json` and read the body into the `StockAdjustment` record.' + (sc.id === 'unknown-field' ? ' The extra `pricePaise` field is not in the record, and Jackson 3 ignores it.' : '');
    if (stage === 'validate') return /no violations/.test(text) ? 'Bean Validation checked `@NotBlank` and `@Size` on the record: no violations, so the controller can run.' : 'Bean Validation found a violation, so Spring throws `MethodArgumentNotValidException` and the controller never runs.';
    if (stage === 'controller') return 'The controller method runs with the converted and validated arguments.';
    if (stage === 'write') return /ProblemDetail/.test(text) ? 'The answer is a `ProblemDetail`, written as `application/problem+json` (RFC 9457).' : 'The return value handler hands the record to the converter, which writes it as `application/json`.';
    if (stage === 'resolvers') return /answers/.test(text) ? (/ResponseEntityExceptionHandler/.test(text) ? '`ExceptionHandlerExceptionResolver` found a handler in `ApiErrors`, a `ResponseEntityExceptionHandler`, which turns the framework exception into a problem detail.' : '`ExceptionHandlerExceptionResolver` found an `@ExceptionHandler` method in `ApiErrors` for this exception, which builds a problem detail from the catalogue.') : 'The exception travels up to `DispatcherServlet`, which asks its exception resolvers in order. The first one, the recorder\'s, only reports it.';
    return 'The trace hook at this stage reported the line above.';
  }

  const code = (s) => `<code>${U.esc(s)}</code>`;
  const KEY_HEADERS = ['content-type', 'www-authenticate', 'allow', 'accept', 'content-length'];

  Widgets.register(ID, {
    title: 'Request path tracer',
    source: 'Recorded from a real run: catalogue-service on Spring Boot 4.2.1 (Spring MVC 7.1.1, Spring Security 7.2.1, Tomcat 11.0.30)',
    mount(el, ctx) {
      const { h } = ctx;
      const data = ctx.data;
      if (!data || !Array.isArray(data.scenarios) || !data.scenarios.length) {
        el.append(h('p', { class: 'muted', text: 'The recorded requests are missing from this build, so the tracer cannot start.' }));
        return { destroy() {} };
      }
      const uid = U.uid('rt');
      const byId = new Map(data.scenarios.map((s) => [s.id, s]));
      const good = byId.get('ok') || data.scenarios[0];
      const saved = ctx.load() || {};
      let current = byId.has(saved.fault) ? saved.fault : 'ok';
      let stepper = null;

      // ---- choose the fault
      const select = h('select', { id: `${uid}-fault` }, FAULTS.map((g) => h('optgroup', { label: g.group }, g.items.filter(([id]) => byId.has(id)).map(([id, label]) => h('option', { value: id, text: label, selected: id === current })))));
      const requestBox = h('pre', { class: 'sim-log w-rt-request', tabindex: '0', role: 'region', 'aria-label': 'The request that will be sent' });
      const tokenBox = h('p', { class: 'small w-rt-token' });

      function requestLines(sc) {
        const r = sc.request;
        const lines = [{ k: 'start', text: `${r.method} ${r.path} HTTP/1.1` }];
        for (const [n, v] of r.headers) lines.push({ k: `h:${n.toLowerCase()}`, text: `${n}: ${v}` });
        lines.push({ k: 'blank', text: '' });
        if (r.body != null) lines.push({ k: 'body', text: r.body });
        return lines;
      }
      function drawRequest() {
        const sc = byId.get(current);
        const mine = requestLines(sc);
        const base = new Map(requestLines(good).map((l) => [l.k, l.text]));
        const keys = new Set(mine.map((l) => l.k));
        const out = [];
        for (const l of mine) {
          const changed = l.k !== 'blank' && base.get(l.k) !== l.text;
          out.push(h('div', { class: ['w-rt-line', changed && 'is-changed'] }, l.text || ' ', changed ? h('span', { class: 'w-rt-tag', text: base.has(l.k) ? 'changed' : 'added' }) : null));
        }
        for (const [k, text] of base) {
          if (!keys.has(k) && k !== 'blank') out.push(h('div', { class: 'w-rt-line is-removed' }, h('s', { text }), h('span', { class: 'w-rt-tag', text: 'removed' })));
        }
        requestBox.replaceChildren(...out);
        const auth = sc.request.headers.find(([n]) => n === 'Authorization');
        const kind = auth && (/<(.+) token>/.exec(auth[1]) || [])[1];
        const t = kind && data.tokens?.[kind];
        tokenBox.replaceChildren(...(t ? [h('strong', { text: 'Token claims: ' }), h('span', { text: Object.entries(t).map(([k, v]) => `${k} ${k === 'scope' ? `"${v}"` : v}`).join(' · ') })] : [h('strong', { text: 'Token: ' }), h('span', { text: 'none is sent.' })]));
      }
      select.addEventListener('change', () => {
        current = select.value;
        ctx.save({ fault: current });
        drawRequest();
        clearReveal();
      });

      // ---- predict
      const statusInputs = STATUSES.map((code_) => h('label', { class: 'w-rt-chip' }, h('input', { type: 'radio', name: `${uid}-status`, value: String(code_), on: { change: () => clearReveal() } }), h('span', { text: String(code_) })));
      const stopInputs = STOPS.map(([id, label]) => h('label', { class: 'check w-rt-stop' }, h('input', { type: 'radio', name: `${uid}-stop`, value: id, on: { change: () => clearReveal() } }), h('span', { text: label })));
      const chosen = (list) => list.map((l) => l.querySelector('input')).find((i) => i.checked)?.value ?? null;
      const sendBtn = h('button', { type: 'button', class: 'btn btn-primary' }, ctx.icon('arrow'), 'Send the request');
      const feedback = h('div', { class: 'w-rt-feedback', 'aria-live': 'polite' });

      // ---- reveal: pipeline, stepper and response
      const layerEls = LAYERS.map(([id, label, sub]) => h('li', { class: 'w-rt-layer', 'data-id': id }, h('span', { class: 'w-rt-layer-body' }, h('strong', { text: label }), h('span', { class: 'small muted', text: sub })), h('span', { class: 'w-rt-layer-state' })));
      const pipeline = h('ol', { class: 'w-rt-pipeline', 'aria-label': 'The request path' }, layerEls);
      const traceLog = h('div', { class: 'sim-log w-rt-trace', tabindex: '0', role: 'region', 'aria-label': 'Recorded trace, up to the current step' });
      const response = h('div', { class: 'w-rt-response' });
      const reveal = h('section', { class: 'w-rt-reveal', hidden: true, 'aria-labelledby': `${uid}-rev` }, h('h4', { id: `${uid}-rev`, text: '3. Follow the request through the service' }));

      function clearReveal() {
        feedback.replaceChildren();
        feedback.className = 'w-rt-feedback';
        reveal.hidden = true;
        if (stepper) {
          stepper.destroy();
          stepper.remove();
          stepper = null;
        }
      }

      function drawResponse(sc) {
        const r = sc.response;
        const key = r.headers.filter(([n]) => KEY_HEADERS.includes(n.toLowerCase()));
        const other = r.headers.filter(([n]) => !KEY_HEADERS.includes(n.toLowerCase()));
        let body = r.body || '';
        let lang = 'text';
        try {
          if (body) {
            body = JSON.stringify(JSON.parse(body), null, 2);
            lang = 'json';
          }
        } catch {
          lang = 'text';
        }
        const bodyEl = body
          ? h('div', { class: 'code w-rt-body', 'data-lang': lang }, h('div', { class: 'code-head' }, h('span', { class: 'code-title', text: `Body (${(r.headers.find(([n]) => n.toLowerCase() === 'content-type') || [])[1] || 'no content type'})` })), h('pre', { tabindex: '0' }, h('code', { class: `lang-${lang}`, text: body })))
          : h('p', { class: 'small muted', text: 'Empty body: the security chain answered with headers only.' });
        response.replaceChildren(
          ...[
          h('h4', { text: 'The real response' }),
          h('pre', { class: 'sim-log w-rt-head', tabindex: '0', role: 'region', 'aria-label': 'Status line and key headers' }, h('div', { class: 'w-rt-status', text: `HTTP/1.1 ${r.status} ${r.reason}` }), key.map(([n, v]) => h('div', { text: `${n}: ${v}` }))),
          other.length ? h('details', { class: 'w-rt-more' }, h('summary', { text: `${other.length} more headers (Spring Security's defaults)` }), h('pre', { class: 'sim-log', tabindex: '0' }, other.map(([n, v]) => h('div', { text: `${n}: ${v}` })))) : null,
          bodyEl,
          ].filter(Boolean),
        );
        if (typeof Highlight !== 'undefined') Highlight.apply(response);
      }

      function buildStepper(sc) {
        const stop = stopOf(sc.trace);
        const lines = sc.trace.map(([stage, text]) => h('div', { class: 'w-rt-trace-line', hidden: true }, h('span', { class: 'w-rt-trace-stage', text: stage.padEnd(11) }), text));
        traceLog.replaceChildren(h('div', { class: 'muted w-rt-trace-empty', text: 'The trace fills in as you step.' }), ...lines);
        // upTo: -1 nothing yet, -2 the Tomcat step, 0..n-1 a trace event, n the final answer.
        const visit = (upTo) => {
          const seen = new Set(upTo >= 0 ? ['tomcat', ...sc.trace.slice(0, upTo + 1).map((t) => t[0])] : []);
          const now = upTo === -2 ? 'tomcat' : upTo >= 0 && upTo < sc.trace.length ? sc.trace[upTo][0] : null;
          const done = upTo >= sc.trace.length;
          layerEls.forEach((li) => {
            const id = li.dataset.id;
            const isStop = done && stop !== 'none' && STOP_LAYER[stop] === id;
            const state = isStop ? 'stop' : id === now ? 'current' : seen.has(id) ? 'done' : done ? 'skipped' : '';
            li.className = `w-rt-layer${state ? ` is-${state}` : ''}`;
            if (state === 'current') li.setAttribute('aria-current', 'step');
            else li.removeAttribute('aria-current');
            const label = { done: [ctx.icon('check'), 'passed'], current: ['now'], stop: [ctx.icon('close'), 'stopped here'], skipped: ['not reached'] }[state] || [];
            li.querySelector('.w-rt-layer-state').replaceChildren(...label);
          });
          traceLog.querySelector('.w-rt-trace-empty').hidden = upTo >= 0;
          lines.forEach((ln, k) => {
            ln.hidden = upTo < 0 || k > upTo;
            ln.classList.toggle('on', k === upTo);
          });
          const on = lines[Math.min(upTo, lines.length - 1)];
          if (on && upTo >= 0) {
            const top = on.offsetTop - traceLog.offsetTop;
            if (top < traceLog.scrollTop || top > traceLog.scrollTop + traceLog.clientHeight - 24) traceLog.scrollTop = Math.max(0, top - traceLog.clientHeight / 2);
          }
        };
        const steps = [
          { title: 'Tomcat accepts the request', explainHtml: ctx.inline('Tomcat takes the connection and gives the request a thread from its pool (200 by default). No trace hook runs here.'), run: () => visit(-2) },
          ...sc.trace.map(([stage, text], i) => ({
            title: `${LAYERS.find((l) => l[0] === stage)?.[1] || stage}`,
            explainHtml: `${code(text)} ${ctx.inline(explain(stage, text, sc))}`,
            run: () => visit(i),
          })),
          { title: `The client receives ${sc.response.status} ${sc.response.reason}`, explainHtml: ctx.inline(WHY[sc.id] || ''), run: () => visit(sc.trace.length) },
        ];
        stepper = ctx.stepper({ label: 'Replay of the recorded request', intervalMs: 1500, onReset: () => visit(-1), steps });
        reveal.replaceChildren(reveal.firstChild, h('p', { class: 'small muted', text: 'Step through every stage the real request passed. Play, Step or the right arrow key moves on; R resets.' }), stepper, h('div', { class: 'w-rt-grid' }, pipeline, h('div', { class: 'w-rt-side' }, traceLog, response)));
        visit(-1);
      }

      function send() {
        const status = chosen(statusInputs);
        const stopGuess = chosen(stopInputs);
        if (status === null || stopGuess === null) {
          feedback.className = 'w-rt-feedback warn';
          feedback.replaceChildren(h('p', { text: 'Choose a status and a stage first: commit to a prediction before you see the answer.' }));
          ctx.announce('Choose a status and a stage first.');
          return;
        }
        const sc = byId.get(current);
        const realStop = stopOf(sc.trace);
        const okStatus = +status === sc.response.status;
        const okStop = stopGuess === realStop;
        const stopLabel = (id) => STOPS.find((s) => s[0] === id)?.[1] || id;
        feedback.className = `w-rt-feedback ${okStatus && okStop ? 'ok' : 'bad'}`;
        feedback.replaceChildren(
          h('p', { class: ['w-rt-verdict', okStatus ? 'ok' : 'bad'] }, ctx.icon(okStatus ? 'check' : 'close'), h('span', { html: ctx.inline(`**Status:** ${okStatus ? 'right' : 'not quite'}. You said ${status}; the service answered \`${sc.response.status} ${sc.response.reason}\`.`) })),
          h('p', { class: ['w-rt-verdict', okStop ? 'ok' : 'bad'] }, ctx.icon(okStop ? 'check' : 'close'), h('span', { html: ctx.inline(`**Where it stopped:** ${okStop ? 'right' : 'not quite'}. You said "${stopLabel(stopGuess)}"; it was "${stopLabel(realStop)}".`) })),
          h('p', { html: ctx.inline(WHY[sc.id] || '') }),
        );
        ctx.announce(`${okStatus ? 'Status right' : 'Status not quite'}: ${sc.response.status} ${sc.response.reason}. ${okStop ? 'Stage right' : 'Stage not quite'}.`);
        drawResponse(sc);
        if (stepper) {
          stepper.destroy();
          stepper.remove();
        }
        buildStepper(sc);
        reveal.hidden = false;
      }
      sendBtn.addEventListener('click', send);

      const v = data.meta?.versions || {};
      el.append(
        h('p', { class: 'w-rt-intro', html: ctx.inline('A store operator\'s app sends `POST /products/RR-SKU-0042/stock-adjustments` to `catalogue-service`. Inject one fault, predict the status and where the request stops, then send it. Every answer below was recorded from the real service.') }),
        h('section', { class: 'w-rt-setup', 'aria-labelledby': `${uid}-setup` }, h('h4', { id: `${uid}-setup`, text: '1. Inject a fault' }), h('div', { class: 'field' }, h('label', { for: `${uid}-fault`, text: 'Fault' }), select), requestBox, tokenBox),
        h(
          'section',
          { class: 'w-rt-predict', 'aria-labelledby': `${uid}-pred` },
          h('h4', { id: `${uid}-pred`, text: '2. Predict' }),
          h('fieldset', { class: 'w-rt-fieldset' }, h('legend', { text: 'Which status does the client get?' }), h('div', { class: 'w-rt-chips' }, statusInputs)),
          h('fieldset', { class: 'w-rt-fieldset' }, h('legend', { text: 'Where does the request stop?' }), h('div', { class: 'w-rt-stops' }, stopInputs)),
          h('div', { class: 'btn-row' }, sendBtn),
          feedback,
        ),
        reveal,
        h('p', { class: 'small muted w-rt-meta', text: `${data.scenarios.length} requests recorded ${data.meta?.recordedAt || ''} · Spring Boot ${v.springBoot || '?'} · Spring Framework ${v.springFramework || '?'} · Spring Security ${v.springSecurity || '?'} · Tomcat ${String(v.tomcat || '?').replace(/\.0$/, '')} · ${v.java || 'Java'} · research/recorders/request-tracer` }),
      );
      drawRequest();
      return {
        destroy() {
          if (stepper) stepper.destroy();
        },
      };
    },
  });
}
