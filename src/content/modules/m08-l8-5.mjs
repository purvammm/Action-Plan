// Lesson 8.5 · JWT resource servers
export default {
  id: 'l8-5',
  num: '8.5',
  title: 'JWT resource servers',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l8-3', 'l8-4'],
  widget: 'jwt-tester',
  simple:
    'A resource server is an API that accepts access tokens. For a JWT it does not call Keycloak on every request: it checks the signature with the issuer\'s published public keys, then checks who issued the token, whom it is for and whether it has expired, and only then turns its claims into permissions. When the issuer switches to a new key, the server downloads the new public keys by itself.',
  analogy: {
    text:
      'A ticket examiner on the Deccan Queen scans the QR code on your e-ticket. The handheld verifies the railway\'s digital signature with a public key it downloaded earlier, then checks that the ticket is for this train (the audience), for today (the expiry, with a few minutes\' grace for a late departure), and that it came from the railway itself (the issuer). When the railway introduces a new signing key, the handheld fetches the updated key list the first time it meets an unknown key ID.',
    limit:
      'The analogy breaks at cancellations: the examiner can radio the control room about a cancelled ticket, while a JWT resource server never asks, so a revoked token works until it expires unless you switch to opaque tokens and introspection.',
  },
  how: `#### One request with a JWT, filter by filter

The recorded trace shows the path of \`GET /orders/mine\` with a valid token through the 14 filters of the API chain. \`FilterChainProxy\` picks the chain; \`SecurityContextHolderFilter\` starts with an empty context; \`CsrfFilter\` lets the request pass, because \`oauth2ResourceServer\` registers every request that carries a bearer token as exempt from CSRF; \`OAuth2ProtectedResourceMetadataFilter\` (new in 7.0) serves RFC 9728 metadata at \`/.well-known/oauth-protected-resource\`. Then \`BearerTokenAuthenticationFilter\` does the work:

1. \`DefaultBearerTokenResolver\` reads \`Authorization: Bearer <token>\`. Query parameters and form bodies are ignored unless you enable them, and you should not.
2. It wraps the string in a \`BearerTokenAuthenticationToken\` and calls the \`ProviderManager\`, which picks \`JwtAuthenticationProvider\` (recorded: "Authenticating request with JwtAuthenticationProvider (1/2)").
3. The provider calls the \`JwtDecoder\` (a \`NimbusJwtDecoder\`): parse, select the key by \`kid\` and \`alg\`, verify the signature, run the validators.
4. \`JwtAuthenticationConverter\` maps claims to authorities, adds \`FACTOR_BEARER\`, and builds a \`JwtAuthenticationToken\` whose name is the \`sub\` claim.
5. The filter stores it in the \`SecurityContextHolder\` ("Set SecurityContextHolder to JwtAuthenticationToken").

\`AuthorizationFilter\` then checks the URL rule, here \`AuthorityAuthorizationManager[authorities=[SCOPE_orders:read]]\`. Failures are answered as RFC 6750 says: \`BearerTokenAuthenticationEntryPoint\` returns \`401\` with \`WWW-Authenticate: Bearer error="invalid_token", error_description="..."\`, and \`BearerTokenAccessDeniedHandler\` returns \`403\` with \`error="insufficient_scope"\`.

{{diagram:l8-5-jwt-path}}

#### Configuring the decoder

| Property under \`spring.security.oauth2.resourceserver.jwt\` | Effect | Default |
|---|---|---|
| \`issuer-uri\` | discovers the JWK Set URI from the issuer's metadata on the first token, and validates \`iss\` | none |
| \`jwk-set-uri\` | fetches keys from this URL; together with \`issuer-uri\`, Boot skips discovery but still validates \`iss\` | none |
| \`audiences\` | requires at least one of these values in \`aud\` | empty: **no audience check** |
| \`jws-algorithms\` | the only signature algorithms accepted | \`RS256\` |
| \`public-key-location\` | one fixed RSA public key instead of a JWK Set | none |
| \`principal-claim-name\`, \`authorities-claim-name\`, \`authority-prefix\` | claim mapping | \`sub\`, \`scope\` or \`scp\`, \`SCOPE_\` |

Spring Security's default validators check the \`typ\` header (\`JWT\` or absent), the timestamps, and an X.509 certificate thumbprint when the token is bound to a client certificate. Boot adds a \`JwtIssuerValidator\` and an audience validator from the properties, plus every \`OAuth2TokenValidator<Jwt>\` bean you declare. The audience check is the one teams forget: without it, \`order-service\` accepts a token minted for \`catalogue-service\`, which is exactly the "wrong audience" row of the run.

#### Signatures, algorithms and expiry

The decoder only accepts the configured algorithms, and it picks the key from the JWK Set, never from the token. In the run, an unsigned token (\`alg: none\`) failed with "Unsupported algorithm of none"; an HS256 token whose HMAC key was the published RSA public key, the classic algorithm-confusion forgery, failed with "Another algorithm expected, or no matching key(s) found"; and a token whose payload was edited after signing (\`customer\` changed to \`staff\`) failed with "Invalid signature".

\`JwtTimestampValidator\` allows 60 seconds of clock skew on \`exp\` and \`nbf\`: the token that expired 30 seconds earlier passed, the one that expired two minutes earlier failed with "Jwt expired at ...". To change the skew in Boot, declare a bean \`new JwtTimestampValidator(Duration.ofSeconds(10))\`; \`JwtValidators.createDefaultWithValidators\` adds the 60-second default only when no timestamp validator is present. Keep clocks synchronised with NTP instead of widening the skew.

#### Claim mapping for Keycloak

The default converter turns \`scope\` into \`SCOPE_openid\` and \`SCOPE_orders:read\`. Keycloak puts realm roles in \`realm_access.roles\`, which no property maps with a different prefix, so the example declares a \`JwtAuthenticationConverter\` that adds \`ROLE_CUSTOMER\` to the scope authorities. Keep \`sub\` as the principal: in Keycloak it is a stable UUID, while \`preferred_username\` and \`email\` can change and must never drive ownership.

#### Key rotation and the JWK Set cache

Keys are identified by \`kid\`. \`NimbusJwtDecoder.withJwkSetUri\` caches the JWK Set (Nimbus's default lifetime is five minutes) and downloads it again whenever a token names an unknown \`kid\`. The run shows three downloads: on the first token, on the first token signed with \`rr-2027-01\` before the issuer published it (401), and on the same token after publication (200). A safe rotation therefore runs in three steps: publish the new public key next to the old one, wait longer than every cache's lifetime, then start signing with the new key; remove the old key only after the last token signed with it has expired. Signing first and publishing later produces the classic incident "401s after key rotation".

#### Opaque tokens

An opaque token is a random string that only the issuer can read. The resource server sends it to the RFC 7662 introspection endpoint (\`spring.security.oauth2.resourceserver.opaquetoken.introspection-uri\`, \`client-id\` and \`client-secret\`; \`RestClientOpaqueTokenIntrospector\` since 7.1) on each request.

| | JWT | Opaque token with introspection |
|---|---|---|
| Validation | local: signature and claims | a network call to the issuer per request |
| Revocation | only by expiry (or an extra deny list) | immediate |
| Issuer outage | existing tokens keep working | every API call fails |
| Privacy | claims are readable by anyone holding the token | nothing is readable outside the issuer |`,
  diagrams: [
    {
      id: 'l8-5-jwt-path',
      type: 'layers',
      title: 'A request with a JWT through the resource-server chain',
      desc:
        'From top to bottom: FilterChainProxy selects the API chain. CsrfFilter exempts the request because it carries a bearer token. OAuth2ProtectedResourceMetadataFilter only answers its well-known URL. BearerTokenAuthenticationFilter reads the Authorization header and calls ProviderManager, which uses JwtAuthenticationProvider. NimbusJwtDecoder selects the key by kid from the cached JWK Set, verifies the signature and runs the validators for type, expiry with clock skew, issuer and audience. JwtAuthenticationConverter maps scope and realm roles to authorities. The JwtAuthenticationToken goes into the SecurityContextHolder, and AuthorizationFilter checks SCOPE_orders:read. A failure in decoding returns 401 invalid_token; a missing authority returns 403 insufficient_scope.',
      layers: [
        { label: 'FilterChainProxy: the API chain', sub: 'SecurityContextHolderFilter, HeaderWriterFilter', kind: 'muted' },
        { label: 'CsrfFilter', sub: 'requests with a bearer token are exempt', kind: 'box' },
        { label: 'BearerTokenAuthenticationFilter', sub: 'reads Authorization: Bearer, calls ProviderManager and JwtAuthenticationProvider', kind: 'accent' },
        { label: 'NimbusJwtDecoder', sub: 'key by kid from the cached JWK Set; signature, typ, exp ± 60 s, iss, aud', kind: 'accent' },
        { label: 'JwtAuthenticationConverter', sub: 'scope to SCOPE_*, realm roles to ROLE_*, plus FACTOR_BEARER', kind: 'box' },
        { label: 'AuthorizationFilter', sub: 'hasAuthority("SCOPE_orders:read"): 200, or 403 insufficient_scope', kind: 'box' },
      ],
      caption: 'A decoding failure stops at the decoder: 401 invalid_token plus a reason.',
    },
  ],
  example: {
    intro:
      'The example plays every part locally. `TokenMint.java` acts as the identity provider: it generates two RSA keys, writes a JWK Set and creates ten test tokens with Nimbus (on the classpath through the resource-server starter). The JDK\'s `jwebserver` serves the JWK Set, `order-service` validates tokens against it with `issuer-uri`, `jwk-set-uri` and `audiences` set, and curl sends each token. Then the issuer publishes its next key, and the TRACE log of one request shows the filter chain at work.',
    tabs: [{ label: 'Ten tokens, one resource server', example: 'm08/l8-5/jwt-resource-server' }],
    after:
      'Each 401 names its reason in `error_description`, which makes production debugging much faster than a bare status. Note the two different signature failures: the HS256 forgery never reached signature checking because no key in the JWK Set allows HS256, while the edited payload found its key and failed the signature. The scope row is a 403, not a 401: the token was valid, the permission was missing. In the rotation step, the token signed with `rr-2027-01` passed as soon as the JWK Set listed that key, while tokens signed with the old key kept working. Use the simulator below to edit `iss`, `aud`, `exp`, `scope` and `sub` on sample tokens and predict which endpoints the configuration allows before it tells you.',
  },
  tryIt: [
    {
      id: 'l8-5-t1',
      type: 'predict',
      prompt: '`order-service` uses Boot\'s defaults for timestamps. A rider app\'s clock is fine, but its token expired 45 seconds ago. What does `GET /orders/mine` return?',
      options: [
        { text: '200: the default clock skew is 60 seconds, so the token is still accepted', correct: true, why: 'Right. `JwtTimestampValidator` rejects only when now minus 60 s is after `exp`; the recorded 30-second-old token passed and the 2-minute-old one failed.' },
        { text: '401 with "Jwt expired at ..."', correct: false, why: 'That needs the token to be more than 60 seconds past `exp` with the default skew.' },
        { text: '403 with `insufficient_scope`', correct: false, why: 'Expiry is a validation failure, which is always a 401 `invalid_token`.' },
        { text: '200, because resource servers do not check `exp` unless you configure it', correct: false, why: 'Expiry is checked by the default validators; only the audience check needs configuration.' },
      ],
    },
    {
      id: 'l8-5-t2',
      type: 'fixbug',
      prompt:
        'After a deploy, valid access tokens for `order-service` get 401 "The aud claim is not valid", and a tester notices that ID tokens from the web app are now accepted. Click the faulty line.',
      code: `spring.security.oauth2.resourceserver.jwt.issuer-uri=https://auth.rasoirush.in/realms/rasoi-rush
spring.security.oauth2.resourceserver.jwt.audiences=rasoi-web
spring.security.oauth2.resourceserver.jwt.jws-algorithms=RS256`,
      bugLines: [2],
      fix: 'Set the audience to the API itself: `spring.security.oauth2.resourceserver.jwt.audiences=order-service`. Access tokens for this service carry `aud: order-service` (an audience mapper in Keycloak); ID tokens carry the client ID.',
      why: '`rasoi-web` is the client ID, which is the audience of ID tokens. The service must accept only tokens addressed to itself.',
    },
    {
      id: 'l8-5-t3',
      type: 'command',
      prompt: 'Write the `application.properties` line that makes `order-service` reject any JWT whose `aud` does not include `order-service`.',
      accept: ['spring.security.oauth2.resourceserver.jwt.audiences=order-service', '/^spring\\.security\\.oauth2\\.resourceserver\\.jwt\\.audiences\\s*[=:]\\s*order-service$/i'],
      answer: '`spring.security.oauth2.resourceserver.jwt.audiences=order-service`',
      why: 'Boot then adds an audience validator to the decoder. Without the property there is no audience check at all, and a token for `catalogue-service` signed by the same Keycloak would be accepted.',
    },
  ],
  mistakes: [
    {
      mistake: 'Configuring only `issuer-uri` and assuming the audience is checked.',
      fix: 'Add `spring.security.oauth2.resourceserver.jwt.audiences=order-service` and configure Keycloak to put that audience in the service\'s tokens. Test with a token for another audience, as the run does.',
    },
    {
      mistake: 'Signing tokens with a new key before publishing it, or deleting the old key as soon as the new one is live.',
      fix: 'Publish first, wait longer than the JWK Set cache lifetime (five minutes by default), then switch signing; keep the old key until its last token has expired.',
    },
    {
      mistake: 'Using `preferred_username` or `email` as the principal for ownership checks.',
      fix: 'Keep `sub` (a stable ID in Keycloak) as the principal name and store it as the order\'s owner. Display names and emails can change or be reused.',
    },
    {
      mistake: 'Widening the clock skew to several minutes to silence 401s after a deploy.',
      fix: 'Find the clock drift or the token-lifetime bug instead. A large skew extends the life of every stolen token by the same amount.',
    },
    {
      mistake: 'Logging the `Authorization` header or whole tokens while debugging.',
      fix: 'Log the `error_description`, the `kid`, `iss` and `aud`, and a hash of the token if you must correlate. A logged token is a usable credential until it expires.',
    },
    {
      mistake: 'Using the old starter name `spring-boot-starter-oauth2-resource-server`.',
      fix: 'Boot 4 deprecates it in favour of `spring-boot-starter-security-oauth2-resource-server`; the same rename applies to the client and authorisation-server starters.',
    },
  ],
  production:
    'In production most resource-server incidents are about keys and clocks, not code. Watch the reasons as well as the counts: export a metric per `error_description` (expired, audience, issuer, signature, unknown key), because "401s doubled" says little while "unknown key IDs since 14:05" points straight at a rotation. The JWK Set cache is a strength and a risk. It lets `order-service` keep validating for minutes if Keycloak is down, but in Spring Security 7.2 every token with an unknown `kid` triggers a fresh download (three downloads in the run), so a flood of forged tokens becomes a flood of requests to Keycloak; rate-limit at the gateway, or build the decoder with `NimbusJwtDecoder.withJwkSource(...)` and a rate-limited Nimbus `JWKSourceBuilder`. Watch token size too: every role and group Keycloak copies into the token travels in every request header, and proxies commonly reject headers above 8 KB. Finally, decide per endpoint whether stateless validation is acceptable. A refund approved with a token issued four minutes before the support agent was disabled may be fine for some teams and not for others; short lifetimes or introspection on that one endpoint are the usual compromise.',
  deeper:
    'RFC 9068 defines a JWT profile for access tokens with the header `typ: at+jwt`; `JwtValidators.createAtJwtValidator()` builds validators that require that type plus `exp`, `sub`, `iat`, `jti` and `client_id`, which also stops ID tokens being replayed as access tokens. Keycloak\'s access tokens carry `typ: JWT` in the header, so check what your issuer sends before switching. For several issuers (one realm per country, or a partner\'s identity provider), `JwtIssuerAuthenticationManagerResolver` chooses the decoder from the token\'s `iss` against an allow list. Sender-constrained tokens close the bearer gap: with mutual TLS the token carries `cnf.x5t#S256`, the certificate thumbprint that the default `X509CertificateThumbprintValidator` compares, and with DPoP (RFC 9449) the client proves possession of a key on every request. RFC 8725, the JWT best current practices, explains why the algorithm must come from configuration, never from the token header.',
  interview: {
    answer:
      'The request enters FilterChainProxy, which picks the API chain. CSRF is skipped because the request carries a bearer token. BearerTokenAuthenticationFilter pulls the token from the Authorization header and hands it to the ProviderManager, which uses JwtAuthenticationProvider. The JwtDecoder finds the signing key by kid in the cached JWK Set from Keycloak, verifies the signature with the allowed algorithm, and validates expiry with sixty seconds of skew, the issuer and, if I configured it, the audience. JwtAuthenticationConverter turns scopes and roles into authorities, the JwtAuthenticationToken goes into the SecurityContext, and AuthorizationFilter checks the rule, say SCOPE_orders:read. A bad token gets a 401 with error invalid_token; a valid token without the scope gets a 403.',
    followUps: [
      {
        q: 'What happens when Keycloak rotates its signing key?',
        a: 'A token with an unknown `kid` makes the decoder download the JWK Set again, so new tokens work as soon as the key is published. Rotate by publishing first, waiting out the caches, then signing with the new key, and keep the old key until its tokens expire.',
      },
      {
        q: 'When would you choose opaque tokens over JWTs?',
        a: 'When revocation must be immediate or claims must stay private, and you can afford an introspection call per request, usually cached for a few seconds. JWTs win on latency and resilience because validation is local.',
      },
    ],
  },
  recall: {
    line: 'Bearer header → BearerTokenAuthenticationFilter → JwtAuthenticationProvider → NimbusJwtDecoder (kid from cached JWKS, alg allow list, exp ±60 s, iss, aud if configured) → converter → AuthorizationFilter; 401 invalid_token, 403 insufficient_scope.',
    cards: [
      { front: 'Which JWT claims does a Boot resource server validate by default, and which needs a property?', back: 'Expiry and not-before (with 60 s skew), the `typ` header, and `iss` when `issuer-uri` is set. The audience is only checked when `spring.security.oauth2.resourceserver.jwt.audiences` is set.' },
      { front: 'What does a resource server answer for a valid token without the required scope?', back: '`403` with `WWW-Authenticate: Bearer error="insufficient_scope"`, from `BearerTokenAccessDeniedHandler`. Invalid tokens get `401` with `error="invalid_token"`.' },
      { front: 'What makes `NimbusJwtDecoder` download the JWK Set again?', back: 'An expired cache (five minutes by default) or a token whose `kid` is not in the cached set. The recorded rotation produced three downloads.' },
      { front: 'In what order do you rotate a signing key safely?', back: 'Publish the new public key, wait longer than the JWK Set cache lifetime, start signing with the new key, and remove the old key only after its last token has expired.' },
    ],
  },
  quick: [
    {
      id: 'l8-5-q1',
      type: 'single',
      prompt: 'What is the default clock skew of `JwtTimestampValidator`?',
      options: [
        { text: '60 seconds', correct: true, why: '`DEFAULT_MAX_CLOCK_SKEW` is 60 seconds, applied to `exp` and `nbf`.' },
        { text: 'None: expiry is exact', correct: false, why: 'The recorded token that expired 30 seconds earlier was still accepted.' },
        { text: '5 minutes', correct: false, why: 'Five minutes is Nimbus\'s default JWK Set cache lifetime and Keycloak\'s default access-token lifetime, not the skew.' },
      ],
    },
    {
      id: 'l8-5-q2',
      type: 'multi',
      prompt: 'Which tokens did the recorded `order-service` reject with 401? Select all that apply.',
      options: [
        { text: 'A token with `aud: catalogue-service`', correct: true, why: '"The aud claim is not valid", because `audiences=order-service` is configured.' },
        { text: 'A token with `alg: none`', correct: true, why: '"Unsupported algorithm of none".' },
        { text: 'A token without the `orders:read` scope', correct: false, why: 'That token was valid, so the answer was 403 `insufficient_scope`.' },
        { text: 'A token signed with a key the issuer had not yet published', correct: true, why: '"No matching key(s) found" until the JWK Set listed `rr-2027-01`.' },
      ],
    },
    {
      id: 'l8-5-q3',
      type: 'short',
      prompt: 'Which filter reads the `Authorization: Bearer` header and starts JWT authentication?',
      accept: ['BearerTokenAuthenticationFilter', '/^(org\\.springframework\\.security\\.oauth2\\.server\\.resource\\.web\\.authentication\\.)?bearertokenauthenticationfilter$/i'],
      answer: '`BearerTokenAuthenticationFilter`.',
      why: 'It was filter 8 of 14 in the recorded chain; it uses `DefaultBearerTokenResolver` and the `AuthenticationManager`.',
    },
  ],
  refs: [
    { title: 'Spring Security reference: OAuth 2.0 Resource Server JWT', url: 'https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html' },
    { title: 'RFC 8725: JSON Web Token Best Current Practices', url: 'https://datatracker.ietf.org/doc/html/rfc8725' },
    { title: 'RFC 9068: JWT Profile for OAuth 2.0 Access Tokens', url: 'https://datatracker.ietf.org/doc/html/rfc9068' },
  ],
};
