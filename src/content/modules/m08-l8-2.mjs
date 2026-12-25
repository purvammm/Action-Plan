// Lesson 8.2 · Spring Security architecture
export default {
  id: 'l8-2',
  num: '8.2',
  title: 'Spring Security architecture',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l8-1', 'l2-4'],
  simple:
    'Spring Security is a row of servlet filters that every request passes before it reaches your controller. One filter turns credentials into an `Authentication` and stores it for the length of the request; a filter near the end checks the rules and either lets the request through or turns the failure into a 401 or a 403. You can run several rows side by side, for example one for the Actuator and one for the API.',
  analogy: {
    text:
      'Think of the entrance to Pune railway station on a festival evening. A marshal at the gate sends suburban passengers to one lane and long-distance passengers to another, and takes the first lane that matches each ticket. Inside a lane the checks always happen in the same order: bag scanner, ticket check, then the platform barrier. A passenger who fails the ticket check is sent to the counter to buy one, while a passenger with a valid ticket for the wrong train is turned back.',
    limit:
      'The analogy breaks at the lanes: a passenger can walk across to another queue, but a request is bound to the one chain whose matcher fired first and never sees the filters of any other chain.',
  },
  how: `#### From Tomcat to the first matching chain

Spring Security plugs into the servlet container as a single filter. Boot registers a \`DelegatingFilterProxyRegistrationBean\` named \`springSecurityFilterChain\` at order \`-100\` (\`spring.security.filter.order\`, defined as \`REQUEST_WRAPPER_FILTER_MAX_ORDER - 100\`) for every dispatcher type, so error and async dispatches are secured too. The proxy hands each request to the \`FilterChainProxy\` bean, which does three things: it rejects malformed URLs with its \`HttpFirewall\` (\`StrictHttpFirewall\` refuses encoded slashes, \`;\` and backslashes, among others), it picks a \`SecurityFilterChain\`, and it clears the security context when the request ends.

Chain selection is "first match wins". Each \`SecurityFilterChain\` bean has a request matcher (\`securityMatcher(...)\`, or "any request" if you set none) and an \`@Order\`. \`FilterChainProxy\` tries them in order and uses the first that matches; the request never meets the filters of any other chain. In the recorded run, \`/orders/RR-PNQ-2027-000123\` tried \`actuatorChain\` (1/2), did not match, and took \`appChain\` (2/2). A chain without a matcher must therefore come last. Spring Security 7 enforces that one case: an any-request chain followed by another chain fails start-up with \`UnreachableFilterChainException\` ("...will never get invoked"). It does not notice a broader matcher such as \`/staff/**\` placed before \`/staff/refunds/**\`: in a test run the narrower chain was silently skipped and a customer got past its \`hasRole("STAFF")\` rule.

{{diagram:l8-2-chain}}

#### The filters, in a fixed order

Each configurer you call adds filters at a position defined in \`FilterOrderRegistration\`; the order of your Java calls does not matter. The recorded \`appChain\` (form login plus HTTP Basic, like Boot's default chain) has 16 filters. The ones you must know:

| Filter | Its job |
|---|---|
| \`SecurityContextHolderFilter\` | loads the \`SecurityContext\` from the \`SecurityContextRepository\` (session or request attribute) |
| \`HeaderWriterFilter\` | adds \`X-Content-Type-Options\`, \`Cache-Control\`, \`X-Frame-Options\` (lesson 8.6) |
| \`CorsFilter\`, \`CsrfFilter\` | answer CORS preflights, reject state-changing requests without a CSRF token |
| \`UsernamePasswordAuthenticationFilter\`, \`BasicAuthenticationFilter\`, \`BearerTokenAuthenticationFilter\` | read credentials, call the \`AuthenticationManager\`, store the result |
| \`AnonymousAuthenticationFilter\` | puts an \`AnonymousAuthenticationToken\` in an empty context |
| \`ExceptionTranslationFilter\` | turns security exceptions thrown further down into 401, 302 or 403 |
| \`AuthorizationFilter\` | asks the \`AuthorizationManager\` built from \`authorizeHttpRequests\` |

To insert your own filter, name its neighbour: \`http.addFilterAfter(new CorrelationIdFilter(), SecurityContextHolderFilter.class)\`.

#### Authentication: managers, providers and the context

An authentication filter builds an unauthenticated token (\`UsernamePasswordAuthenticationToken.unauthenticated("ananya", password)\`) and passes it to the \`AuthenticationManager\`, normally a \`ProviderManager\`. That asks each \`AuthenticationProvider\` in turn whether it supports the token type: \`DaoAuthenticationProvider\` loads the user from a \`UserDetailsService\` and checks the password with a \`PasswordEncoder\`; \`JwtAuthenticationProvider\` verifies a JWT (lesson 8.5). The result is an authenticated \`Authentication\` with the principal, the credentials erased, and the authorities. Spring Security 7 also adds a *factor* authority for the mechanism used: the run shows \`[ROLE_CUSTOMER, FACTOR_PASSWORD]\`, which multi-factor rules build on (lesson 8.6).

The filter stores that object in the \`SecurityContextHolder\`, a \`ThreadLocal\` by default (\`MODE_THREADLOCAL\`). That is why \`@AuthenticationPrincipal\` works in the controller, and why work handed to another thread (\`@Async\`, an executor, a virtual thread you start yourself) sees no user unless you wrap the executor with \`DelegatingSecurityContextExecutor\`.

Failures travel back up as exceptions. \`ExceptionTranslationFilter\` sends an \`AuthenticationException\`, or an \`AccessDeniedException\` for an anonymous user, to the \`AuthenticationEntryPoint\`. With form login and Basic together, that is a \`302\` to \`/login\` for \`Accept: text/html\` and a \`401\` with \`WWW-Authenticate: Basic realm="Realm", charset="UTF-8"\` for curl, as recorded. An authenticated user without the right authority goes to the \`AccessDeniedHandler\`: Ananya's \`/actuator/env\` request got 403. Before calling the entry point the filter saves the request in the \`RequestCache\`, which is why the 401 carried a \`JSESSIONID\` cookie: an API chain should be \`SessionCreationPolicy.STATELESS\`, like \`actuatorChain\`.

#### Storing passwords with DelegatingPasswordEncoder

Stored passwords carry their algorithm as a prefix: \`{bcrypt}$2a$10$...\`. \`PasswordEncoderFactories.createDelegatingPasswordEncoder()\` encodes new passwords with bcrypt at strength 10 and can still verify old formats (\`{noop}\`, \`{MD5}\`, \`{SHA-256}\`, \`{pbkdf2}\`, \`{scrypt}\`, \`{argon2}\`). Its \`upgradeEncoding\` returns \`true\` for every other format, and \`DaoAuthenticationProvider\` with a \`UserDetailsPasswordService\` rehashes the password on the next successful login: the run turned Meera's \`{MD5}\` hash into \`{bcrypt}\`.

| Encoder | Cost knob (Spring default) | Notes |
|---|---|---|
| \`BCryptPasswordEncoder\` | strength 10, about 70 ms per hash in the run; +1 doubles it | reads only 72 bytes: encoding a longer password throws |
| \`Argon2PasswordEncoder\` | 16 MiB, 2 passes, parallelism 1 (\`defaultsForSpringSecurity_v5_8\`) | needs BouncyCastle; OWASP asks for at least 19 MiB with 2 passes |
| \`Pbkdf2PasswordEncoder\` | 310,000 iterations of HMAC-SHA256 (\`v5_8\`) | the choice when FIPS 140 compliance is required; OWASP now asks for 600,000 |
| \`SCryptPasswordEncoder\` | N = 65,536, r = 8, p = 1 (\`v5_8\`) | memory-hard, needs BouncyCastle |

The default factory has one trap: it flags \`{argon2@SpringSecurity_v5_8}\` hashes for an upgrade back to bcrypt (recorded: \`upgradeEncoding=true\`). To make Argon2id the default, build your own \`new DelegatingPasswordEncoder("argon2", encoders)\` with tuned parameters. Spring Security 7 also ships Password4j-based encoders such as \`Argon2Password4jPasswordEncoder\`.

#### The Spring Security 7 lambda DSL

Every configurer now takes a \`Customizer\` lambda, as in the example's \`.sessionManagement(session -> session.sessionCreationPolicy(STATELESS))\`. Version 7.0 removed \`.and()\` from the \`HttpSecurity\` DSL, removed \`authorizeRequests\` in favour of \`authorizeHttpRequests\`, removed \`AntPathRequestMatcher\` and \`MvcRequestMatcher\` in favour of \`PathPatternRequestMatcher\`, and moved the old \`AccessDecisionManager\` API to the separate \`spring-security-access\` module. \`WebSecurityConfigurerAdapter\` disappeared in 6.0; you declare \`SecurityFilterChain\` beans instead.

> [!LEGACY]
> Spring Security 5 code still found in blog posts and older services. It does not compile on Spring Security 7:
>
> \`\`\`java
> @Configuration
> class OldConfig extends WebSecurityConfigurerAdapter {
>     @Override
>     protected void configure(HttpSecurity http) throws Exception {
>         http.authorizeRequests().antMatchers("/actuator/**").hasRole("OPS")
>             .anyRequest().authenticated()
>             .and().httpBasic();
>     }
> }
> \`\`\``,
  diagrams: [
    {
      id: 'l8-2-chain',
      type: 'layers',
      title: 'How a request reaches a SecurityFilterChain',
      desc:
        'From top to bottom: Tomcat receives the request and runs its servlet filters in order. DelegatingFilterProxy, registered by Boot at order minus 100, delegates to the FilterChainProxy bean. FilterChainProxy applies the HTTP firewall and tries each SecurityFilterChain in @Order order: actuatorChain matches only Actuator paths, appChain matches any request. Inside the chosen chain, the filters run in their fixed order: security context, headers, CSRF, authentication, anonymous, exception translation and finally AuthorizationFilter. Only then does the request reach DispatcherServlet and the controller.',
      layers: [
        { label: 'Tomcat servlet filters', sub: 'ordered by their registration order', kind: 'muted' },
        { label: 'DelegatingFilterProxy', sub: 'springSecurityFilterChain, order -100', kind: 'box' },
        { label: 'FilterChainProxy', sub: 'HttpFirewall, then the first chain that matches', kind: 'accent' },
        { label: '1: actuatorChain', sub: 'only Actuator paths: stateless, HTTP Basic', kind: 'box' },
        { label: '2: appChain, if chain 1 did not match', sub: 'any request: 16 filters, form login and HTTP Basic', kind: 'box' },
        { label: 'SecurityContextHolder, Csrf, BasicAuthentication, Anonymous', sub: 'authenticate and store the result', kind: 'box' },
        { label: 'ExceptionTranslationFilter, AuthorizationFilter', sub: '401 or 403 on the way back, or continue', kind: 'accent' },
        { label: 'DispatcherServlet and your controller', kind: 'muted' },
      ],
      caption: 'One chain per request; its filters follow FilterOrderRegistration, not your DSL.',
    },
  ],
  example: {
    intro:
      'Two runs. The first starts `order-service` with two `SecurityFilterChain` beans and `logging.level.org.springframework.security=TRACE`, then sends three kinds of request with curl: the log shows the filter list of each chain at start-up and the path of each request through them. The second is a plain Java program that shows what `DelegatingPasswordEncoder` stores, how legacy hashes are upgraded on login, and what each algorithm costs.',
    tabs: [
      { label: 'Two chains, traced', example: 'm08/l8-2/filter-chains' },
      { label: 'Storing passwords', example: 'm08/l8-2/password-storage' },
    ],
    after:
      'In the first run, notice that the two chains have different filters (13 against 16), because each configurer adds its own; `formLogin` alone added four. Request A skipped `actuatorChain`, passed all 16 filters of `appChain`, became authenticated in filter 11 (`BasicAuthenticationFilter`) with the authorities `[ROLE_CUSTOMER, FACTOR_PASSWORD]`, and was authorised in filter 16. Request B was refused by `AuthorityAuthorizationManager[authorities=[ROLE_OPS]]`, and the `/error` dispatch that renders the 403 went through security again. Request C shows the two entry points and the session that the request cache created. In the second run, the same password produced two different bcrypt hashes (random salts), Meera\'s `{MD5}` hash became `{bcrypt}` on her first login, bcrypt refused a 73-byte password, and strength 12 cost about four times strength 10.',
  },
  tryIt: [
    {
      id: 'l8-2-t1',
      type: 'order',
      prompt: 'Put these filters in the order a request meets them inside one chain.',
      items: [
        'SecurityContextHolderFilter',
        'CsrfFilter',
        'BasicAuthenticationFilter',
        'AnonymousAuthenticationFilter',
        'ExceptionTranslationFilter',
        'AuthorizationFilter',
      ],
      why: 'Load any existing context first, reject forged state changes, authenticate from credentials, fall back to an anonymous token, and only then authorise. `ExceptionTranslationFilter` sits immediately before `AuthorizationFilter` so it can catch the denial on the way back and choose 401 or 403. This is the order in the recorded TRACE log.',
    },
    {
      id: 'l8-2-t2',
      type: 'predict',
      prompt:
        'A teammate adds a third chain for the staff console below the existing two. What happens when the service starts?',
      code: `@Bean @Order(1) SecurityFilterChain actuatorChain(HttpSecurity http) { /* securityMatcher(EndpointRequest.toAnyEndpoint()) */ }
@Bean @Order(2) SecurityFilterChain appChain(HttpSecurity http) {      // no securityMatcher
    http.authorizeHttpRequests(auth -> auth.anyRequest().authenticated()).httpBasic(withDefaults());
    return http.build();
}
@Bean @Order(3) SecurityFilterChain staffChain(HttpSecurity http) {
    http.securityMatcher("/staff/**")
        .authorizeHttpRequests(auth -> auth.anyRequest().hasRole("STAFF")).httpBasic(withDefaults());
    return http.build();
}`,
      options: [
        { text: 'Start-up fails with `UnreachableFilterChainException`: `appChain` matches any request, so `staffChain` could never run', correct: true, why: 'Right, and a test run confirmed it: "A filter chain that matches any request [...] has already been configured, which means that this filter chain [...] will never get invoked." Give `staffChain` `@Order(2)` and `appChain` `@Order(3)`.' },
        { text: 'It starts, and `/staff/**` requests from customers get 200 because `appChain` answers first', correct: false, why: 'That silent shadowing does happen between two specific matchers (`/staff/**` before `/staff/refunds/**`), but an any-request chain followed by another chain is rejected at start-up.' },
        { text: 'It starts, and Spring Security merges the rules of all matching chains', correct: false, why: 'Chains are never merged. Only one chain handles a request.' },
        { text: 'It starts, and `@Order` is ignored because chains are sorted by how specific their matcher is', correct: false, why: 'Spring Security uses the bean order exactly; it does not rank matchers by specificity.' },
      ],
    },
    {
      id: 'l8-2-t3',
      type: 'fill',
      prompt: 'Complete the Actuator chain so that it only handles Actuator requests and never creates an HTTP session.',
      code: `http.securityMatcher(___.toAnyEndpoint())
    .authorizeHttpRequests(auth -> auth.anyRequest().hasRole("OPS"))
    .httpBasic(withDefaults())
    .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.___));`,
      blanks: [['EndpointRequest'], ['STATELESS']],
      why: '`EndpointRequest.toAnyEndpoint()` matches every Actuator endpoint wherever `management.endpoints.web.base-path` puts them, and `STATELESS` stops Spring Security from creating or using a session, so a 401 no longer sets a `JSESSIONID`.',
    },
  ],
  mistakes: [
    {
      mistake: 'Relying on Spring Security to catch every ordering mistake between chains.',
      fix: 'It rejects an any-request chain followed by another chain (`UnreachableFilterChainException`), but a broader matcher such as `/staff/**` placed before `/staff/refunds/**` silently wins. Order chains from narrow to broad and add a test per chain that proves which rules apply to one of its paths.',
    },
    {
      mistake: 'Registering a custom security filter as a `@Component`.',
      fix: 'Boot also registers every `Filter` bean with the servlet container, so it runs twice, once before Spring Security. Create it with `new` inside the chain (`addFilterAfter`), or add a `FilterRegistrationBean` with `setEnabled(false)`.',
    },
    {
      mistake: 'Copying Spring Security 5 or early 6 snippets with `.and()`, `authorizeRequests` or `antMatchers`.',
      fix: 'They do not compile on Spring Security 7. Use the lambda DSL, `authorizeHttpRequests` and `requestMatchers` (a `PathPatternRequestMatcher` under the hood).',
    },
    {
      mistake: 'Importing old password hashes without an `{id}` prefix and getting "Given that there is no default password encoder configured, each password must have a password encoding prefix".',
      fix: 'Prefix the stored hashes in a migration (`{bcrypt}` for `$2a$...` values, `{MD5}` for old digests), or call `setDefaultPasswordEncoderForMatches(...)` for unprefixed values, and let `upgradeEncoding` rehash them on login.',
    },
    {
      mistake: 'Reading `SecurityContextHolder` inside `@Async` methods or tasks submitted to an executor and getting `null`.',
      fix: 'The context lives in a `ThreadLocal`. Wrap the executor with `DelegatingSecurityContextExecutor` (or the `AsyncTaskExecutor` variant), or pass the user ID into the task explicitly.',
    },
  ],
  production:
    'Password hashing is deliberately expensive, and that cost lands on your CPUs. At about 70 ms per bcrypt check (strength 10 in the recorded run), one core verifies roughly 14 logins a second, so a credential-stuffing burst of a few thousand guesses a second can take a login service down by itself. Teams therefore rate-limit login and OTP endpoints per account and per IP address (lesson 8.7), move interactive logins to the identity provider (Keycloak), and give APIs short-lived tokens so that no password is checked per request. Raise the work factor as hardware improves and let `upgradeEncoding` migrate users as they log in; users who never return keep old hashes, so plan a forced reset for very old formats such as MD5. Keep TRACE logging for `org.springframework.security` off in production except for a short, targeted window: it logs principals, authorities and request lines. Check that the "Using generated security password" line never appears in a production log; it means no real authentication was configured. Finally, keep chains few and explicit, one per concern (Actuator, API, browser pages), each with its own matcher, session policy and test suite.',
  deeper:
    '`WebSecurityCustomizer.ignoring()` removes paths from Spring Security entirely, so those responses get no security headers and no firewall check; prefer `permitAll()`, which still runs the chain. `FilterChainProxy` is wrapped by an `ObservationFilterChainDecorator` when Micrometer observation is active, which produces spans such as `spring.security.filterchains` before and after the chain, useful when a trace shows time spent "before the controller". Spring Security 7 can also pick up beans of type `Customizer<HttpSecurity>` and apply them to every `HttpSecurity` it builds, which is how a platform team can enforce, say, a header policy across all chains of every service. Inside `ProviderManager`, a provider that does not support the token type is skipped, a provider that throws `AccountStatusException` stops the search, and the parent manager is consulted last; after success, `eraseCredentials` clears the password from the token. `DaoAuthenticationProvider` also checks a dummy password when the user does not exist, so response times do not reveal which usernames are valid.',
  interview: {
    answer:
      'Spring Security is a single servlet filter, DelegatingFilterProxy, that hands each request to FilterChainProxy. That picks the first SecurityFilterChain whose matcher fits, so I usually have one chain for the Actuator and one for the API. Inside the chain, filters run in a fixed order: the security context is loaded, headers and CSRF come next, then an authentication filter turns credentials into an Authentication through the AuthenticationManager and its providers, and stores it in the SecurityContextHolder. AuthorizationFilter runs last; if it denies, ExceptionTranslationFilter converts that into a 401 challenge for anonymous callers or a 403 for authenticated ones. Passwords are stored through DelegatingPasswordEncoder, bcrypt by default, with an algorithm prefix so old hashes can be upgraded on login.',
    followUps: [
      {
        q: 'How do you give the Actuator different security from the API?',
        a: 'A second SecurityFilterChain with `securityMatcher(EndpointRequest.toAnyEndpoint())` and a lower `@Order` value than the catch-all chain: health permitted, everything else `hasRole("OPS")`, stateless. Then a test per chain.',
      },
      {
        q: 'You inherit a user table with unsalted MD5 hashes. How do you migrate?',
        a: 'Prefix them with `{MD5}` so DelegatingPasswordEncoder can still verify them, plug in a `UserDetailsPasswordService` so each successful login stores a bcrypt hash, and after a deadline force a reset for accounts that never logged in.',
      },
    ],
  },
  recall: {
    line: 'DelegatingFilterProxy → FilterChainProxy → first matching SecurityFilterChain → filters in fixed order: context, headers, CSRF, authentication, anonymous, exception translation, authorisation.',
    cards: [
      { front: 'How does `FilterChainProxy` choose a `SecurityFilterChain`?', back: 'It tries the chains in `@Order` order and uses only the first whose request matcher matches. A chain without `securityMatcher` matches any request, so it must come last.' },
      { front: 'What does `ExceptionTranslationFilter` do with an `AccessDeniedException`?', back: 'For an anonymous user it calls the `AuthenticationEntryPoint` (401 challenge or redirect to login); for an authenticated user it calls the `AccessDeniedHandler` (403).' },
      { front: 'What does `PasswordEncoderFactories.createDelegatingPasswordEncoder()` store for a new password?', back: 'A bcrypt hash at strength 10 with an algorithm prefix, such as `{bcrypt}$2a$10$...`. It can still verify `{noop}`, `{MD5}`, `{pbkdf2}`, `{scrypt}`, `{argon2}` and other older formats.' },
      { front: 'Name three things Spring Security 7 removed from the configuration API.', back: '`.and()` in the `HttpSecurity` DSL, `authorizeRequests` (use `authorizeHttpRequests`), and `AntPathRequestMatcher`/`MvcRequestMatcher` (use `PathPatternRequestMatcher`).' },
    ],
  },
  quick: [
    {
      id: 'l8-2-q1',
      type: 'single',
      prompt: 'Where does Spring Security keep the current `Authentication` while a request is processed?',
      options: [
        { text: 'In the `SecurityContextHolder`, backed by a `ThreadLocal` by default', correct: true, why: '`SecurityContextHolderFilter` loads it for the request thread and the context is cleared when the request ends.' },
        { text: 'In the HTTP session, read directly by every controller', correct: false, why: 'A session can persist the context between requests, but code reads it through the holder.' },
        { text: 'In a request header that filters pass to each other', correct: false, why: 'Credentials arrive in headers; the resulting `Authentication` is an object in memory.' },
      ],
    },
    {
      id: 'l8-2-q2',
      type: 'multi',
      prompt: 'Which statements about `DelegatingPasswordEncoder` are true? Select all that apply.',
      options: [
        { text: 'The stored value starts with an algorithm id such as `{bcrypt}`', correct: true, why: 'The id selects the encoder that verifies the hash.' },
        { text: 'Encoding the same password twice gives the same string', correct: false, why: 'Each hash has a random salt; the recorded run printed two different bcrypt values for the same password.' },
        { text: '`upgradeEncoding` returns `true` for an `{MD5}` hash', correct: true, why: 'Any id other than the encoding id is flagged, so `DaoAuthenticationProvider` can rehash it on login.' },
        { text: 'Argon2 works without any extra library', correct: false, why: '`Argon2PasswordEncoder` needs BouncyCastle (`org.bouncycastle:bcprov-jdk18on`) on the classpath.' },
      ],
    },
    {
      id: 'l8-2-q3',
      type: 'short',
      prompt: 'Which filter, near the end of every chain, asks the `AuthorizationManager` whether the request may proceed?',
      accept: ['AuthorizationFilter', 'org.springframework.security.web.access.intercept.AuthorizationFilter', '/^(org\\.springframework\\.security\\.web\\.access\\.intercept\\.)?authorizationfilter$/i'],
      answer: '`AuthorizationFilter`.',
      why: 'It was filter 16 of 16 in the recorded `appChain`; it replaced `FilterSecurityInterceptor`, which no longer exists in Spring Security 7.',
    },
  ],
  refs: [
    { title: 'Spring Security reference: Servlet architecture', url: 'https://docs.spring.io/spring-security/reference/servlet/architecture.html' },
    { title: 'Spring Security reference: Password storage', url: 'https://docs.spring.io/spring-security/reference/features/authentication/password-storage.html' },
    { title: 'OWASP Password Storage Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html' },
  ],
};
