// M8 · Security with Spring Security
// Each lesson lives in its own file (m08-l8-1.mjs ... m08-l8-7.mjs); this file
// holds the module-level fields and imports the lessons in syllabus order.
import l8_1 from './m08-l8-1.mjs';
import l8_2 from './m08-l8-2.mjs';
import l8_3 from './m08-l8-3.mjs';
import l8_4 from './m08-l8-4.mjs';
import l8_5 from './m08-l8-5.mjs';
import l8_6 from './m08-l8-6.mjs';
import l8_7 from './m08-l8-7.mjs';

const quiz = [
  {
    id: 'm08-q01',
    type: 'single',
    prompt: 'Rohan, a customer, calls `POST /orders/RR-BLR-2027-000456/refund` on his own order and the refund goes through. Which OWASP API risk is this?',
    options: [
      { text: 'Broken function level authorisation (API5)', correct: true, why: 'The object is his, but the function is staff-only. A URL rule such as `requestMatchers(POST, "/orders/*/refund").hasRole("STAFF")` closes it (lesson 8.3).' },
      { text: 'Broken object level authorisation (API1)', correct: false, why: 'BOLA is the right function on someone else\'s object, such as reading Ananya\'s order.' },
      { text: 'Broken object property level authorisation (API3)', correct: false, why: 'BOPLA is about fields: exposing `paymentRef`, or binding `status` from a request body.' },
      { text: 'Server-side request forgery (API7)', correct: false, why: 'SSRF is the server fetching an address the caller chose.' },
    ],
  },
  {
    id: 'm08-q02',
    type: 'match',
    prompt: 'Match each finding from the Rasoi Rush review to its OWASP API Security Top 10 (2023) risk.',
    pairs: [
      { left: 'Rohan reads Ananya\'s order by changing the number in the URL', right: 'API1 Broken object level authorisation' },
      { left: 'A `PATCH` sets `status` and `totalPaise` on the order', right: 'API3 Broken object property level authorisation' },
      { left: '`size=100000` returns 2,502 orders in one call', right: 'API4 Unrestricted resource consumption' },
      { left: 'The image import fetches `http://169.254.169.254/...`', right: 'API7 Server-side request forgery' },
      { left: '`/actuator/heapdump` is reachable from the internet', right: 'API8 Security misconfiguration' },
    ],
    why: 'Each has a different fix: ownership in queries or an `AuthorizationManager`, request and response DTOs, validated page sizes and rate limits, an `InetAddressFilter`, and an Actuator exposure allow list behind its own chain.',
  },
  {
    id: 'm08-q03',
    type: 'order',
    prompt: 'Put the steps of one secured request in order, from the servlet container to the controller.',
    items: [
      'DelegatingFilterProxy hands the request to the FilterChainProxy bean',
      'FilterChainProxy applies its HttpFirewall and picks the first SecurityFilterChain that matches',
      'An authentication filter passes the credentials to the AuthenticationManager',
      'The authenticated result is stored in the SecurityContextHolder',
      'AuthorizationFilter asks the AuthorizationManager built from authorizeHttpRequests',
      'DispatcherServlet calls the controller',
    ],
    why: 'Chain selection happens once per request; inside the chain, authentication filters run before `AuthorizationFilter`, and only an authorised request reaches Spring MVC. A denial travels back to `ExceptionTranslationFilter`, which answers 401 or 403.',
  },
  {
    id: 'm08-q04',
    type: 'single',
    prompt: 'Meera\'s stored password is `{MD5}{...}`. What makes `DaoAuthenticationProvider` replace it with a bcrypt hash when she next logs in?',
    options: [
      { text: 'A `UserDetailsPasswordService` set on the provider, because `upgradeEncoding` returns `true` for `{MD5}`', correct: true, why: 'Recorded in lesson 8.2: `before: {MD5}...`, `after: {bcrypt}$2a$10$...`. `InMemoryUserDetailsManager` implements the interface; JDBC-backed services must provide one.' },
      { text: 'Nothing: Spring Security rehashes every password at start-up', correct: false, why: 'It cannot, because it never has the raw password except during a login.' },
      { text: 'Setting `spring.security.password.upgrade=true`', correct: false, why: 'There is no such property; the upgrade is wired through the provider.' },
      { text: '`NoOpPasswordEncoder.getInstance()`', correct: false, why: 'That stores plain text and has no place outside throwaway demos.' },
    ],
  },
  {
    id: 'm08-q05',
    type: 'single',
    prompt: 'Kavya\'s token is converted to the authority `STAFF`. The refund rule is `hasRole("STAFF")`. What does she get?',
    options: [
      { text: '403, because `hasRole("STAFF")` looks for `ROLE_STAFF`', correct: true, why: 'The recorded row `kavya [STAFF] -> 403`. Map Keycloak roles with the `ROLE_` prefix.' },
      { text: '200, because roles and authorities are the same thing', correct: false, why: 'Roles are authorities with a prefix; the string must match exactly.' },
      { text: '401, because the token is invalid', correct: false, why: 'The token is valid and authenticated; this is an authorisation refusal.' },
    ],
  },
  {
    id: 'm08-q06',
    type: 'multi',
    prompt: 'Which statements about `authorizeHttpRequests` and filter chains in Spring Security 7 are true? Select all that apply.',
    options: [
      { text: 'The first rule whose matcher fits the request decides', correct: true, why: 'The shadowed configuration in lesson 8.3 let Ananya refund her own order because `/orders/**` came first.' },
      { text: 'A rule declared after `anyRequest()` fails at configuration time', correct: true, why: '"Can\'t configure requestMatchers after anyRequest".' },
      { text: 'An any-request chain followed by another chain fails at start-up', correct: true, why: '`UnreachableFilterChainException`: the later chain could never be invoked.' },
      { text: 'Spring Security reorders rules from most to least specific', correct: false, why: 'Order is exactly the declaration order; broad-before-narrow overlaps are silently accepted.' },
      { text: '`.and()` still joins configurers', correct: false, why: 'Spring Security 7 removed `.and()` from the `HttpSecurity` DSL; every configurer takes a lambda.' },
    ],
  },
  {
    id: 'm08-q07',
    type: 'short',
    prompt: 'Name the single method of `AuthorizationManager<T>` in Spring Security 7 (the one that returns an `AuthorizationResult`).',
    accept: ['authorize', 'authorize()', '/^authori[sz]e(\\(.*\\))?$/i'],
    answer: '`authorize(Supplier<? extends Authentication>, T)`, returning an `AuthorizationResult`.',
    why: 'Spring Security 7.0 removed `check`. The recorded `OrderOwnerAuthorizationManager` implements `authorize` for `RequestAuthorizationContext`.',
  },
  {
    id: 'm08-q08',
    type: 'single',
    prompt: 'A nightly job in `order-service` cancels unpaid orders and must tell `inventory-service` to release stock. No user is involved. Which OAuth grant should it use?',
    options: [
      { text: 'Client credentials, with a token whose audience is `inventory-service`', correct: true, why: 'A service acting as itself: no browser, no refresh token, a short-lived token cached until shortly before expiry (lesson 8.4).' },
      { text: 'Authorisation code with PKCE, logged in once as an administrator', correct: false, why: 'That ties a background job to a person\'s session and a browser flow.' },
      { text: 'The resource-owner password grant with a service user', correct: false, why: 'Removed in OAuth 2.1, and Spring Security 7 dropped support for it.' },
      { text: 'Forward Ananya\'s last access token from her checkout', correct: false, why: 'It has expired, it was issued for `order-service`, and the job does not act for her.' },
    ],
  },
  {
    id: 'm08-q09',
    type: 'multi',
    prompt: 'Which statements about PKCE are true? Select all that apply.',
    options: [
      { text: '`code_challenge` is `BASE64URL(SHA-256(code_verifier))` with the S256 method', correct: true, why: 'The recorded verifier had 64 characters and the challenge 43.' },
      { text: 'The `code_verifier` travels through the browser in the authorisation request', correct: false, why: 'Only the challenge does; the verifier goes directly to the token endpoint.' },
      { text: 'Keycloak refused the code exchange without the verifier', correct: true, why: '`invalid_grant`: "PKCE code verifier not specified".' },
      { text: 'Spring Security 7 sends PKCE even for a confidential client such as `rasoi-bff`', correct: true, why: '`ClientRegistration.ClientSettings` defaults `requireProofKey` to `true`; the recorded BFF redirect carried `code_challenge_method=S256`.' },
    ],
  },
  {
    id: 'm08-q10',
    type: 'single',
    prompt: '`order-service` sets only `spring.security.oauth2.resourceserver.jwt.issuer-uri`. A token that Keycloak issued for `catalogue-service` arrives. What happens?',
    options: [
      { text: 'It is accepted: without `audiences`, Boot adds no audience validator', correct: true, why: 'Add `spring.security.oauth2.resourceserver.jwt.audiences=order-service`; the recorded run then rejected it with "The aud claim is not valid".' },
      { text: 'It is rejected, because the issuer validator also checks the audience', correct: false, why: '`JwtIssuerValidator` checks only `iss`.' },
      { text: 'It is rejected with 403 `insufficient_scope`', correct: false, why: 'Scopes are checked by URL rules, and only if the rule asks for a scope this token lacks.' },
    ],
  },
  {
    id: 'm08-q11',
    type: 'match',
    prompt: 'Match each `error_description` that the lesson 8.5 resource server returned to the token that caused it.',
    pairs: [
      { left: '"Jwt expired at ..."', right: 'A token whose `exp` was two minutes in the past' },
      { left: '"The aud claim is not valid"', right: 'A token issued for catalogue-service' },
      { left: '"Unsupported algorithm of none"', right: 'An unsigned token' },
      { left: '"Another algorithm expected, or no matching key(s) found"', right: 'An HS256 token keyed with the RSA public key' },
      { left: '"Invalid signature"', right: 'A valid token whose payload was edited afterwards' },
    ],
    why: 'All are 401 `invalid_token`; the description tells you which validator failed. A key ID the JWK Set does not contain gives the same message as the HS256 forgery until the issuer publishes the key.',
  },
  {
    id: 'm08-q12',
    type: 'single',
    prompt: 'The partner dashboard\'s call to `order-service` works in curl but the browser reports a CORS error, and the network tab shows `OPTIONS /orders/mine` with status 401. What is the fix?',
    options: [
      { text: 'Publish a `UrlBasedCorsConfigurationSource` bean so Spring Security\'s `CorsFilter` answers the preflight before authentication', correct: true, why: 'Preflights carry no token. Recorded mode A (MVC-only CORS) gave 401; mode B gave 200 with the allow headers.' },
      { text: 'Disable CSRF protection', correct: false, why: 'CSRF does not apply to `OPTIONS` and is unrelated to the 401.' },
      { text: 'Tell users to install a browser extension that disables CORS', correct: false, why: 'That weakens their browser and does not fix the service.' },
      { text: 'Return `Access-Control-Allow-Origin: *` from the controller', correct: false, why: 'The preflight never reaches the controller, and a wildcard is wrong for personal data.' },
    ],
  },
  {
    id: 'm08-q13',
    type: 'multi',
    prompt: 'Which endpoints need CSRF protection? Select all that apply.',
    options: [
      { text: '`POST /api/basket/items` on the BFF, authenticated by a session cookie', correct: true, why: 'The browser attaches the cookie to forged cross-site requests too; recorded: 403 without `X-XSRF-TOKEN`.' },
      { text: '`PATCH /orders/{id}` on `order-service`, accepting only bearer tokens', correct: false, why: 'No browser adds the `Authorization` header by itself, so there is nothing to forge; resource servers exempt bearer requests.' },
      { text: '`POST /actuator/loggers` protected with HTTP Basic', correct: true, why: 'Browsers cache and resend Basic credentials automatically, so it behaves like a cookie.' },
      { text: '`GET /products/RR-SKU-0042`, which only reads', correct: false, why: 'Safe methods must not change state, so Spring Security does not check tokens on them.' },
    ],
  },
  {
    id: 'm08-q14',
    type: 'short',
    prompt: 'In Spring Boot 4.1 and later, which type do you declare as a bean so that every auto-configured HTTP client refuses internal and metadata addresses?',
    accept: ['InetAddressFilter', 'org.springframework.boot.http.client.InetAddressFilter', '/^(org\\.springframework\\.boot\\.http\\.client\\.)?inetaddressfilter$/i'],
    answer: '`InetAddressFilter`, for example `InetAddressFilter.externalAddresses()`.',
    why: '`HttpClientAutoConfiguration` puts it into `HttpClientSettings`; refused hosts fail with `FilteredHostException`, including after redirects (lesson 8.7).',
  },
  {
    id: 'm08-q15',
    type: 'single',
    prompt: 'Kavya signed in with her password only. With `@EnableMultiFactorAuthentication(authorities = {})` and `/admin/refunds/**` mapped to `mfa.hasRole("STAFF")`, what happens when she opens the refunds page?',
    options: [
      { text: 'She is redirected to `/login?factor.type=ott&factor.reason=missing` to add a one-time code', correct: true, why: 'Her authorities are `[FACTOR_PASSWORD, ROLE_STAFF]`; the rule also needs `FACTOR_OTT`, as recorded in lesson 8.6.' },
      { text: '200, because she has `ROLE_STAFF`', correct: false, why: '`mfa.hasRole` combines the role with the required factors.' },
      { text: 'Her session is invalidated and she must start again', correct: false, why: 'The second factor is merged into the existing authentication.' },
    ],
  },
];

export default {
  id: 'm08',
  num: 8,
  phase: 3,
  title: 'Security with Spring Security',
  intro:
    'Three weeks after launch, a customer in Bengaluru changed the order number in a tracking link and saw another customer\'s name, phone number and Baner address. Every endpoint required a login; nothing checked who owned the order. This module turns that leaked order list into a security model you can build, test and explain: the threats a developer owns, Spring Security 7.2\'s filter chain and password storage, authorisation rules with object-level checks, OAuth 2.1 flows against a real Keycloak 26.8, JWT resource servers, browser-facing defences (cookies, CSRF, CORS, MFA) and production defaults such as an `InetAddressFilter` against SSRF. Every behaviour is recorded from Boot 4.2.1 runs. The lab *Securing two services with Keycloak* then puts it together with 15 security tests.',
  objectives: [
    'Threat-model an endpoint and find BOLA, BOPLA, unrestricted resource consumption and SSRF in Rasoi Rush code.',
    'Trace a request through `FilterChainProxy`, several `SecurityFilterChain` beans and their filters, and store passwords with `DelegatingPasswordEncoder`.',
    'Write ordered URL rules, roles and scopes, method security and a custom `AuthorizationManager` for ownership, and prove them with `spring-security-test`.',
    'Choose between authorisation code with PKCE and client credentials, and read access, ID and refresh tokens from Keycloak.',
    'Configure a JWT resource server that validates signature, `iss`, `aud` and `exp`, maps Keycloak roles, and survives key rotation.',
    'Secure browser apps with a backend for frontend, cookie flags, CSRF tokens, CORS preflights, security headers and a second factor.',
    'Harden a service for production: secrets, Actuator exposure, `InetAddressFilter`, OTP rate limits, audit events and CVE scanning.',
  ],
  lessons: [l8_1, l8_2, l8_3, l8_4, l8_5, l8_6, l8_7],
  quiz,
  closing: {
    type: 'checkpoint',
    id: 'cp-m08',
    title: 'Checkpoint: Data, caching and security',
    minutes: 60,
    steps: [
      {
        title: 'Mixed test',
        minutes: 15,
        kind: 'mixed-quiz',
        from: ['m05', 'm06', 'm07', 'm08'],
        count: 15,
        body: 'Fifteen questions drawn from PostgreSQL and JDBC, JPA, caching and this module, interleaved: about one minute each, the pace of a technical screen. Commit to each answer before revealing it, aim for 12 or more, and turn every miss into a card with **Make a card**.',
      },
      {
        title: 'Practical: A planted N+1 and a BOLA bug',
        minutes: 35,
        kind: 'practical',
        body: 'A small `order-service` hides one N+1 query on the order list and one BOLA on `GET /orders/{id}`. For each, write the failing test first (a query-count assertion and a two-user ownership test), then fix the code until both pass. Read the brief and the checklist before you start, run the verify script at the end, and open the model solution only after your attempt.',
      },
      { title: 'Spoken question', minutes: 10, kind: 'spoken' },
    ],
    spoken: {
      q: 'On a Friday evening, support forwards a message: a customer in HSR Layout says the order-tracking screen showed him another customer\'s order with her phone number and address in Baner. You own order-service. Walk me through what you do in the first hour, how you fix it, how you prove the fix, and what you change so this class of bug cannot come back. Include how a request with a JWT is authenticated and authorised in Spring Security.',
      points: [
        'Contain and gather evidence first: confirm with logs that carry the principal and the order number, find the endpoint and the release, estimate who was exposed, involve the privacy officer for breach obligations.',
        'Name the bug precisely: BOLA, an authenticated caller reaching another customer\'s object because the lookup trusts the ID; check for BOPLA (extra fields, mass assignment) and unbounded lists at the same time.',
        'Explain the JWT path: BearerTokenAuthenticationFilter, JwtAuthenticationProvider and the JwtDecoder checking signature, `exp` with skew, `iss` and `aud`, the converter mapping scopes and roles, then AuthorizationFilter; and why that still cannot know who owns an order.',
        'Fix ownership where the data is loaded: an owner-scoped query returning 404, or a custom AuthorizationManager or `@PreAuthorize` with a bean; response and request DTOs; validated page sizes.',
        'Prove it with tests: a two-user test (Rohan gets 404 for Ananya\'s order), a test matrix per endpoint and caller built with `jwt()`, and the same tests in CI.',
        'Prevent recurrence: a threat-model row per endpoint with its test, a review question about identifiers, audit events and alerts on 403 or 404 patterns, rate limits against enumeration, and an inventory of old API versions.',
      ],
      model:
        'First I would contain it and collect evidence. I check the access logs, which carry the user and the order number but never the token, to confirm which endpoint served the order, since which release, and how many orders were read by someone other than their owner. If it is live, I ship a hot fix or switch the endpoint off, and I bring in the privacy officer, because names, phones and addresses make this a personal-data breach. The bug class is BOLA: Spring Security authenticated the request correctly and still let it through. The JWT went through BearerTokenAuthenticationFilter, JwtAuthenticationProvider and the decoder, which verified the signature against Keycloak\'s JWK Set and checked expiry with sixty seconds of skew, the issuer and the audience; the converter turned scopes and realm roles into authorities; and AuthorizationFilter saw a valid customer with orders:read. None of that knows who owns order 123. So the fix belongs where the order is loaded: I query by order number and the token\'s subject, so a foreign order looks like a missing one and returns 404, and the response becomes a DTO with only customer-facing fields. While I am there I check the list endpoint for a customer parameter and an unbounded page size. To prove it, I write the failing test first: Rohan\'s token gets 404 for Ananya\'s order, Ananya gets 200, staff get 200. Then a matrix for every order endpoint, built with spring-security-test so it runs in seconds in CI. To stop it coming back, every endpoint that takes an identifier gets a threat-model row with its test, the pull-request template asks where the ownership check is, denials and not-founds feed an alert so enumeration shows up, and we rate-limit per user. Finally, I check the old API versions, because the v1 endpoint without the new check is how the same data leaks twice.',
    },
  },
  summary: `Security in this module is a chain of decisions, each with its own place in the code and its own test.

- **Threats (8.1):** authenticated is not authorised. BOLA, BOPLA, unrestricted resource consumption and SSRF live in your code, not at the gateway. Write each threat with its mitigation and its test.
- **Architecture (8.2):** \`DelegatingFilterProxy\` → \`FilterChainProxy\` → the first matching \`SecurityFilterChain\` → filters in a fixed order. Passwords go through \`DelegatingPasswordEncoder\` (bcrypt 10 by default) and are upgraded on login.
- **Rules (8.3):** the first matching URL rule wins; roles are \`ROLE_\` authorities, scopes \`SCOPE_\`; ownership needs the data, so put it in queries, an \`AuthorizationManager\` or \`@PreAuthorize\`, and test every caller type.
- **OAuth (8.4):** people use authorisation code with PKCE, services use client credentials; OAuth 2.1 is still a draft, but RFC 9700 already demands most of it.
- **Resource servers (8.5):** signature from the JWK Set, \`exp\` with 60 s skew, \`iss\`, and \`aud\` only if you configure it; rotate keys by publishing first.
- **Browsers (8.6):** a BFF keeps tokens on the server; cookie sessions need CSRF tokens and \`HttpOnly\`, \`Secure\`, \`SameSite\`; CORS preflights must be answered before authentication; MFA is a rule on factor authorities.
- **Production (8.7):** secrets outside Git, an Actuator allow list behind its own chain, an \`InetAddressFilter\` bean, OTP limits, audit events, SBOM scans.

| Situation | Choose |
|---|---|
| Customer reads own order | owner-scoped query, 404 for anyone else |
| Staff-only action | URL rule \`hasRole("STAFF")\`, plus MFA for refunds |
| Browser app with personal data | backend for frontend, \`csrf.spa()\`, \`SameSite=Lax\` cookie |
| Service calls service | client credentials, cached token, \`aud\` = callee |
| Revocation must be immediate | opaque token with introspection, or very short JWTs |
| Feature fetches user-supplied URLs | \`InetAddressFilter.externalAddresses()\`, timeouts, no redirects |

#### Top traps

1. A broad matcher (\`/orders/**\`) above a specific rule silently disables it.
2. \`hasRole("STAFF")\` never matches a bare \`STAFF\` authority.
3. No \`audiences\` property means no audience check.
4. CORS configured only in Spring MVC: the preflight gets 401.
5. \`csrf.disable()\` on a cookie-based app.
6. Signing with a new key before publishing it: 401s after rotation.
7. \`management.endpoints.web.exposure.include=*\` publishes \`heapdump\`.`,
  cheatsheets: [
    {
      id: 'cs-security',
      title: 'Spring Security recipes',
      intro:
        'Working configurations for Spring Security 7.2.1 on Spring Boot 4.2.1, all lambda DSL, taken from the recorded examples of module 8. Starters: `spring-boot-starter-security`, `spring-boot-starter-security-oauth2-resource-server`, `spring-boot-starter-security-oauth2-client`, `spring-boot-starter-security-test`.',
      sections: [
        {
          title: 'Two chains: Actuator and API',
          md: `\`\`\`java
@Bean @Order(1)
SecurityFilterChain actuator(HttpSecurity http) {
    http.securityMatcher(EndpointRequest.toAnyEndpoint())
        .authorizeHttpRequests(auth -> auth
            .requestMatchers(EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)).permitAll()
            .anyRequest().hasRole("OPS"))
        .httpBasic(withDefaults())
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS));
    return http.build();
}

@Bean @Order(2)   // no securityMatcher: must be the last chain
SecurityFilterChain api(HttpSecurity http, OrderOwnerAuthorizationManager orderOwner) {
    http.authorizeHttpRequests(auth -> auth
            .requestMatchers(GET, "/products/**").permitAll()
            .requestMatchers(POST, "/orders/*/refund").hasRole("STAFF")
            .requestMatchers(GET, "/orders/{orderNumber}").access(orderOwner)
            .anyRequest().authenticated())
        .oauth2ResourceServer(o -> o.jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakConverter())))
        .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
        .csrf(csrf -> csrf.disable());   // bearer tokens only
    return http.build();
}
\`\`\`

- Debug: \`logging.level.org.springframework.security=TRACE\` (never left on in production).
- First matching chain wins; an any-request chain before another fails start-up with \`UnreachableFilterChainException\`.`,
        },
        {
          title: 'Resource server: properties and Keycloak roles',
          md: `\`\`\`properties
spring.security.oauth2.resourceserver.jwt.issuer-uri=https://auth.rasoirush.in/realms/rasoi-rush
spring.security.oauth2.resourceserver.jwt.audiences=order-service
spring.security.oauth2.resourceserver.jwt.jws-algorithms=RS256
\`\`\`

\`\`\`java
JwtAuthenticationConverter keycloakConverter() {
    JwtGrantedAuthoritiesConverter scopes = new JwtGrantedAuthoritiesConverter();   // scope -> SCOPE_*
    JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
    converter.setJwtGrantedAuthoritiesConverter(jwt -> {
        Collection<GrantedAuthority> authorities = new ArrayList<>(scopes.convert(jwt));
        Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
        if (realmAccess != null && realmAccess.get("roles") instanceof Collection<?> roles) {
            roles.forEach(r -> authorities.add(new SimpleGrantedAuthority("ROLE_" + r.toString().toUpperCase())));
        }
        return authorities;
    });
    return converter;   // principal = sub
}
\`\`\`

- Defaults: \`exp\`/\`nbf\` with 60 s skew, \`typ\`, \`iss\` (with \`issuer-uri\`); \`aud\` only with \`audiences\`.
- Change the skew: \`@Bean OAuth2TokenValidator<Jwt> skew() { return new JwtTimestampValidator(Duration.ofSeconds(10)); }\`.
- Key rotation: publish the new key, wait more than five minutes (JWK Set cache), sign with it, remove the old key after its last token expires.`,
        },
        {
          title: 'Ownership and method security',
          md: `\`\`\`java
@Component
class OrderOwnerAuthorizationManager implements AuthorizationManager<RequestAuthorizationContext> {
    public AuthorizationResult authorize(Supplier<? extends Authentication> auth, RequestAuthorizationContext ctx) {
        Authentication a = auth.get();
        String number = ctx.getVariables().get("orderNumber");
        boolean owner = a != null && orders.ownerOf(number).map(a.getName()::equals).orElse(false);
        boolean staff = a != null && a.getAuthorities().stream().anyMatch(g -> "ROLE_STAFF".equals(g.getAuthority()));
        return new AuthorizationDecision(owner || staff);
    }
}
\`\`\`

\`\`\`java
@EnableMethodSecurity   // on a @Configuration class
@PreAuthorize("@orderAccess.isOwner(#orderNumber, authentication)")
ResponseEntity<Void> changeAddress(@PathVariable String orderNumber, @RequestBody AddressChange body) { ... }
\`\`\`

- Best for reads and lists: \`findByOrderNumberAndCustomerId(number, jwt.getSubject())\` → 404.
- \`hasRole("STAFF")\` checks \`ROLE_STAFF\`; \`hasAuthority("SCOPE_orders:read")\` checks the exact string.`,
        },
        {
          title: 'Browser apps: BFF, cookies, CSRF, CORS',
          md: `\`\`\`properties
spring.security.oauth2.client.registration.keycloak.client-id=rasoi-bff
spring.security.oauth2.client.registration.keycloak.client-secret=\${RR_BFF_SECRET}
spring.security.oauth2.client.registration.keycloak.scope=openid,profile,orders:read
spring.security.oauth2.client.provider.keycloak.issuer-uri=https://auth.rasoirush.in/realms/rasoi-rush
server.servlet.session.cookie.http-only=true
server.servlet.session.cookie.secure=true
server.servlet.session.cookie.same-site=lax
\`\`\`

\`\`\`java
http.oauth2Login(withDefaults())        // PKCE on by default in Spring Security 7
    .csrf(csrf -> csrf.spa());          // XSRF-TOKEN cookie, X-XSRF-TOKEN header

@Bean   // its presence makes Spring Security add CorsFilter before authentication
UrlBasedCorsConfigurationSource corsConfigurationSource() {
    CorsConfiguration web = new CorsConfiguration();
    web.setAllowedOrigins(List.of("https://shop.rasoirush.in"));
    web.setAllowedMethods(List.of("GET", "POST", "PATCH"));
    web.setAllowedHeaders(List.of("Authorization", "Content-Type"));
    web.setMaxAge(Duration.ofMinutes(30));
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/orders/**", web);
    return source;
}
\`\`\`

\`\`\`bash
# replay a browser preflight
curl -i -X OPTIONS https://api.rasoirush.in/orders/mine -H 'Origin: https://shop.rasoirush.in' \\
  -H 'Access-Control-Request-Method: GET' -H 'Access-Control-Request-Headers: authorization'
\`\`\`

- Keep CSRF on wherever a cookie or HTTP Basic authenticates; switch it off only on bearer-token chains.
- Preflights carry no token, so \`CorsFilter\` must answer them before authentication; a 401 on \`OPTIONS\` is the classic "works in curl, fails in the browser".
- Never combine \`allowCredentials(true)\` with a wildcard origin; list exact origins per environment.`,
        },
        {
          title: 'MFA, one-time tokens and passkeys',
          md: `\`\`\`java
@Configuration
@EnableMultiFactorAuthentication(authorities = {})   // support on, rules decide
class SecurityConfig {
    @Bean
    SecurityFilterChain console(HttpSecurity http) {
        var mfa = AuthorizationManagerFactories.multiFactor()
            .requireFactors(FactorGrantedAuthority.PASSWORD_AUTHORITY, FactorGrantedAuthority.OTT_AUTHORITY)
            .build();
        http.authorizeHttpRequests(auth -> auth
                .requestMatchers("/admin/refunds/**").access(mfa.hasRole("STAFF"))
                .anyRequest().authenticated())
            .formLogin(withDefaults())
            .oneTimeTokenLogin(withDefaults());   // plus a OneTimeTokenGenerationSuccessHandler bean
        return http.build();
    }
}
\`\`\`

- Factors: \`FACTOR_PASSWORD\`, \`FACTOR_OTT\`, \`FACTOR_WEBAUTHN\`, \`FACTOR_BEARER\`, \`FACTOR_X509\`.
- One-time tokens: UUID, five minutes, single use (\`InMemoryOneTimeTokenService\`).
- Passkeys: \`spring-security-webauthn\` and \`http.webAuthn(w -> w.rpName("Rasoi Rush").rpId("rasoirush.in").allowedOrigins("https://rasoirush.in"))\`.`,
        },
        {
          title: 'Tests with spring-security-test',
          md: `\`\`\`java
@WebMvcTest(OrderController.class)
@Import({ SecurityConfig.class, OrderOwnerAuthorizationManager.class, OrderRepository.class })
class OrderSecurityTest {
    @Autowired MockMvcTester mvc;
    @MockitoBean JwtDecoder jwtDecoder;   // the chain needs one; jwt() bypasses it

    @Test
    void anotherCustomerCannotReadAnanyasOrder() {
        assertThat(mvc.get().uri("/orders/RR-PNQ-2027-000123")
                .with(jwt().jwt(j -> j.subject("rohan"))
                           .authorities(new SimpleGrantedAuthority("ROLE_CUSTOMER"))))
            .hasStatus(HttpStatus.FORBIDDEN);
    }
}
\`\`\`

- Other post-processors: \`user("kavya").roles("STAFF")\`, \`csrf()\`, \`oidcLogin()\`, \`opaqueToken()\`; annotation \`@WithMockUser\`.
- Matrix per endpoint: anonymous (401), owner (200), another customer (403 or 404), staff (200).`,
        },
        {
          title: 'Production defaults',
          md: `\`\`\`properties
management.endpoints.web.exposure.include=health,info,prometheus
management.endpoint.health.show-details=when-authorized
management.endpoint.health.roles=OPS
management.endpoint.env.show-values=never
spring.config.import=optional:configtree:/run/secrets/
spring.http.clients.connect-timeout=2s
spring.http.clients.read-timeout=3s
\`\`\`

\`\`\`java
@Bean   // Boot 4.1+: applies to RestClient.Builder and HTTP service clients
InetAddressFilter outboundAddresses() {
    return InetAddressFilter.externalAddresses();   // refuses loopback, private, link-local, metadata
}

@Bean   // publish authorisation denials for the audit trail
AuthorizationEventPublisher authorizationEventPublisher(ApplicationEventPublisher publisher) {
    return new SpringAuthorizationEventPublisher(publisher);
}
\`\`\`

| Status | Meaning in Spring Security |
|---|---|
| 401 + \`WWW-Authenticate: Bearer error="invalid_token"\` | no token, or it failed decoding (see \`error_description\`) |
| 403 + \`error="insufficient_scope"\` | valid token, missing authority |
| 403 "Invalid CORS request" | origin, method or header not allowed |
| 403 on a \`POST\` from the browser | missing or wrong CSRF token |`,
        },
      ],
    },
  ],
  refs: [
    { title: 'Spring Security reference documentation', url: 'https://docs.spring.io/spring-security/reference/index.html' },
    { title: 'OWASP API Security Top 10, 2023 edition', url: 'https://api-security.owasp.org/editions/2023/en/0x11-t10' },
    { title: 'IETF datatracker: The OAuth 2.1 Authorization Framework (Internet-Draft)', url: 'https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/' },
    { title: 'RFC 10017: OAuth 2.0 for Browser-Based Applications', url: 'https://datatracker.ietf.org/doc/html/rfc10017' },
    { title: 'Keycloak Server Administration Guide', url: 'https://www.keycloak.org/docs/latest/server_admin/index.html' },
  ],
};
