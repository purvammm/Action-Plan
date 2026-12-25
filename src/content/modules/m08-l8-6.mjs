// Lesson 8.6 · Browser-facing security
export default {
  id: 'l8-6',
  num: '8.6',
  title: 'Browser-facing security',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l8-4', 'l8-5'],
  simple:
    'A browser attaches cookies to requests by itself, and it hides responses from other sites unless the server allows it. Those two habits explain this lesson: cookie-based sessions need CSRF protection and careful cookie flags, and calls from a web app to another origin need CORS headers that the server sends after a preflight check. Keeping tokens on the server, with only a session cookie in the browser, and asking staff for a second factor close most of the remaining gaps.',
  analogy: {
    text:
      'Think of the browser as the watchman of Ananya\'s housing society in Baner. Whenever she sends a request to a shop where she has an account, he shows her resident card without asking her, so a forged order slipped to him by a scam site also carries her card; that is why the shop asks for a one-time slip handed out at its own counter. He also refuses to carry a reply from the order office back to a page from another shop unless the office has posted a notice naming that shop. Curl has no watchman: it delivers every reply.',
    limit:
      'The analogy breaks at the preflight: a watchman carries the parcel and only then decides, while for requests with custom headers the browser asks the server first with an `OPTIONS` request and sends nothing else if the answer is no.',
  },
  how: `#### oauth2Login and the backend for frontend

A *backend for frontend* (BFF) is a small server-side application that does the OAuth work for a browser app. \`web-bff\` is a confidential client (\`rasoi-bff\`) built with \`spring-boot-starter-security-oauth2-client\` and \`http.oauth2Login(withDefaults())\`. With \`issuer-uri\` set, Boot reads Keycloak's discovery document at start-up. \`GET /oauth2/authorization/keycloak\` redirects to Keycloak with \`response_type\`, \`client_id\`, \`scope\`, \`state\`, \`redirect_uri\`, \`nonce\`, \`code_challenge\` and \`code_challenge_method=S256\`: Spring Security 7 sends PKCE even for confidential clients, because \`ClientRegistration.ClientSettings\` defaults \`requireProofKey\` to \`true\`. Keycloak redirects back to \`/login/oauth2/code/keycloak\`, the BFF exchanges the code with its secret, keeps the tokens on the server and issues a new session ID. Boot's default store is an \`InMemoryOAuth2AuthorizedClientService\` keyed by user and registration (the recorded \`/api/me\` names it); with more than one instance, switch to \`JdbcOAuth2AuthorizedClientService\` or keep them in a shared session. The browser only ever holds \`JSESSIONID\`. RFC 10017 (*OAuth 2.0 for Browser-Based Applications*, August 2026) ranks this pattern the safest, because injected JavaScript finds no token to steal.

{{diagram:l8-6-bff}}

#### Cookie flags

| Attribute | Effect | In the run |
|---|---|---|
| \`HttpOnly\` | scripts cannot read the cookie | set (Tomcat's default for the session cookie) |
| \`Secure\` | sent over HTTPS only (and \`http://localhost\`) | \`server.servlet.session.cookie.secure=true\` |
| \`SameSite=Lax\` | not sent on cross-site \`POST\`, \`fetch\` or iframes; sent on top-level links | \`server.servlet.session.cookie.same-site=lax\` |
| \`SameSite=Strict\` | never sent from another site, even on a link | breaks arriving from a payment page |
| \`SameSite=None\` | always sent; requires \`Secure\` | only for real cross-site embedding |
| \`__Host-\` name prefix | browser enforces \`Secure\`, \`Path=/\` and no \`Domain\` | \`server.servlet.session.cookie.name=__Host-RRSESSION\` |

#### When CSRF matters

Cross-site request forgery (CSRF) is a page on another site making the browser send a state-changing request to yours. It needs two things: a credential the browser attaches automatically (a cookie, HTTP Basic, a client certificate), and a request the attacker can construct. \`SameSite=Lax\` blocks most cross-site \`POST\`s, but not requests from a compromised sibling such as \`blog.rasoirush.in\` (same site), not \`GET\`s that change state, and not older browsers, so keep tokens. Spring Security checks a CSRF token on every \`POST\`, \`PUT\`, \`PATCH\` and \`DELETE\` by default, stored in the session (\`HttpSessionCsrfTokenRepository\`, header \`X-CSRF-TOKEN\` or parameter \`_csrf\`) and masked against BREACH by \`XorCsrfTokenRequestAttributeHandler\`. For single-page apps, \`csrf.spa()\` (Spring Security 7) switches to a readable \`XSRF-TOKEN\` cookie that the app copies into an \`X-XSRF-TOKEN\` header. In the run, the \`POST\` without the header got 403 and the one with it got 200, and the token was cleared and reissued at login.

APIs authenticated only by bearer tokens have nothing for a forged request to ride on: no browser adds an \`Authorization\` header on its own. That is why resource servers turn CSRF off, and why \`oauth2ResourceServer\` already exempts requests that carry a bearer token. Disabling CSRF is wrong the moment a cookie or Basic authentication can authenticate the same endpoint.

#### CORS and the preflight

The *same-origin policy* lets a page read responses only from its own origin (scheme, host and port: \`http://localhost:5173\` and \`http://localhost:8083\` differ). *Cross-origin resource sharing* (CORS) lets a server relax it. The browser adds \`Origin\` to cross-origin requests and hands the response to JavaScript only if \`Access-Control-Allow-Origin\` matches. A request with an \`Authorization\` header, a JSON content type or a method such as \`PATCH\` is first *preflighted*: an \`OPTIONS\` request with \`Access-Control-Request-Method\` and \`Access-Control-Request-Headers\`, no credentials, and an answer the browser caches for \`Access-Control-Max-Age\`.

{{diagram:l8-6-preflight}}

Curl works because curl is not a browser: it sends no \`Origin\`, no preflight, and enforces nothing. CORS protects users' browsers, not your API; it is not access control. Because a preflight carries no token, Spring Security must answer it before authentication. Spring Security 7 adds its \`CorsFilter\` automatically when a \`UrlBasedCorsConfigurationSource\` bean exists (or when you call \`http.cors(...)\`). In the recorded mode A, CORS existed only in Spring MVC's \`addCorsMappings\`, so the preflight hit authentication and got 401, which the browser reports as a CORS error. In mode B the preflight from \`http://localhost:5173\` got 200 with the allow headers and \`Access-Control-Max-Age: 1800\`, \`https://evil.example\` got 403, and even the 401 for a missing token carried \`Access-Control-Allow-Origin\`, so the app can read it and send Ananya to the login page. Never combine \`allowCredentials(true)\` with a wildcard origin.

#### Security headers

The recorded responses carried Spring Security's defaults: \`X-Content-Type-Options: nosniff\`, \`X-XSS-Protection: 0\` (switches off an obsolete browser filter), \`Cache-Control: no-cache, no-store, max-age=0, must-revalidate\` with \`Pragma\` and \`Expires: 0\`, and \`X-Frame-Options: DENY\`. Over HTTPS, \`Strict-Transport-Security: max-age=31536000\` is added. Add a Content Security Policy yourself: \`headers(h -> h.contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'self'; frame-ancestors 'none'")))\`.

#### MFA and passkeys in Spring Security 7

Every authentication mechanism now adds a *factor authority*: \`FACTOR_PASSWORD\`, \`FACTOR_OTT\` (one-time token), \`FACTOR_WEBAUTHN\`, \`FACTOR_BEARER\` and others. \`@EnableMultiFactorAuthentication(authorities = {...})\` requires factors on every rule; with \`authorities = {}\` you apply them per rule through \`AuthorizationManagerFactories.multiFactor().requireFactors(PASSWORD_AUTHORITY, OTT_AUTHORITY).build()\`, as the support console does for \`/admin/refunds/**\`. A user missing a factor is redirected to \`/login?factor.type=ott&factor.reason=missing\`. \`oneTimeTokenLogin()\` generates the code (\`InMemoryOneTimeTokenService\`: a UUID, valid five minutes, usable once), and your \`OneTimeTokenGenerationSuccessHandler\` delivers it. The second sign-in merges its factor into the existing authentication.

Passkeys use WebAuthn: the browser creates a key pair bound to the site's relying-party ID, so a phishing domain cannot use it. They need the separate \`spring-security-webauthn\` module and a configuration such as \`http.webAuthn(w -> w.rpName("Rasoi Rush").rpId("rasoirush.in").allowedOrigins("https://rasoirush.in"))\`, which serves \`POST /webauthn/register/options\`, \`/webauthn/register\` and \`POST /login/webauthn\`. With \`when = MultiFactorCondition.WEBAUTHN_REGISTERED\` (7.1), MFA applies only to users who have registered a passkey.`,
  diagrams: [
    {
      id: 'l8-6-bff',
      type: 'flow',
      title: 'Backend for frontend: tokens stay on the server',
      desc:
        'Ananya\'s browser loads the shop and talks only to web-bff, sending an HttpOnly session cookie and a CSRF header. web-bff runs oauth2Login against Keycloak as a confidential client with PKCE, keeps the access and refresh tokens in a server-side store of authorised clients, and calls order-service with a bearer access token whose audience is order-service. The browser never receives a token.',
      cols: 2,
      rows: 3,
      cellW: 220,
      nodes: [
        { id: 'browser', label: 'Ananya\'s browser', sub: 'JSESSIONID, XSRF-TOKEN', kind: 'actor', at: [0, 0] },
        { id: 'kc', label: 'Keycloak', sub: 'rasoi-rush realm', kind: 'external', at: [1, 0] },
        { id: 'bff', label: 'web-bff', sub: 'oauth2Login, csrf.spa()', kind: 'service', at: [0, 1] },
        { id: 'order', label: 'order-service', sub: 'resource server', kind: 'service', at: [0, 2] },
        { id: 'session', label: 'Token store', sub: 'authorised clients', kind: 'store', at: [1, 2] },
      ],
      edges: [
        { from: 'browser', to: 'bff', label: 'cookie + X-XSRF-TOKEN', style: 'call' },
        { from: 'bff', to: 'kc', label: 'code + verifier + secret', style: 'call', dx: 72 },
        { from: 'bff', to: 'order', label: 'Bearer access token', style: 'call' },
        { from: 'bff', to: 'session', label: 'tokens per user', style: 'call', dx: 44 },
      ],
      groups: [{ label: 'Rasoi Rush', from: [0, 1], to: [1, 2] }],
    },
    {
      id: 'l8-6-preflight',
      type: 'sequence',
      title: 'A CORS preflight, then the real request',
      desc:
        'The shop page at http://localhost:5173 wants to call GET /orders/mine on order-service at port 8083 with an Authorization header. The browser first sends OPTIONS /orders/mine with Origin, Access-Control-Request-Method and Access-Control-Request-Headers, and no token. Spring Security\'s CorsFilter answers 200 with Access-Control-Allow-Origin, Allow-Methods, Allow-Headers and Max-Age 1800, before any authentication. The browser then sends the GET with the token and Origin; the response carries Access-Control-Allow-Origin, so the browser gives it to the page. If the preflight had returned 401, the browser would stop and report a CORS error; curl never sends the preflight at all.',
      actors: [
        { id: 'page', label: 'Page at :5173', kind: 'actor' },
        { id: 'browser', label: 'Browser', kind: 'box' },
        { id: 'api', label: 'order-service :8083', kind: 'service' },
      ],
      steps: [
        { from: 'page', to: 'browser', label: 'fetch with Authorization' },
        { from: 'browser', to: 'api', label: 'OPTIONS preflight, no token' },
        { note: 'CorsFilter answers first', over: ['api'] },
        { from: 'api', to: 'browser', label: '200 Allow-* headers', style: 'reply' },
        { from: 'browser', to: 'api', label: 'GET + Bearer token' },
        { from: 'api', to: 'browser', label: '200 + Allow-Origin', style: 'reply' },
        { from: 'browser', to: 'page', label: 'response readable', style: 'reply' },
      ],
    },
  ],
  example: {
    intro:
      'Three runs, all driven with curl playing the browser. The first is the backend for frontend: a real Keycloak 26.8.4, `oauth2Login`, the session cookie, `csrf.spa()` and the default headers. The second sends the requests a browser would send for a cross-origin call, against two CORS set-ups. The third is the support console, where refunds need a password and a one-time code.',
    tabs: [
      { label: 'BFF: oauth2Login, cookies, CSRF', example: 'm08/l8-6/bff-session' },
      { label: 'CORS preflight', example: 'm08/l8-6/cors-preflight' },
      { label: 'MFA with a one-time code', example: 'm08/l8-6/mfa-ott' },
    ],
    after:
      'In the BFF run, the authorisation request already carries `code_challenge` and `code_challenge_method=S256` although `rasoi-bff` has a secret, the session cookie arrives with `Secure; HttpOnly; SameSite=Lax`, and the only things the browser learns about tokens are their audience and the server-side class that keeps them (`InMemoryOAuth2AuthorizedClientService`). In the CORS run, the same token works from curl in mode A while the preflight fails with 401; in mode B every response carries `Vary: Origin` so caches keep per-origin copies, and a request from `https://evil.example` is refused even with a valid token. In the MFA run, Kavya\'s password gives her `FACTOR_PASSWORD` and `ROLE_STAFF`, which is enough for `/me` but not for refunds; after the code, her authorities include `FACTOR_OTT`, and reusing the same code fails because it was consumed.',
  },
  tryIt: [
    {
      id: 'l8-6-t1',
      type: 'predict',
      prompt:
        'The partner dashboard at `http://localhost:5173` calls `GET http://localhost:8083/orders/mine` with an `Authorization` header. The browser console says "Response to preflight request doesn\'t pass access control check". The same call works from curl. CORS is declared only in a `WebMvcConfigurer`. What is happening?',
      options: [
        { text: 'The `OPTIONS` preflight carries no token, reaches Spring Security\'s authentication first and gets 401, so the browser never sends the `GET`', correct: true, why: 'Right, that is recorded mode A. Publish a `UrlBasedCorsConfigurationSource` bean (or call `http.cors(...)`) so `CorsFilter` answers preflights before authentication.' },
        { text: 'The token is invalid in the browser but valid in curl', correct: false, why: 'Tokens are not browser-specific; the preflight never even carried one.' },
        { text: 'Curl ignores TLS errors that the browser enforces', correct: false, why: 'The URL is plain HTTP on localhost; CORS is about origins and preflights, not certificates.' },
        { text: 'The server must add `Access-Control-Allow-Origin: *` to every response', correct: false, why: 'A wildcard would not fix the 401 on the preflight, and it is the wrong default for an API that reads personal data.' },
      ],
    },
    {
      id: 'l8-6-t2',
      type: 'match',
      prompt: 'Match each cookie attribute to what it changes.',
      pairs: [
        { left: '`HttpOnly`', right: 'JavaScript on the page cannot read the cookie' },
        { left: '`Secure`', right: 'The cookie is sent over HTTPS only (and to localhost)' },
        { left: '`SameSite=Lax`', right: 'Not sent on cross-site POSTs, fetches or iframes; sent on top-level links' },
        { left: '`SameSite=None`', right: 'Sent on every cross-site request; requires Secure' },
        { left: '`__Host-` prefix', right: 'The browser insists on Secure, Path=/ and no Domain attribute' },
      ],
      why: '`HttpOnly` limits damage from script injection, `Secure` from network attackers, `SameSite` from cross-site requests, and the `__Host-` prefix from sibling subdomains setting or overriding your cookie. A BFF session cookie normally has all of `HttpOnly`, `Secure`, `SameSite=Lax` and the prefix.',
    },
    {
      id: 'l8-6-t3',
      type: 'fixbug',
      prompt:
        'The web shop\'s BFF keeps a session cookie for Ananya. A security review flags one line as a CSRF hole. Click it.',
      code: `@Bean
SecurityFilterChain bff(HttpSecurity http) {
    http.authorizeHttpRequests(auth -> auth.anyRequest().authenticated())
        .oauth2Login(withDefaults())
        .csrf(csrf -> csrf.disable())          // "it is a JSON API"
        .sessionManagement(s -> s.sessionFixation(f -> f.changeSessionId()));
    return http.build();
}`,
      bugLines: [5],
      fix: 'Use `.csrf(csrf -> csrf.spa())` and send the `XSRF-TOKEN` cookie value back in an `X-XSRF-TOKEN` header from the app. The BFF authenticates with a cookie, so a forged cross-site `POST` would carry Ananya\'s session.',
      why: 'Whether CSRF matters depends on how the request is authenticated, not on the body format. JSON over a cookie session is still forgeable; only bearer-token APIs can safely switch it off.',
    },
  ],
  mistakes: [
    {
      mistake: 'Disabling CSRF on a cookie-based application because the endpoints speak JSON.',
      fix: 'Keep CSRF on wherever a cookie or HTTP Basic authenticates. Use `csrf.spa()` for single-page apps; disable it only on chains that accept bearer tokens and nothing else.',
    },
    {
      mistake: 'Declaring CORS only with `@CrossOrigin` or `addCorsMappings` in a secured application.',
      fix: 'Publish a `UrlBasedCorsConfigurationSource` bean so Spring Security adds `CorsFilter` before authentication, and test the preflight with curl and `-X OPTIONS -H "Origin: ..."` as the example does.',
    },
    {
      mistake: 'Trying to fix a CORS error with `allowedOriginPatterns("*")` plus `allowCredentials(true)`.',
      fix: 'That trusts every website with your users\' cookies. List exact origins per environment, and remove localhost origins from production configuration.',
    },
    {
      mistake: 'Treating CORS as access control.',
      fix: 'CORS only tells browsers which pages may read responses; curl, scripts and servers ignore it. Authentication, authorisation and ownership checks still decide who gets data.',
    },
    {
      mistake: 'Keeping access or refresh tokens in `localStorage`.',
      fix: 'Any injected script can read `localStorage`. Use a backend for frontend with an `HttpOnly` session cookie, or at least keep short-lived tokens in memory only.',
    },
    {
      mistake: 'Losing the `Secure` flag in production because TLS ends at a load balancer and the application sees plain HTTP.',
      fix: 'Set `server.servlet.session.cookie.secure=true` explicitly and configure `server.forward-headers-strategy` so the application knows the original request was HTTPS.',
    },
  ],
  production:
    'A BFF holds state: the HTTP session and the authorised clients (the tokens). With more than one instance both must be shared, or a user who lands on another pod is signed out: Spring Session with Redis (lesson 7.4) for sessions and `JdbcOAuth2AuthorizedClientService` (or a session-backed `HttpSessionOAuth2AuthorizedClientRepository`) for tokens, with the session timeout aligned to the refresh token\'s lifetime so users are not signed out early. Logging out must end the Keycloak session too, or the next login is silent; `OidcClientInitiatedLogoutSuccessHandler` sends the user to Keycloak\'s end-session endpoint. Roll out a Content Security Policy in report-only mode first, read the reports for a week, then enforce it; a strict policy is the strongest defence against the script injection that would otherwise abuse the session. Keep CORS configuration per environment and alarm on 403 spikes after a front-end release: a new header that the allow list does not include, or a missing `X-XSRF-TOKEN`, shows up as a wave of 403s within minutes. For staff tools such as the refund console, require a second factor and keep a recovery path (support-verified reset) that is itself audited. Passkeys reduce phishing and password resets, but plan for users with several devices and keep a fallback factor until most staff have registered one.',
  deeper:
    'Browsers send `Sec-Fetch-Site` (`same-origin`, `same-site`, `cross-site`) on every request, which gives a second, cheap CSRF signal: refusing cross-site, state-changing requests at the edge catches what a missing token check would miss. Chrome treats cookies without a `SameSite` attribute as `Lax`, with a short window after the cookie is set in which top-level cross-site `POST`s still carry it, one more reason to set the attribute explicitly. The CSRF token defends against BREACH (compression side channels) by XOR-masking it with a random value on each response, which is why the value in the page changes while the stored token does not. Spring Security\'s one-time token login is a sign-in link or code that the server generates; it is not a TOTP authenticator app, for which you would add a library and a custom `AuthenticationProvider` whose result carries a factor authority of your own, such as `FACTOR_TOTP`. WebAuthn binds each credential to the relying-party ID and checks the page origin inside the signed client data, which is what makes passkeys phishing-resistant rather than merely "another password".',
  interview: {
    answer:
      'CSRF matters whenever the browser attaches the credential by itself, which means session cookies or Basic auth: another site can make the browser send a POST that carries the user\'s cookie. So the BFF keeps CSRF on, with csrf.spa and SameSite cookies. A JWT API authenticated only by the Authorization header has nothing to forge, because no browser adds that header on its own, so CSRF is off there. CORS is the other browser rule. Curl works because it sends no Origin, does no preflight and enforces nothing. The browser sends an OPTIONS preflight without the token, and if Spring Security answers it with a 401 before the CORS filter, the browser blocks the call. The fix is a CorsConfigurationSource bean, so CORS runs before authentication.',
    followUps: [
      {
        q: 'If the session cookie is `SameSite=Lax`, do you still need CSRF tokens?',
        a: 'Yes, as defence in depth. Lax does not stop requests from a compromised sibling subdomain, state-changing GETs or older browsers, and the token costs almost nothing in Spring Security.',
      },
      {
        q: 'How do you debug a CORS error that only happens in the browser?',
        a: 'Look at the preflight in the network tab, then replay it with curl: `-X OPTIONS` with `Origin` and `Access-Control-Request-*` headers. A 401 or 403 means security answered first, a 200 without `Access-Control-Allow-Origin` means the origin, method or header is not in the allow list.',
      },
    ],
  },
  recall: {
    line: 'Cookies are sent automatically, so cookie sessions need CSRF tokens and HttpOnly, Secure, SameSite flags; bearer APIs do not. CORS is the browser asking permission with a token-less preflight, so CorsFilter must answer before authentication; curl skips it all.',
    cards: [
      { front: 'When does an endpoint need CSRF protection?', back: 'When a credential the browser attaches automatically (a session cookie, HTTP Basic, a client certificate) authenticates a state-changing request. Bearer-token-only APIs do not need it.' },
      { front: 'Why does a call work in curl but fail CORS in the browser?', back: 'Curl sends no `Origin` and no preflight and enforces nothing. The browser preflights with `OPTIONS` and no token; if security answers 401 or the allow headers are missing, it blocks the call.' },
      { front: 'What does `csrf.spa()` configure in Spring Security 7?', back: 'A `CookieCsrfTokenRepository` with a readable `XSRF-TOKEN` cookie and a request handler that accepts the token from the `X-XSRF-TOKEN` header, for single-page apps.' },
      { front: 'How do you require a one-time code only for refunds in Spring Security 7?', back: '`@EnableMultiFactorAuthentication(authorities = {})`, then `.requestMatchers("/admin/refunds/**").access(mfa.hasRole("STAFF"))` with `mfa = AuthorizationManagerFactories.multiFactor().requireFactors(PASSWORD_AUTHORITY, OTT_AUTHORITY).build()`, plus `oneTimeTokenLogin()`.' },
    ],
  },
  quick: [
    {
      id: 'l8-6-q1',
      type: 'single',
      prompt: 'Which header must a response carry for the browser to let a page from `http://localhost:5173` read it?',
      options: [
        { text: '`Access-Control-Allow-Origin: http://localhost:5173`', correct: true, why: 'The browser compares it with the page\'s origin; the recorded mode-B responses carried exactly this.' },
        { text: '`Origin: http://localhost:5173`', correct: false, why: '`Origin` is a request header that the browser adds.' },
        { text: '`Vary: Origin`', correct: false, why: '`Vary` tells caches to keep a copy per origin; it does not grant access.' },
      ],
    },
    {
      id: 'l8-6-q2',
      type: 'multi',
      prompt: 'Which cross-origin requests from a page are preflighted by the browser? Select all that apply.',
      options: [
        { text: '`GET` with an `Authorization` header', correct: true, why: '`Authorization` is not a CORS-safelisted header.' },
        { text: '`POST` with `Content-Type: application/json`', correct: true, why: 'Only form and plain-text content types skip the preflight.' },
        { text: '`PATCH` with any body', correct: true, why: '`PATCH` is not a simple method.' },
        { text: 'A plain `GET` with no custom headers', correct: false, why: 'A simple request is sent directly; the browser only checks the response headers.' },
      ],
    },
    {
      id: 'l8-6-q3',
      type: 'short',
      prompt: 'Which Spring Boot property sets the session cookie to `SameSite=Lax`? Give the property name.',
      accept: ['server.servlet.session.cookie.same-site', '/^server\\.servlet\\.session\\.cookie\\.same-?site(\\s*[=:]\\s*lax)?$/i'],
      answer: '`server.servlet.session.cookie.same-site=lax`',
      why: 'The recorded BFF used it together with `http-only=true` and `secure=true`, and the `Set-Cookie` header showed `Secure; HttpOnly; SameSite=Lax`.',
    },
  ],
  refs: [
    { title: 'Spring Security reference: Cross Site Request Forgery', url: 'https://docs.spring.io/spring-security/reference/servlet/exploits/csrf.html' },
    { title: 'Spring Security reference: CORS', url: 'https://docs.spring.io/spring-security/reference/servlet/integrations/cors.html' },
    { title: 'Spring Security reference: Multi-Factor Authentication', url: 'https://docs.spring.io/spring-security/reference/servlet/authentication/mfa.html' },
  ],
};
