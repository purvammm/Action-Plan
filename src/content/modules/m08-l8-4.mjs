// Lesson 8.4 · OAuth 2.1 and OpenID Connect
export default {
  id: 'l8-4',
  num: '8.4',
  title: 'OAuth 2.1 and OpenID Connect',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l8-1'],
  simple:
    'OAuth lets an app act for a user without ever seeing the user\'s password: the user signs in at an identity provider such as Keycloak, which gives the app a short-lived access token for the API. OpenID Connect adds an ID token that tells the app who signed in. Apps used by people take the authorisation code flow with PKCE; services calling other services use client credentials.',
  analogy: {
    text:
      'Checking in at a hotel in Hyderabad: the front desk looks at your Aadhaar card once, then gives you a key card that opens your room and the gym (the scopes) until checkout (the lifetime). The room service staff never see your Aadhaar; they only check the card. PKCE is the torn half of a token slip: when the desk prepares your card, it keeps one half of a slip and gives the card only to the person holding the matching half, so a stranger who overheard your room number cannot collect it.',
    limit:
      'The analogy breaks at revocation: a hotel can deactivate a key card at once, while a JWT access token is checked from its signature alone and keeps working until it expires unless the API asks the issuer each time.',
  },
  how: `#### Four roles and three tokens

In OAuth, the *resource owner* (Ananya) lets a *client* (the \`rasoi-web\` app) call a *resource server* (\`order-service\`) through an *authorisation server* (the Keycloak realm \`rasoi-rush\`). The client never handles her password. It receives tokens, and each has one audience:

| Token | Meant for | Recorded claims | Lifetime in the run |
|---|---|---|---|
| access token | the API: \`aud: order-service\` | \`typ: Bearer\`, \`scope\`, \`azp: rasoi-web\`, \`realm_access.roles\` | 300 s (realm default) |
| ID token (OpenID Connect) | the client: \`aud: rasoi-web\` | \`typ: ID\`, \`nonce\`, \`preferred_username\`, \`name\` | 300 s |
| refresh token | Keycloak only: \`aud\` is the issuer | \`typ: Refresh\` | 1,800 s (SSO session idle) |

Never send the ID token to an API, and never parse the access token in the client: its format belongs to the issuer and the API.

#### OAuth 2.1 is still a draft

OAuth 2.1 was \`draft-ietf-oauth-v2-1-18\` on 11 December 2026, an Internet-Draft that expires in June 2027, not an RFC. It consolidates OAuth 2.0 (RFC 6749 and 6750) with a decade of fixes, most of them already required by the *OAuth 2.0 Security Best Current Practice* (RFC 9700, January 2025): the authorisation code flow uses PKCE for every client, redirect URIs are compared by exact string, the implicit grant and the resource-owner password grant are gone, bearer tokens are never sent in query strings, and refresh tokens for public clients are rotated or sender-constrained. Spring Security 7 removed password-grant support; Keycloak 26.8.4 still lists \`implicit\` and \`password\` in its discovery document, but they stay off for a client unless you enable them.

#### Authorisation code with PKCE

{{diagram:l8-4-pkce}}

1. The app creates a random \`code_verifier\` (43 to 128 characters; 64 in the run) and derives \`code_challenge = BASE64URL(SHA-256(code_verifier))\`, 43 characters.
2. It redirects the browser to \`/realms/rasoi-rush/protocol/openid-connect/auth\` with \`response_type=code\`, \`client_id\`, \`redirect_uri\`, \`scope=openid orders:read\`, \`state\`, \`nonce\`, \`code_challenge\` and \`code_challenge_method=S256\`.
3. Keycloak authenticates Ananya on its own login page and redirects to the registered \`redirect_uri\` with \`code\`, \`state\` and \`iss\` (RFC 9207, which lets the client detect a mix-up between issuers).
4. The app checks \`state\`, then POSTs \`grant_type=authorization_code\`, the \`code\`, the \`redirect_uri\` and the \`code_verifier\` to the token endpoint. A confidential client also authenticates with its secret.
5. Keycloak hashes the verifier, compares it with the stored challenge, and returns the tokens. The app checks the ID token's \`nonce\`.

The code is short-lived (60 seconds by default in Keycloak) and single-use. PKCE binds it to the client instance that started the flow: in the recorded run, the exchange without a verifier failed with \`invalid_grant\` and "PKCE code verifier not specified". \`state\` protects the redirect against cross-site request forgery, and \`nonce\` ties the ID token to this login. PKCE is mandatory for public clients, which cannot keep a secret (single-page apps, mobile apps), and recommended by RFC 9700 for confidential ones; Spring Security 7 sends it by default even for a confidential client (lesson 8.6).

#### Client credentials between services

When \`order-service\` reserves stock, no user is involved. It authenticates as itself at the token endpoint with \`grant_type=client_credentials\` and receives an access token with \`aud\` set to \`inventory-service\` (an audience mapper in Keycloak), \`scope\` including \`inventory:reserve\`, and a \`sub\` that is the client's service-account user. There is no refresh token (recorded: \`has_refresh_token:false\`): the client asks again before expiry. A public client cannot use this grant ("Public client not allowed to retrieve service account").

| Grant | Who is acting | Secret needed | Refresh token | Rasoi Rush use |
|---|---|---|---|---|
| authorisation code + PKCE | a person, through an app | only for confidential clients | yes | web shop, rider app, support console |
| client credentials | a service, as itself | yes (secret or signed JWT) | no | \`order-service\` → \`inventory-service\` |
| refresh token | the same app, later | as for the original client | rotated or reused | silent renewal every 5 minutes |
| device authorisation | a person on a device without a browser | no | yes | a kitchen display in a dark store |

In Spring, a client-credentials caller is an \`spring-boot-starter-security-oauth2-client\` registration with \`authorization-grant-type=client_credentials\`, plus an \`OAuth2ClientHttpRequestInterceptor\` on the \`RestClient\` (or \`@ClientRegistrationId\` on an HTTP interface client), which caches the token until it expires instead of fetching one per call.

#### Scopes, roles and lifetimes

A scope limits what the *client* may do with the user's authority (\`orders:read\`), while a role describes the *user* (\`customer\`, \`staff\`). Keep access tokens short, because a JWT cannot be recalled: 5 to 15 minutes is common, and Keycloak's realm default is 300 seconds. Refresh tokens live as long as the SSO session (30 minutes idle and 10 hours maximum by default). Keycloak's *Revoke Refresh Token* option is off by default; switching it on makes each refresh token single-use, so a stolen one is detected when both parties try it.

#### Keycloak locally

The example creates the realm with the admin REST API: a public client \`rasoi-web\` with \`pkce.code.challenge.method=S256\` and an audience mapper for \`order-service\`, a confidential client \`order-service\` with a service account, the client scopes \`orders:read\` and \`inventory:reserve\`, and the user Ananya. Keycloak requires PKCE only for clients with that attribute: a client created without it also accepts authorisation requests that carry no \`code_challenge\`, so set it on every client. On a laptop the same realm is imported by the \`quay.io/keycloak/keycloak:26.8.4\` container with \`start-dev --import-realm\`. Every client finds the endpoints in \`/realms/rasoi-rush/.well-known/openid-configuration\`. If you would rather run the authorisation server inside a Spring application, Spring Authorization Server is part of Spring Security since 7.0, with the \`spring-boot-starter-security-oauth2-authorization-server\` starter.`,
  diagrams: [
    {
      id: 'l8-4-pkce',
      type: 'sequence',
      title: 'Authorisation code with PKCE for the rasoi-web app',
      desc:
        'The rasoi-web app creates a code verifier and its SHA-256 challenge, then redirects Ananya\'s browser to the Keycloak authorise endpoint with the challenge, state and nonce. Keycloak shows its own login page, Ananya signs in, and Keycloak redirects back to the app with a one-time code, the state and the issuer. The app sends the code and the verifier to the token endpoint; Keycloak hashes the verifier, compares it with the challenge, and returns an access token, an ID token and a refresh token. The app then calls order-service with the access token in the Authorization header.',
      actors: [
        { id: 'app', label: 'rasoi-web app', kind: 'actor' },
        { id: 'kc', label: 'Keycloak', kind: 'external' },
        { id: 'api', label: 'order-service', kind: 'service' },
      ],
      steps: [
        { note: 'verifier = 64 random chars; challenge = BASE64URL(SHA-256(verifier))', over: ['app'] },
        { from: 'app', to: 'kc', label: 'GET /auth?code_challenge=...&state&nonce' },
        { from: 'kc', to: 'app', label: 'login page; Ananya signs in', style: 'reply' },
        { from: 'kc', to: 'app', label: '302 redirect_uri?code&state&iss', style: 'reply' },
        { from: 'app', to: 'kc', label: 'POST /token code + code_verifier' },
        { note: 'Keycloak hashes the verifier and compares it with the challenge', over: ['kc'] },
        { from: 'kc', to: 'app', label: 'access, ID, refresh tokens', style: 'reply' },
        { from: 'app', to: 'api', label: 'GET /orders/mine, Bearer access token' },
      ],
    },
  ],
  example: {
    intro:
      'A real Keycloak 26.8.4, started in development mode with an in-memory database. The script creates the `rasoi-rush` realm, then drives both flows with curl: client credentials for `order-service`, and the authorisation code flow with PKCE for `rasoi-web`, where curl plays the browser (it fetches Keycloak\'s login page, posts the form and follows the redirect). It prints only the claims that matter, never whole tokens.',
    tabs: [{ label: 'Client credentials, then PKCE', example: 'm08/l8-4/keycloak-flows' }],
    after:
      'Compare the two access tokens. The service token has no refresh token, `azp: order-service`, and an audience of `inventory-service` (plus `account`, which Keycloak adds for its own account console roles); its `sub` is a service-account user. The user token has `azp: rasoi-web`, `aud: order-service`, Ananya\'s username and her `customer` role. The ID token is addressed to the app (`aud: rasoi-web`) and echoes the `nonce` the app sent. The first exchange, without the verifier, failed with `invalid_grant`, and because the browser already had a Keycloak session cookie, the second authorisation skipped the login page. The lifetimes are Keycloak\'s realm defaults: 300 seconds for access and ID tokens and 1,800 seconds for the refresh token.',
  },
  tryIt: [
    {
      id: 'l8-4-t1',
      type: 'order',
      prompt: 'Put the steps of the authorisation code flow with PKCE in order.',
      items: [
        'The app creates a code_verifier and derives code_challenge with S256',
        'The browser is redirected to the authorise endpoint with code_challenge, state and nonce',
        'The user signs in on the identity provider\'s own page',
        'The identity provider redirects back with a one-time code and the state',
        'The app sends the code and the code_verifier to the token endpoint',
        'The identity provider checks the verifier against the challenge and returns the tokens',
      ],
      why: 'The verifier exists before anything leaves the app, the challenge travels through the browser, and the verifier travels only on the direct back-channel call to the token endpoint. That is why an intercepted code is useless: the attacker never saw the verifier.',
    },
    {
      id: 'l8-4-t2',
      type: 'match',
      prompt: 'Match each Rasoi Rush caller to the grant it should use.',
      pairs: [
        { left: 'Ananya in the rasoi-web shop', right: 'authorisation code with PKCE' },
        { left: 'order-service reserving stock in inventory-service', right: 'client credentials' },
        { left: 'The web shop renewing an expired access token', right: 'refresh token' },
        { left: 'A kitchen display in the Baner dark store, signed in by a staff member', right: 'device authorisation' },
      ],
      why: 'People sign in through the code flow; services authenticate as themselves with client credentials; refresh tokens renew access without a new login; devices without a usable browser show a code that the person confirms on a phone. The password and implicit grants have no place: OAuth 2.1 removes them.',
    },
    {
      id: 'l8-4-t3',
      type: 'design',
      prompt: 'Partner kitchens need a dashboard (a single-page app) that lists their orders from `order-service`. Which design do you choose?',
      options: [
        { text: 'A backend for frontend: a small server-side app runs the code flow with PKCE as a confidential client, keeps the tokens, and gives the browser an HttpOnly session cookie', correct: true, why: 'Tokens never reach JavaScript, so a script-injection bug cannot steal them; this is the pattern RFC 10017 (OAuth 2.0 for Browser-Based Applications) ranks safest. The cost is one more component, and CSRF protection on its cookie (lesson 8.6).' },
        { text: 'The SPA itself as a public client with PKCE, keeping tokens in memory', correct: false, why: 'Acceptable for low-risk data and simpler to run, but any injected script can use or steal the tokens, and it can start new flows silently. Order data includes personal data, so the BFF is the better choice.' },
        { text: 'The implicit grant, returning the access token in the URL fragment', correct: false, why: 'Removed in OAuth 2.1 and discouraged by RFC 9700: tokens end up in browser history and logs.' },
        { text: 'Client credentials with the dashboard\'s client secret in the JavaScript bundle', correct: false, why: 'Anything shipped to a browser is public, and the token would represent the dashboard, not the kitchen user, so ownership checks become impossible.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Sending the ID token to an API as if it were an access token.',
      fix: 'The ID token\'s audience is the client (`aud: rasoi-web`). APIs accept only access tokens with their own audience, and an audience check (lesson 8.5) rejects the rest.',
    },
    {
      mistake: 'Shipping a client secret inside a mobile app or a JavaScript bundle.',
      fix: 'Anything on a user\'s device is public. Register such apps as public clients with PKCE, or put a backend for frontend in front of them.',
    },
    {
      mistake: 'Making access tokens last hours to avoid writing refresh logic.',
      fix: 'A stolen JWT works until it expires. Keep access tokens at 5 to 15 minutes, use the refresh grant (Spring\'s OAuth2 client does it for you), and turn on refresh-token rotation where possible.',
    },
    {
      mistake: 'Registering wildcard redirect URIs such as `https://*.rasoirush.in/*` or `*`.',
      fix: 'Register the exact callback URLs. RFC 9700 requires exact string matching because a loose pattern lets an attacker receive authorisation codes.',
    },
    {
      mistake: 'Fetching a new client-credentials token for every service call.',
      fix: 'Cache tokens until shortly before expiry. Spring\'s `OAuth2AuthorizedClientManager` does this; a token per call multiplies load on Keycloak and adds a network hop to every request.',
    },
  ],
  production:
    'Keycloak becomes a tier-one dependency the day the first service trusts it. If it is down, already-issued JWTs keep validating (resource servers only need the cached public keys), but nobody can sign in and no token can be refreshed, so after about five minutes the web shop starts logging users out. Run it highly available, on PostgreSQL, behind the same monitoring as the order flow, and rehearse upgrades. Token lifetimes are a trade-off you should write down: shorter access tokens limit the damage of a leak and make role changes effective sooner, at the cost of more refresh traffic. Service-to-service tokens should be cached per client and renewed shortly before expiry. Rotate client secrets (or use `private_key_jwt` client authentication, so no shared secret exists), keep redirect URIs exact, and audit who can change realm settings, because a realm administrator can mint any token. For high-value calls such as refunds or PaySetu settlements, consider sender-constrained tokens (mutual TLS or DPoP), so that a stolen token is useless without the client\'s key.',
  deeper:
    'Several standards sit around the core flow. Pushed authorisation requests (PAR, RFC 9126) send the authorisation parameters to the server over the back channel first, so nothing sensitive travels through the browser URL. RFC 9207 adds the `iss` parameter to the redirect, which the recorded run showed; a client that talks to more than one issuer compares it to stop mix-up attacks. DPoP (RFC 9449) binds a token to a key the client holds, and token exchange (RFC 8693) lets `order-service` swap a user\'s token for one with a narrower audience when it calls `payment-service` on her behalf, instead of forwarding the original token everywhere. OpenID Connect adds discovery (`/.well-known/openid-configuration`), the `userinfo` endpoint and logout mechanisms; Keycloak supports back-channel logout, which tells your services to end their sessions when a user signs out centrally. If you need an authorisation server inside the JVM, Spring Authorization Server moved into Spring Security 7, where PKCE is enabled by default for authorisation code clients.',
  interview: {
    answer:
      'Authorisation code with PKCE is for a person signing in through an app. The app redirects to Keycloak with a code challenge, the user logs in on Keycloak\'s page, the app gets a one-time code back and exchanges it with the code verifier, so a stolen code is useless. You get an access token for the API, an ID token for the app and a refresh token. Client credentials is for a service acting as itself, like order-service calling inventory-service: no user, no browser, no refresh token, only the client authenticating at the token endpoint and getting a short-lived token whose audience is the downstream service. So the question I ask is: is there a human in this call?',
    followUps: [
      {
        q: 'Why use PKCE when the client also has a secret?',
        a: 'The secret proves which application exchanges the code; PKCE proves it is the same instance that started this login. It stops authorisation code injection and doubles as CSRF protection, which is why RFC 9700 recommends it for confidential clients too.',
      },
      {
        q: 'What is the difference between an ID token and an access token?',
        a: 'The ID token tells the client who signed in and how; its audience is the client. The access token tells an API what the client may do; its audience is the API. APIs must reject ID tokens.',
      },
    ],
  },
  recall: {
    line: 'People: authorisation code + PKCE (verifier stays in the app, challenge goes through the browser); services: client credentials, no refresh token; access token for the API, ID token for the app, refresh token for the issuer; OAuth 2.1 is still a draft.',
    cards: [
      { front: 'How is a PKCE `code_challenge` computed with the S256 method?', back: '`BASE64URL(SHA-256(code_verifier))` without padding. The verifier is 43 to 128 random characters and is sent only to the token endpoint.' },
      { front: 'Why does a client-credentials grant return no refresh token?', back: 'There is no user session to keep alive: the service can authenticate again at any time, so it requests a new access token before the old one expires.' },
      { front: 'What is the audience of an OpenID Connect ID token, and of an access token?', back: 'The ID token is for the client (`aud` = the client ID); the access token is for the resource server (`aud` = the API, set in Keycloak with an audience mapper).' },
      { front: 'What was the status of OAuth 2.1 in December 2026?', back: 'Still an IETF Internet-Draft (draft-ietf-oauth-v2-1-18, 11 December 2026). Its rules are mostly already required by RFC 9700, the OAuth 2.0 Security BCP.' },
    ],
  },
  quick: [
    {
      id: 'l8-4-q1',
      type: 'single',
      prompt: 'What did Keycloak answer when the code was exchanged without `code_verifier`?',
      options: [
        { text: '`invalid_grant`: "PKCE code verifier not specified"', correct: true, why: 'Recorded in the example. The client is configured with `pkce.code.challenge.method=S256`, so the verifier is required.' },
        { text: 'An access token without a refresh token', correct: false, why: 'That describes a client-credentials response, not a failed code exchange.' },
        { text: '`unauthorized_client`', correct: false, why: 'Keycloak returned that when the public client tried the client-credentials grant.' },
      ],
    },
    {
      id: 'l8-4-q2',
      type: 'multi',
      prompt: 'Which changes does OAuth 2.1 make compared with OAuth 2.0 as originally published? Select all that apply.',
      options: [
        { text: 'PKCE is required for the authorisation code flow', correct: true, why: 'For all clients, not only public ones.' },
        { text: 'The implicit grant is removed', correct: true, why: 'Tokens in URL fragments leak through history and logs.' },
        { text: 'The resource-owner password grant is removed', correct: true, why: 'Clients must never collect user passwords; Spring Security 7 dropped its support too.' },
        { text: 'Access tokens must be JWTs', correct: false, why: 'OAuth does not fix a token format; opaque tokens with introspection remain valid.' },
      ],
    },
    {
      id: 'l8-4-q3',
      type: 'short',
      prompt: 'Which `grant_type` value does `order-service` send to get a token for calling `inventory-service` as itself?',
      accept: ['client_credentials', '/^client[_ ]credentials$/i'],
      answer: '`client_credentials`.',
      why: 'The recorded call was `curl -u order-service:... -d grant_type=client_credentials .../token`.',
    },
  ],
  refs: [
    { title: 'IETF datatracker: The OAuth 2.1 Authorization Framework (Internet-Draft)', url: 'https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/' },
    { title: 'RFC 9700: Best Current Practice for OAuth 2.0 Security', url: 'https://datatracker.ietf.org/doc/html/rfc9700' },
    { title: 'RFC 7636: Proof Key for Code Exchange (PKCE)', url: 'https://datatracker.ietf.org/doc/html/rfc7636' },
  ],
};
