// Lesson 8.3 · Authorisation rules
export default {
  id: 'l8-3',
  num: '8.3',
  title: 'Authorisation rules',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l8-2'],
  simple:
    'Authorisation rules decide, for each request, whether the caller\'s permissions allow it. Spring Security reads URL rules from top to bottom and uses the first one that matches, and can check again on single methods with annotations such as `@PreAuthorize`. The rule that stops one customer reading another\'s order needs the order itself, so it lives in code that knows who owns what, and every rule deserves a test.',
  analogy: {
    text:
      'The guard at a housing society gate in Kothrud works down a laminated sheet of rules: delivery riders until 10 p.m., residents at any time, visitors only with a flat number. He applies the first line that fits and stops reading. At the flat door, the family checks whether the visitor is really theirs, which the guard cannot know. URL rules are the guard\'s sheet; the ownership check is the family at the door.',
    limit:
      'The analogy breaks when rules overlap: a guard uses judgement when two lines conflict, while Spring Security always applies the first matching line, even when a stricter rule further down was meant to win.',
  },
  how: `#### URL rules: the first match wins

\`authorizeHttpRequests\` builds a \`RequestMatcherDelegatingAuthorizationManager\`, the class you saw in the lesson 8.2 trace. It holds an ordered list of (request matcher, \`AuthorizationManager\`) pairs and asks only the first pair whose matcher fits the request. In the recorded \`ShadowedSecurityConfig\`, \`requestMatchers("/orders/**").authenticated()\` sat above the refund and owner rules, so Ananya refunded her own order (200) and Rohan read hers (200); the stricter rules were never consulted. The fix is ordering: specific paths and methods first, broad patterns later, and \`anyRequest()\` last. Spring Security rejects any rule declared after \`anyRequest()\`, but it cannot tell that \`/orders/**\` hides \`/orders/*/refund\`.

Matchers are \`PathPatternRequestMatcher\`s in Spring Security 7: \`*\` matches one path segment, \`**\` any number, and \`{orderNumber}\` captures a variable that rules can read. Add an HTTP method to narrow a rule: \`requestMatchers(POST, "/orders/*/refund")\`. Finish with \`anyRequest().authenticated()\` or, stricter, \`anyRequest().denyAll()\`, so that a new endpoint without a rule is refused instead of open.

#### Roles, authorities and scopes

Spring Security only knows *authorities*: strings attached to the \`Authentication\`. Roles and scopes are naming conventions on top.

| Term | Meaning | Rasoi Rush example | Rule |
|---|---|---|---|
| authority | any granted string | \`FACTOR_PASSWORD\`, \`SCOPE_catalogue:write\` | \`hasAuthority("SCOPE_catalogue:write")\` |
| role | an authority with the \`ROLE_\` prefix, describing the user | \`ROLE_STAFF\` for Kavya in support | \`hasRole("STAFF")\` adds the prefix |
| scope | what a client app may do for the user, from the token's \`scope\` claim | \`orders:read\` becomes \`SCOPE_orders:read\` | \`hasAuthority("SCOPE_orders:read")\` |

The recorded row \`kavya [STAFF] -> 403\` is the classic mistake: the token gave her \`STAFF\`, and \`hasRole("STAFF")\` looks for \`ROLE_STAFF\`. Map identity-provider roles with the prefix (lesson 8.5), or change the prefix with a \`GrantedAuthorityDefaults\` bean. Roles and scopes answer different questions, so sensitive calls often need both: the client was granted \`orders:read\`, and the user owns the order. A \`RoleHierarchy\` bean, for example \`RoleHierarchyImpl.fromHierarchy("ROLE_ADMIN > ROLE_STAFF")\`, lets one role imply another.

#### Object-level checks: where the ownership rule lives

URL rules see paths and authorities, not data, so they cannot know that \`RR-PNQ-2027-000123\` is Ananya's. Four places can hold the ownership check:

| Where | How | Foreign order | Trade-off |
|---|---|---|---|
| The query | \`findByOrderNumberAndCustomerId(number, sub)\` | 404 | cheapest and safest for lists; the check cannot be forgotten by a caller |
| A URL rule with a custom \`AuthorizationManager\` | \`.requestMatchers(GET, "/orders/{orderNumber}").access(orderOwner)\` | 403 | central and visible; one extra lookup per request |
| \`@PreAuthorize\` on a method | \`@PreAuthorize("@orderAccess.isOwner(#orderNumber, authentication)")\` | 403 | sits on the use case; SpEL strings are not checked by the compiler |
| \`@PostAuthorize\` | \`"returnObject.customerId == authentication.name"\` | 403 | needs the object loaded first; never on methods that write |

The example uses the second and third. \`OrderOwnerAuthorizationManager\` implements \`AuthorizationManager<RequestAuthorizationContext>\`; in Spring Security 7 its single method is \`AuthorizationResult authorize(Supplier<? extends Authentication>, RequestAuthorizationContext)\` (7.0 removed the old \`check\` method). The context exposes the request and the captured path variables, so \`context.getVariables().get("orderNumber")\` gives the order to look up. The \`Supplier\` defers loading the authentication until you ask for it. Anonymous callers arrive as an \`AnonymousAuthenticationToken\`, whose \`isAuthenticated()\` is \`true\`, so test the owner and the role explicitly. A denial for an anonymous caller still becomes 401, which is what the run shows.

{{diagram:l8-3-places}}

#### Method security

\`@EnableMethodSecurity\` (\`prePostEnabled\` is on by default) adds Spring AOP advisors for \`@PreAuthorize\`, \`@PostAuthorize\`, \`@PreFilter\` and \`@PostFilter\`. Expressions can call beans with \`@name\` and read parameters with \`#name\`, which needs the \`-parameters\` compiler flag that Boot's parent POM sets. Because it is a proxy, the rules of lesson 2.4 apply: calling an annotated method from the same class skips the check, and private methods are never intercepted. A denial throws \`AuthorizationDeniedException\`, which \`ExceptionTranslationFilter\` turns into 403, as for Rohan's \`PATCH /orders/RR-PNQ-2027-000123/address\`.

#### Testing rules with spring-security-test

\`SecurityMockMvcRequestPostProcessors\` fake the outcome of authentication. \`jwt().jwt(j -> j.subject("rohan")).authorities(...)\` puts a \`JwtAuthenticationToken\` in the security context without any signature check, \`user("kavya").roles("STAFF")\` does the same for a username login, \`csrf()\` adds a valid CSRF token, and \`@WithMockUser\` works on a whole test method. Two details matter in a \`@WebMvcTest\`. The slice does not load your \`@Configuration\` classes, so \`@Import(SecurityConfig.class)\`; otherwise you test Boot's default chain. And \`oauth2ResourceServer(jwt)\` still needs a \`JwtDecoder\` bean to build, so declare \`@MockitoBean JwtDecoder\`. Write the tests as a matrix: every endpoint, for anonymous, the owner, another customer and staff.`,
  diagrams: [
    {
      id: 'l8-3-places',
      type: 'layers',
      title: 'Where an authorisation decision can happen for one request',
      desc:
        'Top to bottom: the request enters AuthorizationFilter, where the URL rules are checked in order and the first match decides; the refund rule is hasRole STAFF and the order rule calls OrderOwnerAuthorizationManager. Then DispatcherServlet calls the controller. Calls to methods annotated with @PreAuthorize go through a method-security proxy that evaluates the SpEL expression with the orderAccess bean. Last, the repository query itself can be scoped by the owner, which turns a foreign order into an empty result and a 404.',
      layers: [
        { label: 'AuthorizationFilter: URL rules, first match wins', sub: 'POST /orders/*/refund needs hasRole("STAFF")', kind: 'accent' },
        { label: 'GET /orders/{orderNumber}: OrderOwnerAuthorizationManager', sub: 'reads the {orderNumber} path variable', kind: 'box' },
        { label: 'DispatcherServlet and OrderController', kind: 'muted' },
        { label: 'Method security proxy: @PreAuthorize', sub: '@orderAccess.isOwner(#orderNumber, authentication)', kind: 'accent' },
        { label: 'Repository query scoped by owner', sub: 'where order_number = ? and customer_id = ?, else 404', kind: 'box' },
      ],
      caption: 'URL rules see paths and authorities; only code that loads the order can know who owns it.',
    },
  ],
  example: {
    intro:
      'A `@WebMvcTest` for `order-service` with the real `SecurityConfig` imported. Each row is one parameterised test: a request, a caller built with `jwt()` from `spring-security-test`, and the status the test asserts. The second class imports a configuration with the rules in the launch-week order, to show what shadowing does.',
    tabs: [{ label: 'Rules, owners and roles under test', example: 'm08/l8-3/authz-tests' }],
    after:
      'Read the first table row by row: the product page is public; Ananya\'s order gives 401 to an anonymous caller, 200 to Ananya, 403 to Rohan (the custom `AuthorizationManager`) and 200 to Kavya with `ROLE_STAFF`. The refund needs `ROLE_STAFF`, so the same Kavya with a bare `STAFF` authority gets 403. The address change is guarded by `@PreAuthorize`, and the catalogue update needs the `catalogue:write` scope, not `catalogue:read`. In the shadowed configuration only two rows change, and both are breaches: Ananya refunds her own order and Rohan reads hers. All 14 assertions pass, which is the point: these tests pin the rules down so a reordering in a later pull request turns CI red.',
  },
  tryIt: [
    {
      id: 'l8-3-t1',
      type: 'predict',
      prompt: 'With these rules, Ananya (authorities `ROLE_CUSTOMER`) sends `DELETE /orders/RR-PNQ-2027-000123`. What happens?',
      code: `http.authorizeHttpRequests(auth -> auth
    .requestMatchers(GET, "/products/**").permitAll()
    .requestMatchers("/orders/**").hasRole("CUSTOMER")
    .requestMatchers(DELETE, "/orders/**").hasRole("STAFF")
    .anyRequest().denyAll());`,
      options: [
        { text: 'The request is authorised: line 3 matches first, so the `DELETE` rule on line 4 is never consulted', correct: true, why: 'Right. `/orders/**` without a method matches every HTTP method. Move the `DELETE` rule above the general one, and add a test with a customer token that expects 403.' },
        { text: '403: Spring Security picks the most specific rule, which is the `DELETE` rule', correct: false, why: 'There is no specificity ranking. The list is read top to bottom and the first match decides.' },
        { text: '403: `anyRequest().denyAll()` overrides everything above it', correct: false, why: '`anyRequest()` only applies to requests that no earlier rule matched.' },
        { text: 'The application fails to start because two rules match `/orders/**`', correct: false, why: 'Overlapping URL rules are legal; only rules after `anyRequest()` are rejected.' },
      ],
    },
    {
      id: 'l8-3-t2',
      type: 'fixbug',
      prompt:
        'Staff users in Keycloak have the realm role `staff`. With this converter, Kavya gets 403 on every `hasRole("STAFF")` endpoint. Click the faulty line.',
      code: `JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
converter.setJwtGrantedAuthoritiesConverter(jwt -> {
    Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
    List<GrantedAuthority> authorities = new ArrayList<>();
    if (realmAccess != null && realmAccess.get("roles") instanceof Collection<?> roles) {
        roles.forEach(r -> authorities.add(new SimpleGrantedAuthority(r.toString())));
    }
    return authorities;
});`,
      bugLines: [6],
      fix: 'Add the prefix and normalise the case: `new SimpleGrantedAuthority("ROLE_" + r.toString().toUpperCase())`. Keep the scope authorities too, by also adding the output of a `JwtGrantedAuthoritiesConverter`, as the lesson 8.5 example does.',
      why: '`hasRole("STAFF")` checks for the authority `ROLE_STAFF`. The converter produced `staff`, exactly like the recorded `kavya [STAFF] -> 403` row.',
    },
    {
      id: 'l8-3-t3',
      type: 'fill',
      prompt: 'Complete the test so that Rohan, a customer, is proven unable to read Ananya\'s order.',
      code: `mvc.get().uri("/orders/RR-PNQ-2027-000123")
   .with(jwt().jwt(j -> j.___("rohan"))
              .authorities(new SimpleGrantedAuthority("ROLE_CUSTOMER")))
   .assertThat().hasStatus(HttpStatus.___);`,
      blanks: [['subject'], ['FORBIDDEN', 'NOT_FOUND']],
      why: '`subject` sets the `sub` claim, which becomes `authentication.getName()` and is what the owner check compares. With the URL-rule `AuthorizationManager` the answer is `FORBIDDEN` (403, as recorded); with an owner-scoped query it would be `NOT_FOUND` (404). Either way, the test names the expected refusal.',
    },
  ],
  mistakes: [
    {
      mistake: 'Putting broad matchers such as `/orders/**` above specific ones such as `requestMatchers(POST, "/orders/*/refund")`.',
      fix: 'Order rules from most to least specific and end with `anyRequest()`. Keep a test per rule so a reordering fails CI, as the shadowed run would.',
    },
    {
      mistake: 'Mixing `hasRole("STAFF")` with authorities that have no `ROLE_` prefix (or `hasAuthority("STAFF")` with prefixed ones).',
      fix: 'Decide on one convention: map identity-provider roles to `ROLE_` authorities and check them with `hasRole`; check scopes with `hasAuthority("SCOPE_...")`.',
    },
    {
      mistake: 'Annotating methods with `@PreAuthorize` without `@EnableMethodSecurity`, or calling them from the same class.',
      fix: 'Enable method security once, annotate public methods on beans, and remember the proxy rule from lesson 2.4: self-invocation skips the check. A test that expects 403 catches both errors.',
    },
    {
      mistake: 'Writing `@WebMvcTest` security tests without `@Import(SecurityConfig.class)`.',
      fix: 'The slice does not load `@Configuration` classes, so the tests silently run against Boot\'s default chain. Import the configuration and the beans its rules call, and declare `@MockitoBean JwtDecoder` for resource-server chains.',
    },
    {
      mistake: 'Using `@PostAuthorize` to protect a method that changes data.',
      fix: 'The method has already run when the check fails. Read and authorise first, then write; or put the ownership condition in the update query itself.',
    },
  ],
  production:
    'Authorisation bugs rarely announce themselves: a wrong rule returns 200, not an error. Teams protect themselves in three ways. First, a test matrix in CI for every endpoint and every caller type, including anonymous, owner, other customer and staff, built with `jwt()` so that it runs in seconds without an identity provider. Second, observability: publish `AuthorizationDeniedEvent`s (lesson 8.7) and watch 403 rates per endpoint, because a jump after a deploy usually means a rule moved, while 403s from one user across many order numbers look like someone probing for BOLA. Third, keep the model simple: a handful of coarse roles in Keycloak, scopes per client, and ownership in queries, rather than hundreds of fine-grained roles nobody can review. Performance matters at Diwali scale: a custom `AuthorizationManager` that loads the order costs one more query per request, so prefer owner-scoped queries on hot paths and keep the manager for endpoints where a 403 is acceptable. Default to denying: `anyRequest().denyAll()` turns a forgotten rule into a failing test instead of an open endpoint.',
  deeper:
    'Spring Security 7 builds the managers behind `hasRole`, `hasAuthority` and `authenticated` with an `AuthorizationManagerFactory`; publishing your own factory bean changes every rule at once, which is how `@EnableMultiFactorAuthentication` adds factor requirements (lesson 8.6). For returned objects, `@AuthorizeReturnObject` wraps the result in an authorisation proxy so that individual getters can carry `@PreAuthorize`, and `@HandleAuthorizationDenied` lets a getter return a masked value (such as `"******"` for a phone number) instead of throwing, which is a clean answer to BOPLA in shared views. Meta-annotations reduce SpEL repetition: declare `@PreAuthorize("hasAuthority(\'SCOPE_{scope}\')")` on an annotation of your own and register an `AnnotationTemplateExpressionDefaults` bean to fill `{scope}`. For per-object permission tables there is the `spring-security-acl` module, but it is heavy; most product teams keep ownership in their own tables and queries, or move to a relationship-based service when sharing rules grow complex.',
  interview: {
    answer:
      'I treat it as two layers. URL rules in authorizeHttpRequests handle function level: they are read top to bottom and the first match wins, so I put specific paths and methods first and end with anyRequest. Roles come from the token with the ROLE_ prefix, scopes become SCOPE_ authorities. But URL rules cannot know who owns order 123, so ownership goes where the data is: an owner-scoped query that returns 404, or a custom AuthorizationManager that reads the path variable and checks the owner, or @PreAuthorize calling a bean. Then I prove every rule with spring-security-test: jwt() with a subject and authorities, a matrix of anonymous, owner, another customer and staff for each endpoint.',
    followUps: [
      {
        q: 'What is the difference between `hasRole` and `hasAuthority`?',
        a: 'Both check granted authorities. `hasRole("STAFF")` adds the `ROLE_` prefix and looks for `ROLE_STAFF`; `hasAuthority` takes the exact string, which is what you use for scopes such as `SCOPE_orders:read`.',
      },
      {
        q: 'Why not check ownership inside the controller with an if statement?',
        a: 'It works for one endpoint but is easy to forget on the next. Owner-scoped queries make the safe path the only path, and a central `AuthorizationManager` or annotation is visible in review. Whichever you choose, the tests are what keep it true.',
      },
    ],
  },
  recall: {
    line: 'URL rules: first match wins, specific first, anyRequest last; roles are ROLE_ authorities, scopes are SCOPE_ authorities; ownership needs the data, so put it in queries, an AuthorizationManager or @PreAuthorize, and test a matrix of callers.',
    cards: [
      { front: 'How does `authorizeHttpRequests` pick the rule for a request?', back: 'It checks the rules in declaration order and the first matching request matcher decides. A broad rule placed early hides every later rule it overlaps.' },
      { front: 'What does `hasRole("STAFF")` look for?', back: 'The authority `ROLE_STAFF`. A bare `STAFF` authority fails, as the recorded `kavya [STAFF] -> 403` test showed.' },
      { front: 'What is the single method of `AuthorizationManager<T>` in Spring Security 7?', back: '`AuthorizationResult authorize(Supplier<? extends Authentication> authentication, T object)`. The old `check` method was removed in 7.0.' },
      { front: 'What does a `@WebMvcTest` need to test your own security rules on a resource server?', back: '`@Import` of your security configuration (the slice does not load it), a `@MockitoBean JwtDecoder`, and a fake authentication per request, such as `jwt()` from `spring-security-test`.' },
    ],
  },
  quick: [
    {
      id: 'l8-3-q1',
      type: 'single',
      prompt: 'Which statement about `anyRequest()` in `authorizeHttpRequests` is true?',
      options: [
        { text: 'It must be the last rule; Spring Security rejects rules declared after it', correct: true, why: 'It is the catch-all, so anything after it could never apply, and the configurer refuses it.' },
        { text: 'It is checked first, before more specific rules', correct: false, why: 'Rules are checked in order; `anyRequest()` only sees what no earlier rule matched.' },
        { text: 'It is optional and defaults to `permitAll()`', correct: false, why: 'Requests that match no rule are denied, but declare `anyRequest()` explicitly so the intent is visible.' },
      ],
    },
    {
      id: 'l8-3-q2',
      type: 'multi',
      prompt: 'Which of these can decide that Rohan may not read Ananya\'s order? Select all that apply.',
      options: [
        { text: 'A repository query scoped by the caller, such as `findByOrderNumberAndCustomerId`', correct: true, why: 'The foreign order is never loaded, so the endpoint returns 404.' },
        { text: 'A custom `AuthorizationManager<RequestAuthorizationContext>` that reads `{orderNumber}`', correct: true, why: 'That is the recorded `OrderOwnerAuthorizationManager`, which returned 403 for Rohan.' },
        { text: '`requestMatchers("/orders/**").hasRole("CUSTOMER")`', correct: false, why: 'Both Ananya and Rohan are customers; a role cannot express ownership.' },
        { text: '`@PreAuthorize("@orderAccess.isOwner(#orderNumber, authentication)")`', correct: true, why: 'Method security with a bean call, used for the address change in the run.' },
      ],
    },
    {
      id: 'l8-3-q3',
      type: 'short',
      prompt: 'Which annotation must be on a configuration class before `@PreAuthorize` has any effect?',
      accept: ['@EnableMethodSecurity', 'EnableMethodSecurity', '/^@?enablemethodsecurity(\\(.*\\))?$/i'],
      answer: '`@EnableMethodSecurity`.',
      why: 'It registers the method-security advisors; without it, `@PreAuthorize` is an ignored annotation and the method runs for everyone.',
    },
  ],
  refs: [
    { title: 'Spring Security reference: Authorize HttpServletRequests', url: 'https://docs.spring.io/spring-security/reference/servlet/authorization/authorize-http-requests.html' },
    { title: 'Spring Security reference: Method Security', url: 'https://docs.spring.io/spring-security/reference/servlet/authorization/method-security.html' },
    { title: 'Spring Security reference: Testing OAuth 2.0 with MockMvc', url: 'https://docs.spring.io/spring-security/reference/servlet/test/mockmvc/oauth2.html' },
  ],
};
