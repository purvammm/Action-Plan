// Interview question bank: Security (category `security`).
// One object per question; the shape is described in src/content/README.md and
// checked by tools/lib/schema.mjs (checkInterview). Model answers target Spring Boot 4.2.1,
// Spring Security 7.2.1 and Keycloak 26.8.4, and stay consistent with module 8.
export default [
  {
    id: 'iq-security-01',
    cat: 'security',
    q: 'Authentication and authorisation: where does each one happen in a Spring Boot service?',
    answer: `Authentication establishes who is calling; authorisation decides what that caller may do. In Spring Security they are separate stages of the same request, with different classes and different failure codes.

Authentication happens in an authentication filter near the start of the chain: \`BasicAuthenticationFilter\`, the login filters, or \`BearerTokenAuthenticationFilter\` for a JWT. The filter turns the credentials into an unauthenticated token and hands it to the \`AuthenticationManager\`, normally a \`ProviderManager\`, which asks each \`AuthenticationProvider\` in turn: \`DaoAuthenticationProvider\` checks a password, \`JwtAuthenticationProvider\` verifies a token. The result, a principal plus its authorities, goes into the \`SecurityContextHolder\` for the rest of the request.

Authorisation happens in up to three places. \`AuthorizationFilter\`, last in the chain, applies the URL rules from \`authorizeHttpRequests\`. Method security applies \`@PreAuthorize\` on service methods. And code that loads data applies object-level checks, such as an owner-scoped query. A failed authentication becomes a 401 through the \`AuthenticationEntryPoint\`; a refused, authenticated caller gets a 403 from the \`AccessDeniedHandler\`. \`ExceptionTranslationFilter\` chooses between them.

With OAuth, Keycloak does most of the authentication work: it checks Ananya's password and second factor, and \`order-service\` only verifies the token. Authorisation never leaves the service, because only \`order-service\` knows that \`RR-PNQ-2027-000123\` is Ananya's order.`,
    why: `The interviewer is checking whether you can map the two concepts onto the framework. A 3 gives the textbook pair, "who you are" and "what you may do". A 4 names the components on each side (filter, \`AuthenticationManager\`, provider, \`SecurityContextHolder\`; \`AuthorizationFilter\`, method security, object checks) and knows the identity provider authenticates while the service still authorises. The trap is treating a valid token as permission. [Lesson 8.2](#/learn/m08/l8-2) traces both stages.`,
    followUps: [
      {
        q: 'What is inside the `Authentication` object once a request is authenticated?',
        a: `The principal (a \`UserDetails\` for a password login, a \`Jwt\` for a resource server, whose name is the \`sub\` claim), the credentials (erased after success), the granted authorities such as \`ROLE_CUSTOMER\` and \`SCOPE_orders:read\`, and details such as the remote address. Spring Security 7 adds a factor authority, for example \`FACTOR_BEARER\`. Note that the anonymous token also reports \`isAuthenticated() == true\`, so check the principal, not that flag.`,
      },
      {
        q: 'Why does code in an `@Async` method see no logged-in user?',
        a: `The \`SecurityContextHolder\` keeps the context in a \`ThreadLocal\` by default, so a task running on another thread starts with an empty context. Wrap the executor in \`DelegatingSecurityContextExecutor\`, or better, pass the user's ID into the task as an argument, so background work does not depend on the security context of a request that may already have finished.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'The opening question of most Spring Security question banks and Java back-end screens',
    modules: ['m08'],
  },
  {
    id: 'iq-security-02',
    cat: 'security',
    q: 'Walk through the Spring Security filter chain for a request carrying a JWT.',
    answer: `Take Ananya's app calling \`GET /orders/mine\` with \`Authorization: Bearer eyJ...\`. Tomcat hands the request to Boot's \`DelegatingFilterProxy\`, which delegates to the \`FilterChainProxy\` bean. It applies the \`HttpFirewall\` and picks the first \`SecurityFilterChain\` whose matcher fits, here the stateless API chain; the request never meets another chain's filters.

Inside the chain the order is fixed. \`SecurityContextHolderFilter\` starts with an empty context, because the chain keeps no session. \`CsrfFilter\` lets the request pass, since the resource-server configuration exempts requests that carry a bearer token. \`BearerTokenAuthenticationFilter\` does the work: \`DefaultBearerTokenResolver\` reads the header (never the query string by default), and the \`ProviderManager\` hands the token to \`JwtAuthenticationProvider\`. Its \`NimbusJwtDecoder\` finds the key by \`kid\` in the cached JWK Set, verifies the signature with an allowed algorithm, and runs the validators: \`exp\` and \`nbf\` with 60 seconds of skew, \`iss\`, and \`aud\` only if I configured \`audiences\`. \`JwtAuthenticationConverter\` maps scopes to \`SCOPE_\` authorities and, with my converter, Keycloak realm roles to \`ROLE_\` ones, and the \`JwtAuthenticationToken\`, named after \`sub\`, goes into the \`SecurityContextHolder\`.

\`AuthorizationFilter\` checks the URL rule, say \`hasAuthority("SCOPE_orders:read")\`. A bad token gets 401 with \`WWW-Authenticate: Bearer error="invalid_token"\`; a valid token without the scope gets 403 \`insufficient_scope\`. Then come \`DispatcherServlet\`, method security and the owner-scoped query. When the response leaves, the context is cleared, so the thread's next request starts clean.`,
    why: `This checks whether you know the real classes and their order, not "a filter validates the token". A 3 names \`BearerTokenAuthenticationFilter\` and "checks the signature". A 4 explains chain selection, why CSRF is skipped, how the decoder picks the key and which validators run (with \`aud\` opt-in), the 401 and 403 split, and that ownership is checked after the chain. The trap is saying the service calls Keycloak per request. [Lesson 8.5](#/learn/m08/l8-5) records the trace.`,
    followUps: [
      {
        q: 'Where does the time go if this chain looks slow in a trace?',
        a: `Rarely in the filters. The first token after start-up, or a token with an unknown \`kid\`, makes the decoder download the JWK Set from Keycloak, which shows up as one slow request. After that, validation is a local signature check, cheap next to any database call. A custom \`AuthorizationManager\` that loads the order adds a query per request, and Spring Security's observations produce spans that show time spent before the controller.`,
      },
      {
        q: 'What changes if the token is opaque instead of a JWT?',
        a: `The same filter reads the header, but \`OpaqueTokenAuthenticationProvider\` sends the token to the issuer's RFC 7662 introspection endpoint on each request instead of decoding it locally. Revocation becomes immediate and claims stay private, but every request pays a network call and fails when the issuer is down, so teams cache introspection results for a few seconds.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Very often',
    freqNote: 'A standard Spring Security deep-dive question; the JWT authentication flow is a staple of Spring Boot interview reports and question banks',
    modules: ['m08'],
    mustInclude: 18,
  },
  {
    id: 'iq-security-03',
    cat: 'security',
    q: 'Roles, authorities and scopes: what is the difference in Spring Security?',
    answer: `Spring Security only knows authorities: plain strings attached to the \`Authentication\`. Roles and scopes are naming conventions on top of them, and they answer different questions.

A role describes the user and is an authority with the \`ROLE_\` prefix. \`hasRole("STAFF")\` adds the prefix and looks for \`ROLE_STAFF\`; passing \`"ROLE_STAFF"\` to \`hasRole\` fails at start-up with a message telling you to use \`hasAuthority\`. A scope comes from the token's \`scope\` claim and limits what the client application may do on the user's behalf. The default \`JwtAuthenticationConverter\` turns \`orders:read\` into \`SCOPE_orders:read\`, which you check with \`hasAuthority\`. Kavya in support has \`ROLE_STAFF\`; the rider app was granted \`orders:read\`. A sensitive endpoint can need both: the right client and the right user.

The production trap is mapping. Keycloak puts realm roles in \`realm_access.roles\`, which the default converter ignores, so you add a converter that emits \`ROLE_\` plus the upper-cased name. Without the prefix, every \`hasRole("STAFF")\` rule returns 403 for every staff member, which is exactly the recorded \`kavya [STAFF] -> 403\` row. A \`RoleHierarchy\` bean such as \`ROLE_ADMIN > ROLE_STAFF\` lets one role imply another, and Spring Security 7 adds factor authorities such as \`FACTOR_PASSWORD\` for multi-factor rules.

I keep roles few and coarse. Ownership is never a role: "Ananya's orders" belongs in a query, not in a thousand authorities.`,
    why: `The interviewer checks the mechanics behind the vocabulary. A 3 says roles are groups of permissions. A 4 explains the \`ROLE_\` prefix behaviour, where scopes come from and that they restrict the client rather than the user, and spots the Keycloak mapping trap. The trap is modelling ownership or per-store access as hundreds of roles. [Lesson 8.3](#/learn/m08/l8-3) records the prefix bug.`,
    followUps: [
      {
        q: 'How do you check a scope in an authorisation rule?',
        a: `With \`hasAuthority("SCOPE_orders:read")\`, or \`OAuth2AuthorizationManagers.hasScope("orders:read")\`, which adds the \`SCOPE_\` prefix for you. \`hasRole("orders:read")\` would look for \`ROLE_orders:read\` and never match. To change the prefix or the claim, set \`spring.security.oauth2.resourceserver.jwt.authority-prefix\` and \`authorities-claim-name\`, but keep the convention identical across services.`,
      },
      {
        q: 'Why is a role check not enough to protect `GET /orders/{orderNumber}`?',
        a: `Because Ananya and Rohan are both customers, so \`hasRole("CUSTOMER")\` lets each read the other's orders. A role says what kind of user is calling, not which objects belong to them. Ownership needs the data: an owner-scoped query, a custom \`AuthorizationManager\` that reads the path variable, or \`@PreAuthorize\` calling a bean.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'A common follow-up in Spring Security rounds, especially once OAuth2 resource servers come up',
    modules: ['m08'],
  },
  {
    id: 'iq-security-04',
    cat: 'security',
    q: 'A signed-in customer reads another customer\'s order by changing the number in the URL. Where do you fix it, and how do you prove the fix?',
    answer: `This is BOLA, broken object level authorisation, the first item of the OWASP API Security Top 10: authentication worked, but nothing tied \`RR-PNQ-2027-000123\` to the caller. URL rules cannot fix it, because they see paths and authorities, not who owns a row. The check belongs where the order is loaded, and I choose among four places.

An owner-scoped query, \`findByOrderNumberAndCustomerId(number, jwt.getSubject())\`, is my default for reads and lists: a foreign order looks missing, so the answer is 404, and no caller can forget the check. A custom \`AuthorizationManager<RequestAuthorizationContext>\` on the route reads the \`{orderNumber}\` path variable and checks the owner centrally, at the cost of an extra lookup and a 403. \`@PreAuthorize("@orderAccess.isOwner(#orderNumber, authentication)")\` puts the rule on the use case, though the compiler never checks the SpEL. \`@PostAuthorize\` suits reads only, because the method has already run when it refuses. Whichever I pick, identity comes from the token's \`sub\`, never from a parameter or an \`X-Customer-Id\` header.

To prove it, I write the failing test first with \`spring-security-test\`: Rohan's \`jwt()\` gets 404 for Ananya's order, Ananya gets 200, staff get 200, anonymous gets 401, and the same matrix runs for every endpoint that takes an ID. In production I log the principal and order number on each access and alert when one user collects many 404s across order numbers, which looks like enumeration.`,
    why: `Interviewers use this to see whether you separate function-level rules from object-level ones. A 3 adds a role check or an \`if\` in the controller. A 4 picks an enforcement point for a reason, takes identity from the token, returns 404 on purpose, and proves the fix with a two-user test matrix in CI. The trap is switching to UUIDs and calling it fixed: IDs leak through links, logs and screenshots. See [lesson 8.1](#/learn/m08/l8-1).`,
    followUps: [
      {
        q: 'Meera\'s husband should see the household\'s orders too. How does the check change?',
        a: `Ownership becomes a relationship. The query joins orders to a household membership table, still inside \`order-service\`, and the tests use one user inside the household and one outside. When sharing rules multiply (corporate buyers and approvers, store managers per dark store), teams move to attribute- or relationship-based authorisation, but the enforcement point stays in the service that loads the data.`,
      },
      {
        q: 'How is BOPLA different from BOLA?',
        a: `BOPLA, broken object property level authorisation, concerns fields of an object you may access: returning \`paymentRef\` or \`riderPhone\` to a customer, or binding \`status\` and \`totalPaise\` from a request body. The fix is a response record that lists the visible fields and a request record that lists the changeable ones, so a forbidden field cannot be returned or bound at all.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Often',
    freqNote: 'Usually asked as "how do you stop users reading each other\'s data"; the OWASP name BOLA comes up in security-focused and API design rounds',
    modules: ['m08', 'm09'],
  },
  {
    id: 'iq-security-05',
    cat: 'security',
    q: 'How does `@PreAuthorize` work, and why can it silently do nothing?',
    answer: `\`@EnableMethodSecurity\` registers Spring AOP advisors for \`@PreAuthorize\`, \`@PostAuthorize\`, \`@PreFilter\` and \`@PostFilter\`; \`prePostEnabled\` is on by default. Each annotated bean gets a proxy, and before the method runs the interceptor evaluates the SpEL expression against the current \`Authentication\`. Expressions can check authorities (\`hasAuthority('SCOPE_orders:write')\`), call beans with \`@\`, and read parameters by name with \`#\`, which needs the \`-parameters\` compiler flag that Boot's parent POM sets. A \`false\` result throws \`AuthorizationDeniedException\`, which \`ExceptionTranslationFilter\` turns into a 403, or a 401 for an anonymous caller.

Because it is a proxy, the usual proxy rules from [lesson 2.4](#/learn/m02/l2-4) decide whether the check runs at all. It silently does nothing when \`@EnableMethodSecurity\` is missing, because the annotation is then only metadata; when a method of the same class calls the annotated method, because self-invocation bypasses the proxy; when the method is private or final, because the proxy cannot intercept it; and when the object was created with \`new\` instead of by Spring. \`@PostAuthorize\` on a method that writes is a different failure: the check runs after the change.

My habits: annotate public methods on service beans, keep expressions short by delegating to a bean such as \`@orderAccess.isOwner(#orderNumber, authentication)\`, and write a test that expects 403 for every annotated method. That one test catches all four silent failures. At Rasoi Rush, changing the delivery address of \`RR-PNQ-2027-000123\` is guarded this way.`,
    why: `This checks whether you connect method security to proxies. A 3 explains the annotation and SpEL. A 4 explains the advisor and proxy mechanism, lists the ways it is bypassed (no enabling annotation, self-invocation, private or final methods, objects created with \`new\`), and proves each rule with a test that expects a refusal. The trap is relying on \`@PostAuthorize\` to protect a method that writes.`,
    followUps: [
      {
        q: '`@PreAuthorize` or URL rules in `authorizeHttpRequests`?',
        a: `Both, for different jobs. URL rules are coarse and visible in one place: staff-only paths, a scope per route, \`denyAll()\` for anything unmatched. Method security sits on use cases that several endpoints share, and it can see arguments, so it suits ownership checks through a bean call. It also protects the method whichever controller calls it.`,
      },
      {
        q: 'When should you avoid `@PostFilter`?',
        a: `On anything large. \`@PostFilter("filterObject.customerId == authentication.name")\` removes elements from the returned collection in memory after the method has run, so the database still loads every order and page counts come out wrong. It is acceptable for short lists; for order history, put the owner condition into the query and let the database do the filtering.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'Method-level security annotations appear in most Spring Security question banks',
    modules: ['m08', 'm02'],
  },
  {
    id: 'iq-security-06',
    cat: 'security',
    q: 'Authorisation code with PKCE vs client credentials: when is each used?',
    answer: `The deciding question is whether a person is involved. Authorisation code with PKCE is for a user signing in through an app; client credentials is for a service acting as itself.

In the code flow, the \`rasoi-web\` app redirects Ananya to Keycloak with a \`code_challenge\`, the SHA-256 hash of a random verifier it keeps. She authenticates on Keycloak's own page, so the app never sees her password or OTP. The app receives a single-use code and redeems it on the back channel together with the verifier. It gets an access token for \`order-service\` (\`sub\` is Ananya, \`scope\` includes \`orders:read\`), an ID token for itself and a refresh token. PKCE binds the code to the app instance that started the login, so an intercepted code is useless. It is required for public clients such as single-page and mobile apps, recommended for confidential ones, and Spring Security 7 sends it by default.

In client credentials, \`order-service\` authenticates at the token endpoint with its own secret or a signed JWT (\`private_key_jwt\`) and gets a short-lived token whose \`sub\` is its service account and whose \`aud\` is \`inventory-service\`. There is no refresh token; it asks again before expiry. In Spring that is an OAuth2 client registration with \`authorization-grant-type=client_credentials\` plus an \`OAuth2ClientHttpRequestInterceptor\` on the \`RestClient\`, which caches the token instead of fetching one per call.`,
    why: `This checks whether you choose grants by who is acting and know what each token contains. A 3 says "PKCE for front ends, client credentials for back ends". A 4 explains what PKCE defends against (code interception and injection), why client credentials returns no refresh token, how the audience gets set, and that service tokens are cached. The trap is proposing the password grant, which OAuth 2.1 removes. See [lesson 8.4](#/learn/m08/l8-4).`,
    followUps: [
      {
        q: 'Can a service use client credentials to call an API on a user\'s behalf?',
        a: `It can make the call, but the token says \`order-service\`, not Ananya, so the callee can no longer check her rights and its audit trail shows only the service. That is acceptable when the caller has already authorised the action. Where the callee must enforce the user's rights, use token exchange or relay her token if its audience allows it.`,
      },
      {
        q: 'Where does the device authorisation grant fit?',
        a: `For a person on a device without a usable browser, such as the kitchen display in the Baner dark store. The device shows a short code, a staff member approves it on a phone, and the device polls the token endpoint until the approval arrives. It is still a user flow; only the sign-in moves to another device.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: 'OAuth2 grant types are a frequent question in Spring Security and microservices security rounds',
    modules: ['m08'],
    mustInclude: 19,
  },
  {
    id: 'iq-security-07',
    cat: 'security',
    q: 'Is OAuth 2.1 a standard yet, and what does it change compared with OAuth 2.0?',
    answer: `No. OAuth 2.1 is still an IETF Internet-Draft: \`draft-ietf-oauth-v2-1-18\` was published on 11 December 2026 and expires in June 2027. It is not an RFC, so I do not quote it as one.

It consolidates OAuth 2.0 (RFC 6749 and RFC 6750) with a decade of security fixes, and most of those fixes are already required by RFC 9700, the OAuth 2.0 Security Best Current Practice published in January 2025. The changes that matter in practice: PKCE is required for the authorisation code flow for every client; redirect URIs are compared by exact string; the implicit grant and the resource-owner password grant are removed; bearer tokens never travel in query strings; and refresh tokens for public clients are either sender-constrained or rotated on every use.

So I design against RFC 9700 today, because it is a published standard and says almost the same thing. Spring Security 7 already follows it: PKCE by default for authorisation code clients and no support for the password grant. Identity providers vary, though. Keycloak 26.8.4 still lists \`implicit\` and \`password\` in its discovery document, so I check that every client has them switched off rather than trusting a version label.

At Rasoi Rush, the web shop, the rider app and the support console all use the code flow with PKCE, services use client credentials, and no client has the password grant enabled.`,
    why: `A small question that tests precision. A 3 lists the removed grants. A 4 states the status correctly, names RFC 9700 as the document you can cite and build against now, and checks the identity provider's client settings. The trap is calling OAuth 2.1 "the new standard", or claiming it requires JWT access tokens; the token format is still the issuer's choice. [Lesson 8.4](#/learn/m08/l8-4) has the dates.`,
    followUps: [
      {
        q: 'Why was the implicit grant removed?',
        a: `It returned the access token in the URL fragment of a redirect, where browser history, referrer headers, logs and injected scripts could pick it up, and the client could not prove the token was issued to it. The authorisation code flow with PKCE gives a browser app the same ability without ever putting the token in a URL.`,
      },
      {
        q: 'What does a sender-constrained refresh token mean?',
        a: `A token that only works together with a key the client holds: with mutual TLS the token carries the certificate's thumbprint, and with DPoP (RFC 9449) the client signs a proof for each request. A stolen token without the key is useless. Rotation is the alternative: each refresh returns a new refresh token and invalidates the old one, so reuse is detected.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Concept',
    freq: 'Rarely',
    freqNote: 'Rarely asked directly; it comes up as a follow-up in OAuth2 discussions and in security-heavy roles',
    modules: ['m08'],
  },
  {
    id: 'iq-security-08',
    cat: 'security',
    q: 'Which checks must a resource server run on every JWT, and which ones does Spring Boot leave to you?',
    answer: `Signature, algorithm, issuer, audience, time window and token type, with the key always chosen by the server.

Boot's \`NimbusJwtDecoder\` covers most of them. It picks the key by \`kid\` from the issuer's JWK Set, never from a key or URL inside the token header. It accepts only the algorithms in \`jws-algorithms\` (default \`RS256\`), so an \`alg: none\` token or an HS256 token signed with the published RSA public key fails. With \`issuer-uri\` set it checks \`iss\`, and \`JwtTimestampValidator\` checks \`exp\` and \`nbf\` with 60 seconds of skew, plus the \`typ\` header.

Three things are left to you. First, the audience: without \`spring.security.oauth2.resourceserver.jwt.audiences=order-service\` there is no \`aud\` check at all, so \`order-service\` accepts a token minted for \`catalogue-service\`, or an ID token whose audience is the web client. Second, claim mapping: Keycloak's realm roles need a converter. Third, the principal: keep \`sub\`, a stable ID, not \`preferred_username\` or \`email\`, which can change.

Key rotation is where this meets production. The decoder caches the JWK Set (five minutes by default) and downloads it again when a token names an unknown \`kid\`. So rotate in order: publish the new key next to the old one, wait longer than every cache, start signing with it, and remove the old key only after its last token has expired. Signing before publishing, or a service pinned to one \`public-key-location\`, produces the classic "401s after rotation" incident. A metric per \`error_description\` tells you which check is failing.`,
    why: `This separates people who configured a resource server from people who debugged one. A 3 lists signature and expiry. A 4 knows the audience check is opt-in, why the algorithm comes from configuration, how the JWK Set cache reacts to an unknown \`kid\`, and the publish, wait, sign order of a rotation. The trap is widening the clock skew to make 401s disappear, which extends every stolen token's life by the same amount.`,
    followUps: [
      {
        q: 'After a rotation, only some services return 401. What differs between them?',
        a: `Look for services that do not use the JWK Set at all, such as one pinned to a single \`public-key-location\`, or that cannot reach Keycloak's JWKS endpoint from their network, so the download on an unknown \`kid\` fails. Their \`error_description\` says no matching key was found, and the token's \`kid\` names the new key.`,
      },
      {
        q: 'Why must an API reject ID tokens?',
        a: `An ID token tells the client who signed in, and its audience is the client ID, such as \`rasoi-web\`. An API that accepts it lets any holder of a user's ID token call it. The audience check rejects it, and RFC 9068's \`typ: at+jwt\` header is a second guard where the issuer sets it, which Keycloak's tokens do not.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Concept',
    freq: 'Sometimes',
    freqNote: 'JWT validation details come up in security deep dives; key-rotation incidents are a common production follow-up',
    modules: ['m08'],
  },
  {
    id: 'iq-security-09',
    cat: 'security',
    q: 'How do you revoke a JWT, for example when a user logs out or a staff account is disabled?',
    answer: `Strictly, you cannot recall a self-contained JWT: each resource server validates it with the issuer's public key and never asks the issuer, so it stays valid until \`exp\`. I design around that instead of pretending otherwise.

First, I bound the window. Access tokens live minutes, not hours: Keycloak's default is 300 seconds, and 5 to 15 minutes is common. Refresh tokens are revocable at the issuer, so logging out ends the Keycloak session, the next refresh fails, and the user is out within one access-token lifetime. Refresh-token rotation makes a stolen refresh token visible, because two parties end up presenting the same one.

Second, where minutes matter, I add a check on that route only. A refund approved by a support agent who was disabled two minutes ago is the Rasoi Rush example. Either the refund endpoint accepts opaque tokens and introspects them (RFC 7662), or a custom \`OAuth2TokenValidator<Jwt>\` checks a deny list of disabled subjects in Valkey, fed by Keycloak admin events, with each entry expiring when the longest token could.

Third, sender-constrained tokens (DPoP or mutual TLS) make a stolen token useless without the client's key.

Each option has a price. Introspection adds a network call per request and couples availability to Keycloak; a deny list adds a lookup and a feed that must not lag; short lifetimes add refresh traffic. I write the choice down per endpoint: five-minute JWTs for customer APIs, MFA plus the deny list for the refund console.`,
    why: `This checks whether you understand what "stateless" costs. A 3 says "blacklist the token in Redis" for every request. A 4 explains why JWTs cannot be recalled, bounds the exposure with lifetimes and refresh-token revocation, and adds introspection or a deny list only where the business needs it, with the cost named. The trap is making access tokens last hours to avoid writing refresh logic.`,
    followUps: [
      {
        q: 'What does logging out of a backend for frontend actually do?',
        a: `It invalidates the server-side session and the tokens stored with it, then redirects the browser to Keycloak's end-session endpoint (\`OidcClientInitiatedLogoutSuccessHandler\`), so the single sign-on session ends as well; otherwise the next login is silent. Access tokens already sent to services stay valid until they expire, which is why they are short.`,
      },
      {
        q: 'Why not check every token against a database table?',
        a: `Then you have rebuilt server sessions with extra steps: a lookup on every request, a store that must be highly available, and the size of a JWT without its benefit. If every request genuinely needs a revocation check, opaque tokens with a few seconds of cached introspection are the honest design.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Trade-off',
    freq: 'Often',
    freqNote: '"How do you invalidate a JWT?" is a classic follow-up whenever a candidate describes stateless tokens',
    modules: ['m08'],
  },
  {
    id: 'iq-security-10',
    cat: 'security',
    q: 'Sessions or tokens for the Rasoi Rush web shop, and what is a backend for frontend?',
    answer: `For a browser app that shows personal data, I use a backend for frontend: the browser holds a session cookie, and the tokens stay on the server.

A BFF is a small server-side application that acts as a confidential OAuth client for one front end. \`oauth2Login\` runs the authorisation code flow with PKCE against Keycloak, the access and refresh tokens are stored server-side by an \`OAuth2AuthorizedClientService\`, and the browser receives only a cookie marked \`HttpOnly\`, \`Secure\` and \`SameSite=Lax\`, ideally with the \`__Host-\` name prefix. The shop calls the BFF, and the BFF relays the access token as a bearer header to \`order-service\`.

The reason is script injection. Any injected script can read tokens from \`localStorage\` and send them elsewhere; tokens kept in memory are harder to steal, but a script can still use them or start new flows silently. RFC 10017, *OAuth 2.0 for Browser-Based Applications* (August 2026), ranks the BFF as the safest pattern because there is no token in the browser to steal.

The costs move with the cookie. CSRF protection becomes mandatory, so the BFF uses \`csrf.spa()\`. The BFF holds state, so several replicas need Spring Session in Valkey and a shared store for authorised clients such as \`JdbcOAuth2AuthorizedClientService\`. And it is one more component on every request. The services behind it stay stateless resource servers that validate JWTs, and the mobile app uses PKCE directly with tokens in the platform's secure storage.`,
    why: `This checks whether you see "sessions or tokens" as a question of who holds the credential and which attacks follow. A 3 says JWTs are stateless and scale better. A 4 explains the script-injection risk of tokens in the browser, the BFF's cookie flags, and the CSRF and state costs it brings, and keeps the services behind it stateless. The trap is "store the JWT in \`localStorage\`" as the default. See [lesson 8.6](#/learn/m08/l8-6).`,
    followUps: [
      {
        q: 'Doesn\'t a server-side session break horizontal scaling?',
        a: `Only if it lives in one JVM. Spring Session with Valkey shares sessions across BFF replicas at the cost of one fast lookup per request, and only the thin BFF tier holds state; the services behind it stay stateless. Align the session timeout with the refresh token's lifetime so users are not signed out early.`,
      },
      {
        q: 'When are tokens in the browser acceptable?',
        a: `For low-risk data, or a team that cannot run a BFF: a public client with PKCE that keeps short-lived tokens in memory only, never in \`localStorage\`, behind a strict Content Security Policy. For addresses and order history I would still choose the BFF, because one script-injection bug would otherwise expose every signed-in customer.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Often',
    freqNote: '"Session or JWT?" is one of the most common Spring Security discussion questions; the backend for frontend is the modern follow-up',
    modules: ['m08', 'm11'],
  },
  {
    id: 'iq-security-11',
    cat: 'security',
    q: 'When do you need CSRF protection, and why is it usually off for JWT APIs?',
    answer: `You need it whenever the browser attaches the credential by itself. Cross-site request forgery needs two ingredients: an ambient credential (a session cookie, HTTP Basic, a client certificate) and a state-changing request that a page on another site can trigger. With both, a hidden form on a scam site can make Ananya's browser \`POST\` to the shop's cancel endpoint with her cookie attached.

Spring Security's defence is on by default. \`CsrfFilter\` demands a token on every \`POST\`, \`PUT\`, \`PATCH\` and \`DELETE\`. The token is kept in the session (\`HttpSessionCsrfTokenRepository\`), or with \`csrf.spa()\` in Spring Security 7 in a readable \`XSRF-TOKEN\` cookie that the app copies into an \`X-XSRF-TOKEN\` header. The attacker's page can read neither, and the value sent to the page is XOR-masked on each response against BREACH. \`SameSite=Lax\` cookies block most cross-site \`POST\`s, but not requests from a compromised sibling such as \`blog.rasoirush.in\` (same site), not state-changing \`GET\`s, and not older browsers, so I keep both.

A JWT API authenticated only by the \`Authorization\` header has nothing to forge: no browser adds that header on its own, and another site cannot read the token. So CSRF is off there, and \`oauth2ResourceServer\` already exempts requests that carry a bearer token. The condition is the word "only". The moment the same endpoint also accepts a cookie or Basic credentials, CSRF matters again. At Rasoi Rush, \`web-bff\` keeps CSRF on with \`csrf.spa()\`; the API chain of \`order-service\` turns it off.`,
    why: `The interviewer is checking that you tie CSRF to how a request is authenticated, not to "REST" or "JSON". A 3 says to disable it for stateless APIs. A 4 names the ambient-credential condition, explains what \`SameSite\` does not cover, and spots the hybrid case where a token sits in a cookie. The trap is \`csrf.disable()\` on a cookie-based application because its endpoints speak JSON. See [lesson 8.6](#/learn/m08/l8-6).`,
    followUps: [
      {
        q: 'Is a JWT stored in a cookie still safe from CSRF?',
        a: `No. If the browser sends the token in a cookie and a filter reads it from there, the token is an ambient credential like a session ID, and cross-site requests carry it. You need CSRF protection and \`SameSite\` again, and you have lost the main advantage over a plain session cookie.`,
      },
      {
        q: 'Does CORS protect against CSRF?',
        a: `Not reliably. CORS controls whether a page may read a response, not whether the browser sends the request. A simple cross-site form \`POST\` goes out without any preflight, and its side effect happens even though the attacker never sees the reply. CSRF tokens and \`SameSite\` cookies are the controls for forgery.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Concept',
    freq: 'Often',
    freqNote: 'CSRF appears in nearly every Spring Security question bank; the JWT angle is the usual follow-up',
    modules: ['m08'],
    mustInclude: 20,
  },
  {
    id: 'iq-security-12',
    cat: 'security',
    q: 'Why does a call work in curl but fail CORS in the browser?',
    answer: `Because CORS is enforced by the browser, and curl is not a browser. Curl sends no \`Origin\` header, never preflights and shows you every response. A browser applies the same-origin policy: a page from \`http://localhost:5173\` may read responses only from its own scheme, host and port unless the response's \`Access-Control-Allow-Origin\` names that origin. For a request with an \`Authorization\` header, a JSON content type or a method such as \`PATCH\`, it first sends an \`OPTIONS\` preflight carrying \`Access-Control-Request-Method\` and \`Access-Control-Request-Headers\`, and no credentials.

In Spring the most common cause is ordering. CORS was declared only in Spring MVC (\`@CrossOrigin\` or \`addCorsMappings\`), so the token-less preflight reached Spring Security's authentication first and got 401. The browser reports that as a CORS error and never sends the real \`GET\`. The fix is a \`UrlBasedCorsConfigurationSource\` bean, or \`http.cors(...)\`, so Spring Security's \`CorsFilter\` answers the preflight before authentication. Other causes: the origin differs by scheme or port, a custom header such as \`X-Correlation-Id\` is missing from the allowed headers, \`allowCredentials(true)\` meets a wildcard origin, or a proxy strips the headers.

I debug by replaying the preflight and reading its status:

\`\`\`bash
curl -i -X OPTIONS https://api.rasoirush.in/orders/mine \\
  -H "Origin: http://localhost:5173" \\
  -H "Access-Control-Request-Method: GET" \\
  -H "Access-Control-Request-Headers: authorization"
\`\`\`

A 401 or 403 means security answered first; a 200 without the allow headers means the configuration does not match. And CORS is not access control: it protects users' browsers, not the API.`,
    why: `This is a debugging question, so the interviewer listens for a method. A 3 says "add \`@CrossOrigin\`". A 4 explains the preflight, why it carries no token, why Spring Security must answer it before authentication, and replays it with curl to see the real status. The trap is \`allowedOriginPatterns("*")\` together with credentials to make the error go away, which trusts every website with your users' sessions. [Lesson 8.6](#/learn/m08/l8-6) records both modes.`,
    followUps: [
      {
        q: 'Why does the 401 for an expired token also need CORS headers?',
        a: `Without \`Access-Control-Allow-Origin\` on the error response, the page cannot read it, so the app sees a generic network failure instead of a 401 and cannot send the user back to sign in. Spring Security's \`CorsFilter\` runs before authentication, so its headers are present on error responses too.`,
      },
      {
        q: 'How would serving the shop and the API from one origin help?',
        a: `If the browser loads the shop and calls the API through the same origin, for example the BFF at \`https://rasoirush.in\` with the API under \`/api\`, every call is same-origin. There is no preflight and no CORS configuration to get wrong, which is the simplest fix wherever the architecture allows it.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Debugging',
    freq: 'Often',
    freqNote: 'Browser-only CORS errors are a classic Spring Boot debugging question in interview reports and on Q&A sites',
    modules: ['m08'],
    mustInclude: 21,
  },
  {
    id: 'iq-security-13',
    cat: 'security',
    q: 'How should a Spring service store passwords, and how do you migrate a table of old MD5 hashes?',
    answer: `As a slow, salted, adaptive hash, never as the password and never as a fast digest. In Spring that means \`DelegatingPasswordEncoder\` from \`PasswordEncoderFactories\`: new passwords are stored as \`{bcrypt}\` at strength 10, about 70 ms per hash in the course's recorded run, and the \`{id}\` prefix lets one column hold several formats while you migrate. bcrypt is a sound default, but it reads only the first 72 bytes of a password. Argon2id is memory-hard, which makes GPU cracking dearer; Spring's \`Argon2PasswordEncoder\` needs BouncyCastle, and its \`v5_8\` defaults of 16 MiB and 2 passes sit below OWASP's minimum of 19 MiB. Because the default factory flags \`{argon2}\` hashes for an upgrade back to bcrypt, making Argon2id the default needs your own \`DelegatingPasswordEncoder("argon2", encoders)\`. PBKDF2 is the choice under FIPS 140 rules.

For the MD5 table, I migrate without a big bang. A Flyway migration prefixes the existing values with \`{MD5}\`, so they still verify. A \`UserDetailsPasswordService\` lets \`DaoAuthenticationProvider\` store a bcrypt hash on each successful login, because \`upgradeEncoding\` returns \`true\` for every other format. After a deadline, accounts that never logged in get a forced reset; unsalted MD5 should be treated as already cracked.

Hashing costs CPU on purpose: at 70 ms, one core checks about 14 logins a second, so login and OTP endpoints need rate limits or a credential-stuffing burst becomes a denial of service. Better still, let Keycloak own passwords, so services never see one.`,
    why: `This checks that you know why password hashing differs from ordinary hashing and can migrate safely. A 3 says "use BCrypt". A 4 explains the prefix and upgrade-on-login mechanism, the 72-byte limit, Argon2 tuning, and the CPU cost of each login. The trap is "encrypting" passwords, or adding a salt to SHA-256 and calling it done. [Lesson 8.2](#/learn/m08/l8-2) records the upgrade.`,
    followUps: [
      {
        q: 'Why is SHA-256 with a salt the wrong choice for passwords?',
        a: `It is fast by design. A salt defeats precomputed tables, but an attacker with the table still tests billions of SHA-256 guesses a second on GPUs. Password hashes are deliberately slow and tunable, with bcrypt's work factor or Argon2's memory and passes, so each guess costs real time and memory, and you raise the cost as hardware improves.`,
      },
      {
        q: 'Would you add a pepper?',
        a: `Only with a real secret store. A pepper is a secret mixed into every hash and kept outside the database, in a vault or an HSM, so a dumped table alone cannot be cracked. It helps against SQL-injection dumps, but it adds key management and a rotation problem, and OWASP treats it as defence in depth rather than a replacement for a slow hash.`,
      },
    ],
    difficulty: 'Medium',
    type: 'Design',
    freq: 'Sometimes',
    freqNote: 'Password encoding and salting are standard question-bank items; senior rounds ask about migration and cost',
    modules: ['m08'],
  },
  {
    id: 'iq-security-14',
    cat: 'security',
    q: 'Merchants import product images by URL. What is the SSRF risk, and how do you close it in Spring Boot 4?',
    answer: `SSRF, server-side request forgery, is your server fetching an address the attacker chose. The image import in \`catalogue-service\` fetches whatever URL a merchant pastes, so it can be pointed at \`http://169.254.169.254/...\`, the cloud metadata service that hands out the pod's credentials, at the Actuator on \`localhost\`, or at internal services in \`10.x\` that trust their network.

String checks fail. One host has many spellings (\`2130706433\`, \`[::ffff:127.0.0.1]\`), a public-looking DNS name can resolve to a private address, the answer can change between your check and the connection (DNS rebinding), and a harmless URL can redirect inside. So the decision must be made on the resolved address, at connection time.

Boot 4.1 added exactly that. Declare one \`InetAddressFilter\` bean, for example \`InetAddressFilter.externalAddresses()\`, and every auto-configured client (\`RestClient.Builder\`, HTTP service groups) checks the resolved address when it connects, on redirects too, and throws \`FilteredHostException\` otherwise. Then layer the usual limits for untrusted URLs: connect and read timeouts, a maximum body size, a content-type check, \`spring.http.clients.redirects=dont-follow\` where redirects are not needed, egress network policies that block metadata and private ranges, and IMDSv2 on AWS. Code that opens its own sockets, such as an SMTP library or a JDBC URL built from input, is not covered and needs its own check.

In the course's recorded run, every loopback spelling, \`169.254.169.254\` and a \`10.x\` address were refused, and a CDN link that redirected to \`127.0.0.1\` was stopped at the redirect.`,
    why: `The interviewer wants to see that you know why URL validation is hard. A 3 proposes a domain allow list or a check for "localhost". A 4 filters the resolved address at connect time, covers redirects and DNS rebinding, names the metadata endpoint as the prize, and adds egress rules as a second layer. The trap is validating the URL string and then fetching it with a client that resolves it again. See [lesson 8.7](#/learn/m08/l8-7).`,
    followUps: [
      {
        q: 'Why is the cloud metadata endpoint the usual target?',
        a: `It answers anything that can reach a link-local address from the instance, and on many clouds it returns temporary credentials for the machine's or pod's role. An SSRF that reaches it becomes access to buckets, queues or databases. AWS's IMDSv2 requires a session token from a \`PUT\` first, which stops many simple SSRFs, but it does not replace filtering.`,
      },
      {
        q: 'Would an allow list of partner image domains be enough?',
        a: `It helps, but domains expire, get bought or point anywhere, and redirects can leave the list. Combine the allow list with address filtering at connection time, so even an allowed name that resolves to \`10.0.4.7\` is refused, and keep network egress rules as the last line.`,
      },
    ],
    difficulty: 'Hard',
    type: 'Scenario',
    freq: 'Rarely',
    freqNote: 'Rarely asked in generic Java rounds; it appears in security-focused and API design discussions around the OWASP API Top 10',
    modules: ['m08', 'm10'],
  },
  {
    id: 'iq-security-15',
    cat: 'security',
    q: 'Where should a Spring Boot service on Kubernetes get its secrets, such as the PaySetu webhook secret?',
    answer: `From the runtime environment, never from the repository or the image. \`application.properties\` keeps a placeholder, \`paysetu.webhook-secret=\${PAYSETU_WEBHOOK_SECRET}\`, and the value arrives at run time.

There are three good sources. Environment variables are simple, but anyone who can read the pod specification or inspect the process sees them. Kubernetes Secrets mounted as files and read with \`spring.config.import=optional:configtree:/run/secrets/\` (the file name becomes the property) keep values out of environment listings and can change without a rebuild. HashiCorp Vault through Spring Cloud Vault (\`spring.config.import=vault://\`) adds audit and short-lived database credentials with leases, at the cost of a start-up dependency. Never \`ENV\` lines in a Dockerfile, which live in every image layer, and never an encrypted file whose key sits in the same repository.

Then I close the exits. The Actuator masks values by default (\`management.endpoint.env.show-values=never\`), and \`env\`, \`configprops\` and \`heapdump\` stay off the public port, because a heap dump contains every secret in memory. Logs never carry tokens, OTPs or connection strings with passwords.

Rotation is planned before it is needed: \`payment-service\` accepts two PaySetu signing secrets during an overlap window, so the secret can change without dropping webhooks. If a secret reaches GitHub, I rotate it first; deleting the commit does not unpublish it.`,
    why: `A practical question about operational hygiene. A 3 says "environment variables, not Git". A 4 compares environment variables, mounted files and Vault, mentions short-lived credentials, closes the Actuator and logging leaks, and plans rotation with an overlap. The trap is treating Kubernetes Secrets as encrypted: by default they are stored unencrypted in etcd unless encryption at rest is configured. See [lesson 8.7](#/learn/m08/l8-7).`,
    followUps: [
      {
        q: 'How do you rotate the database password without downtime?',
        a: `With Vault's database secrets engine, each instance gets its own short-lived user and replaces it before the lease ends, so rotation is continuous. With a static secret, create the new credential first, roll the pods so they start with it, and revoke the old one only once no pod uses it.`,
      },
      {
        q: 'How do you keep secrets out of logs?',
        a: `Never log request headers or bodies wholesale, mask known fields such as \`Authorization\`, OTPs and UPI IDs in the logging configuration, keep Actuator values masked, and watch exception messages, which sometimes include connection strings. Add secret scanning for repositories and log samples in CI, because one leaked line is enough.`,
      },
    ],
    difficulty: 'Easy',
    type: 'Scenario',
    freq: 'Sometimes',
    freqNote: 'Configuration and secrets management questions appear in microservices question banks and DevOps-leaning back-end rounds',
    modules: ['m08', 'm03'],
  },
];
