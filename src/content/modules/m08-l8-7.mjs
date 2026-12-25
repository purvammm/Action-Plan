// Lesson 8.7 · Secure defaults in production
export default {
  id: 'l8-7',
  num: '8.7',
  title: 'Secure defaults in production',
  minutes: 60,
  label: 'Core',
  prereqs: ['l8-5', 'l3-5'],
  simple:
    'Most production security incidents come from something left open rather than a clever attack: a secret committed to Git, an Actuator endpoint anyone can read, a server that fetches any address it is given, or an SMS endpoint with no limit. This lesson closes those gaps one by one. Secrets come from the environment or a vault, the Actuator gets its own rules, outgoing calls are filtered by address, costly actions are rate-limited, every security decision leaves an audit record, and dependencies are scanned for known vulnerabilities.',
  analogy: {
    text:
      'Think of the back office of the Kothrud dark store. The safe\'s combination is not written on the wall but kept by the regional office (secrets in a vault); the manager\'s cabin has its own lock (the Actuator); riders may deliver only to addresses inside the delivery zone, never to the warehouse next door, however the address is written (outgoing address filtering); a customer can ask for at most three call-backs an hour (rate limits); the CCTV records who opened which door (audit); and the monthly safety check lists equipment with known faults (CVE scanning).',
    limit:
      'The analogy breaks at judgement: a store manager notices an odd request and asks questions, while software refuses only what you configured, so each control here must be switched on and tested, not assumed.',
  },
  how: `#### Secrets: environment, files or a vault

A secret in \`application.properties\` is in Git history forever. Keep a placeholder such as \`paysetu.webhook-secret=\${PAYSETU_WEBHOOK_SECRET}\` in the file and provide the value at run time.

| Source | How Boot reads it | Good for | Watch out |
|---|---|---|---|
| Environment variable | relaxed binding: \`SPRING_DATASOURCE_PASSWORD\` → \`spring.datasource.password\` | local runs, CI, simple deployments | visible to anyone who can inspect the process or the container definition |
| Mounted files | \`spring.config.import=optional:configtree:/run/secrets/\` (file name = property) | Kubernetes Secrets, Docker secrets | protect the volume; rotation needs a restart or a refresh |
| HashiCorp Vault | Spring Cloud Vault 5.1 (\`spring-cloud-starter-vault-config\`), \`spring.config.import=vault://\` | short-lived database credentials with leases, central audit | Vault becomes a start-up dependency |
| Cloud secret manager | the provider's Spring Cloud integration | managed rotation | provider lock-in, IAM set-up |

Whatever the source, the Actuator never shows the values by default: \`management.endpoint.env.show-values\` is \`never\`, so the recorded \`spring.datasource.password\` came back as \`******\` even for the on-call user. Rotate secrets on a schedule and immediately after any leak; a secret pushed to a public repository is compromised within minutes, deleting the commit does not help.

#### Actuator lockdown

Boot 4.2 exposes only \`health\` over HTTP by default. Add exactly what operators need (\`management.endpoints.web.exposure.include=health,info,prometheus\`), and never \`*\`: \`heapdump\` hands out a memory image full of tokens and passwords, \`env\` and \`configprops\` describe your infrastructure, and \`loggers\` lets a caller switch on TRACE logging. Access levels refine exposure: \`management.endpoints.access.default\` and \`management.endpoint.<id>.access\` take \`none\`, \`read-only\` or \`unrestricted\`. Give the Actuator its own \`SecurityFilterChain\` with \`EndpointRequest.toAnyEndpoint()\`: health and info open, everything else \`hasRole("OPS")\`, stateless. Health details follow \`management.endpoint.health.show-details=when-authorized\` with \`management.endpoint.health.roles=OPS\`. On Kubernetes, put the Actuator on its own port (\`management.server.port=8091\`) that the ingress never routes. The run shows each layer: anonymous \`health\` without details, \`components\` for the on-call user, 401 and 403 for \`env\`, 404 for the unexposed \`heapdump\`.

#### SSRF and InetAddressFilter

The merchant image import in \`catalogue-service\` fetches a URL chosen by the caller. Without protection, the recorded request to the stand-in metadata service returned its (fake) credentials: in a cloud, \`http://169.254.169.254/...\` hands out the pod's credentials the same way. Checking the URL string fails because the same host has many spellings (\`localhost\`, \`2130706433\`, \`[::ffff:127.0.0.1]\`), DNS names can resolve to internal addresses, and a public URL can redirect inside.

Boot 4.1 added \`org.springframework.boot.http.client.InetAddressFilter\`. Declare one bean and \`HttpClientAutoConfiguration\` puts it into the \`HttpClientSettings\` used by every auto-configured client: \`RestClient.Builder\`, the client request factory and HTTP service clients. The filter decides which *resolved* addresses may be called; any other address throws \`FilteredHostException\` ("Filtered host '127.0.0.1'"). The check happens when each connection is made, so it also covers redirects, as the last recorded row shows.

{{diagram:l8-7-ssrf}}

| Factory method | Matches |
|---|---|
| \`externalAddresses()\` | routable addresses that are not multicast or special-purpose (RFC 6890: loopback, private, link-local, \`100.64.0.0/10\`, documentation ranges, \`fc00::/7\`) |
| \`internalAddresses()\` | loopback, \`10/8\`, \`172.16/12\`, \`192.168/16\`, \`fc00::/7\` |
| \`of("10.20.0.0/16")\`, \`not(...)\` | explicit addresses or CIDR blocks |
| \`.and(...)\`, \`.or(...)\`, \`.andNot(...)\`, \`.negate()\` | combinations, such as \`externalAddresses().or("10.20.4.0/24")\` for one partner network |

Add the usual limits for fetching untrusted URLs: \`spring.http.clients.connect-timeout\` and \`read-timeout\`, a maximum body size, and \`spring.http.clients.redirects=dont-follow\` where redirects are not needed. Network egress rules remain a second line of defence.

#### Rate limits on one-time passwords

Every SMS costs money, and a six-digit code has only a million values. The recorded script keeps two counters in Valkey per phone number: sends, with \`SET otp:send:<phone> 0 EX 900 NX\` to open a 15-minute window once and \`INCR\` (which keeps the TTL) to count, refusing the fourth request with 429; and wrong guesses, locking the phone for 15 minutes after five. Add a per-IP limit as well, keep codes valid for five minutes and usable once, compare them in constant time, and answer 429 with \`Retry-After\`. For request rates in general, use the token bucket from lesson 7.4 or the gateway's limiter.

#### Audit logs

Spring Security publishes \`AuthenticationSuccessEvent\` and failure events such as \`AuthenticationFailureBadCredentialsEvent\` through Boot's \`DefaultAuthenticationEventPublisher\`. Authorisation denials are published only when an \`AuthorizationEventPublisher\` bean exists (\`SpringAuthorizationEventPublisher\`). With an \`AuditEventRepository\` bean, Actuator's \`AuditAutoConfiguration\` turns these into \`AuditEvent\`s (\`AUTHENTICATION_SUCCESS\`, \`AUTHENTICATION_FAILURE\`, \`AUTHORIZATION_FAILURE\`); the run lists three failures for Ananya's wrong passwords. \`InMemoryAuditEventRepository\` keeps only the last 1,000 events, so in production listen for \`AuditApplicationEvent\` and write structured log lines (who, what, outcome, source IP, correlation ID) to a store that application administrators cannot edit. Never log passwords, tokens or OTPs.

#### Scanning dependencies for CVEs

Most Spring security fixes arrive as patch releases, so the cheapest control is staying on the latest Boot patch (4.2.1 here) and its managed versions. Generate a CycloneDX SBOM and scan it in CI with \`osv-scanner\` (lesson 1.9), watch the Spring Security advisories, and agree a patch deadline per severity with your security team.`,
  diagrams: [
    {
      id: 'l8-7-ssrf',
      type: 'flow',
      title: 'Where InetAddressFilter stops a server-side request forgery',
      desc:
        'A merchant submits an image URL to catalogue-service. ImageImportController calls a RestClient built from Boot\'s RestClient.Builder, whose HttpClientSettings carry the InetAddressFilter bean. When the client resolves the host and opens a connection, the filter checks the resolved address: the merchant CDN, an external address, is allowed; the cloud metadata service at 169.254.169.254, the loopback Actuator and private network services are refused with FilteredHostException, including when a CDN URL redirects to them.',
      cols: 3,
      rows: 4,
      cellW: 200,
      nodes: [
        { id: 'merchant', label: 'Merchant', sub: 'pastes an image URL', kind: 'actor', at: [1, 0] },
        { id: 'cat', label: 'catalogue-service', sub: 'image import', kind: 'service', at: [1, 1] },
        { id: 'filter', label: 'InetAddressFilter', sub: 'resolved address?', kind: 'decision', at: [1, 2] },
        { id: 'cdn', label: 'Merchant CDN', sub: 'external', kind: 'external', at: [0, 3] },
        { id: 'internal', label: 'localhost, 10.x', sub: 'internal', kind: 'box', at: [1, 3] },
        { id: 'meta', label: '169.254.169.254', sub: 'cloud metadata', kind: 'store', at: [2, 3] },
      ],
      edges: [
        { from: 'merchant', to: 'cat', label: 'POST image-imports', style: 'call' },
        { from: 'cat', to: 'filter', label: 'RestClient connects', style: 'call' },
        { from: 'filter', to: 'cdn', label: 'allowed', style: 'call' },
        { from: 'filter', to: 'internal', label: 'refused', style: 'line' },
        { from: 'filter', to: 'meta', label: 'refused', style: 'line' },
      ],
    },
  ],
  example: {
    intro:
      'Three short runs. The first starts `catalogue-service` twice, without and with an `InetAddressFilter` bean, and sends eight image URLs to its import endpoint; local servers stand in for a merchant CDN (on `127.0.0.2`, allowed for the demo), a cloud metadata service and a CDN link that redirects inside. The second probes a locked-down Actuator and reads the audit trail. The third shows the Valkey commands behind OTP limits.',
    tabs: [
      { label: 'SSRF with and without InetAddressFilter', example: 'm08/l8-7/ssrf-filter' },
      { label: 'Actuator lockdown and audit trail', example: 'm08/l8-7/actuator-audit' },
      { label: 'OTP limits in Valkey', example: 'm08/l8-7/otp-limits' },
    ],
    after:
      'Without the filter, the import endpoint fetched the "metadata service" and returned the start of its credentials to the merchant: a complete SSRF. With the filter, every spelling of the loopback address was refused, so were `169.254.169.254` and a private `10.x` address (refused before any connection, because the filter checks the address, not the network), and the CDN link that redirected to `127.0.0.1` was stopped at the redirect. In the Actuator run, note that the on-call user still saw `******` for the database password, and that the audit trail recorded the three bad passwords without the passwords themselves. In the Valkey run, the fourth code request was refused with the window\'s remaining time, and after five wrong guesses even the right code was refused until the lock expires.',
  },
  tryIt: [
    {
      id: 'l8-7-t1',
      type: 'predict',
      prompt:
        '`catalogue-service` has `InetAddressFilter.externalAddresses()` as its only filter. A merchant submits `https://img.partner-cdn.example/milk.png`, and an attacker has made that DNS name resolve to `10.0.4.7`. What happens?',
      options: [
        { text: 'The call fails with `FilteredHostException`: the filter checks the resolved address, and `10.0.4.7` is private', correct: true, why: 'Right. The JDK, Apache and Jetty clients apply the filter after resolution, at connection time, so a hostname cannot smuggle in an internal address.' },
        { text: 'The call succeeds, because the URL contains a public-looking domain name', correct: false, why: 'That is exactly the weakness of string checks that the filter avoids.' },
        { text: 'The call succeeds once, then the filter learns the bad address', correct: false, why: 'There is no learning: every connection is checked.' },
        { text: 'Boot refuses to start because DNS names cannot be filtered', correct: false, why: 'Filtering works on the addresses a name resolves to, so names are fine.' },
      ],
    },
    {
      id: 'l8-7-t2',
      type: 'command',
      prompt: 'Write the `application.properties` line that exposes only the `health`, `info` and `prometheus` endpoints over HTTP.',
      accept: ['management.endpoints.web.exposure.include=health,info,prometheus', '/^management\\.endpoints\\.web\\.exposure\\.include\\s*[=:]\\s*(health|info|prometheus)\\s*,\\s*(health|info|prometheus)\\s*,\\s*(health|info|prometheus)$/i'],
      answer: '`management.endpoints.web.exposure.include=health,info,prometheus`',
      why: 'Exposure is an allow list. Boot 4.2 exposes only `health` by default, and `*` would publish `heapdump`, `env` and `loggers` as well. Secure the exposed ones in their own chain, as the recorded run does.',
    },
    {
      id: 'l8-7-t3',
      type: 'design',
      prompt: '`payment-service` needs the PaySetu webhook signing secret and a database password on Kubernetes. Where do they come from?',
      options: [
        { text: 'The database password as a short-lived credential from Vault, the PaySetu secret from a Kubernetes Secret mounted as a file and read with `configtree:`', correct: true, why: 'Dynamic database credentials expire on their own and are audited by Vault; a mounted file keeps the static PaySetu secret out of the image, Git and the process environment listing. Both rotate without a rebuild.' },
        { text: 'Both in `application-prod.properties`, encrypted with a key kept in the same repository', correct: false, why: 'The key next to the ciphertext protects nothing; Git history keeps both forever.' },
        { text: 'Both as `ENV` lines in the Dockerfile', correct: false, why: 'They become part of every image layer and registry copy, readable by anyone who can pull the image.' },
        { text: 'Both as environment variables in the deployment manifest, committed to Git', correct: false, why: 'Environment variables are fine at run time, but committing their values to Git publishes them.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Setting `management.endpoints.web.exposure.include=*` because "the Actuator is internal".',
      fix: 'List the endpoints you need, secure them in a dedicated chain, and keep `heapdump`, `threaddump`, `env` and `loggers` off the web or restricted to an operator role on an internal port.',
    },
    {
      mistake: 'Protecting a URL-fetching feature with string checks such as `url.startsWith("https://")` or a blocklist containing `localhost`.',
      fix: 'Filter by resolved address with an `InetAddressFilter` bean, which also catches decimal IPs, IPv6-mapped addresses, DNS tricks and redirects.',
    },
    {
      mistake: 'Rate-limiting OTP requests only per IP address, or only per phone number.',
      fix: 'Limit both: per phone to protect the customer and your SMS bill, per IP and globally to slow distributed attacks, plus a guess limit per code.',
    },
    {
      mistake: 'Writing tokens, passwords or OTP codes into audit or debug logs.',
      fix: 'Log who, what, outcome, source and correlation ID. Mask or omit credentials; a code in a log is a working code for five minutes.',
    },
    {
      mistake: 'Overriding Boot-managed versions to pin an old library "for stability".',
      fix: 'Pinned versions stop receiving the security fixes that Boot patch releases bring. Upgrade Boot first and override a managed version only for an urgent fix, with a ticket to remove the override.',
    },
  ],
  production:
    'Write the runbooks before you need them. For a leaked secret: revoke and rotate first, then search logs for its use, then fix the leak; for PaySetu that means generating a new webhook secret, deploying it, and rejecting signatures made with the old one after a short overlap. For a critical CVE in a Spring library: check whether the vulnerable feature is used, upgrade to the fixed Boot patch, and confirm with the SBOM scan that the fixed version is what ships in the image. Keep the Actuator on a port that only the cluster can reach and alert on unexpected callers. Treat SSRF protection as layered: `InetAddressFilter` in every service that fetches user-supplied URLs, network policies that block egress to metadata and internal ranges by default, and the cloud provider\'s protections for metadata endpoints. OTP and login limits are a cost control as much as a security control; graph SMS sends per hour and alert on spikes, because a bot that requests codes for random numbers can spend a month\'s SMS budget overnight. Finally, test the defaults in CI: a test that `/actuator/heapdump` is 404 and `/actuator/env` is 401 costs seconds and catches the configuration change that would otherwise reach production.',
  deeper:
    'Checking an address at validation time and connecting later leaves a gap: with DNS rebinding the name resolves to a public address for the check and to `10.0.4.7` for the connection. `InetAddressFilter` closes it by filtering at connection time inside the HTTP client: a filtered proxy selector and cookie handler for the JDK client, a filtering DNS resolver for Apache HttpComponents, and resolver hooks for Jetty and Reactor Netty. Code that opens sockets itself (an SMTP library, a JDBC URL taken from user input) is not covered, so those need their own checks. On AWS, instance metadata service version 2 requires a session token obtained with a `PUT` request, which stops many simple SSRF requests from reaching credentials; it is worth enforcing, but it does not replace filtering. Vault\'s database secrets engine creates a database user per lease and drops it when the lease expires, which turns a leaked password into a short-lived problem. For audit trails that must survive a compromised application, ship events to an append-only store with its own access control, and include the correlation ID so a security event can be joined with the request trace (lesson 11.7).',
  interview: {
    answer:
      'I go through the defaults that cause most incidents. Secrets come from the environment, mounted files or Vault, never from Git, and the Actuator keeps showing them masked. The Actuator exposes only health, info and metrics, in its own security chain with an operator role, ideally on an internal port. Any feature that fetches a user-supplied URL gets Boot\'s InetAddressFilter, so the client refuses internal and metadata addresses after DNS resolution and on redirects. Costly or guessable endpoints such as OTP sends get limits per phone, per IP and per code in Redis. Security events go to an audit trail through Spring Security\'s events. And the build produces an SBOM that CI scans, so we know within a day when a dependency needs a patch.',
    followUps: [
      {
        q: 'How do you prevent SSRF in the image-import feature?',
        a: 'An `InetAddressFilter` bean, such as `InetAddressFilter.externalAddresses()`, so the HTTP client refuses loopback, private, link-local and metadata addresses after resolution and on every redirect; plus timeouts, a size limit, no redirects where possible, and egress network rules.',
      },
      {
        q: 'A developer pushed the PaySetu webhook secret to GitHub. What do you do?',
        a: 'Rotate it immediately, because deleting the commit does not unpublish it; deploy the new secret, reject signatures with the old one after a short overlap, check logs for forged webhooks, then add secret scanning to the repository.',
      },
    ],
  },
  recall: {
    line: 'Secrets from env, files or Vault; Actuator: allow-list exposure, own chain, masked values; SSRF: an InetAddressFilter bean checks resolved addresses at connect time; OTP: limits per phone, IP and code; audit events; SBOM scans.',
    cards: [
      { front: 'Which Actuator endpoints does Boot 4.2 expose over HTTP by default?', back: 'Only `health`. Everything else needs `management.endpoints.web.exposure.include`, and values in `env` and `configprops` stay masked (`show-values=never`).' },
      { front: 'How do you turn on Boot\'s SSRF protection for outgoing HTTP calls?', back: 'Declare an `InetAddressFilter` bean (Boot 4.1+), for example `InetAddressFilter.externalAddresses()`. Auto-configured clients then refuse other addresses with `FilteredHostException`.' },
      { front: 'Why are the Valkey commands `SET key 0 EX 900 NX` followed by `INCR key` a safe counter window?', back: '`SET ... NX` creates the key and its 15-minute TTL only once; `INCR` is atomic and keeps the TTL, so concurrent requests count correctly and the window resets by itself.' },
      { front: 'What does Spring Security need to publish authorisation denials as events?', back: 'An `AuthorizationEventPublisher` bean such as `SpringAuthorizationEventPublisher`. With an `AuditEventRepository` bean, Actuator records them as `AUTHORIZATION_FAILURE` audit events.' },
    ],
  },
  quick: [
    {
      id: 'l8-7-q1',
      type: 'single',
      prompt: 'What did the on-call user see for `spring.datasource.password` in the recorded `/actuator/env` call?',
      options: [
        { text: '`******`, because `management.endpoint.env.show-values` defaults to `never`', correct: true, why: 'Values are masked for everyone unless you set `always` or `when-authorized`.' },
        { text: 'The real password, because the user had `ROLE_OPS`', correct: false, why: 'Roles only matter with `show-values=when-authorized`, which the run did not set.' },
        { text: 'A 404, because `env` is never exposed', correct: false, why: 'The run exposed `env` on purpose, behind the operator role.' },
      ],
    },
    {
      id: 'l8-7-q2',
      type: 'multi',
      prompt: 'With `InetAddressFilter.externalAddresses()` alone, which destinations does the HTTP client refuse? Select all that apply.',
      options: [
        { text: '`http://169.254.169.254/latest/meta-data/`', correct: true, why: 'Link-local is special-purpose under RFC 6890.' },
        { text: '`http://2130706433:8091/`', correct: true, why: 'It resolves to `127.0.0.1`, a loopback address.' },
        { text: '`http://10.20.0.5/admin`', correct: true, why: 'A private RFC 1918 address.' },
        { text: 'A host whose DNS resolves only to a public, routable address', correct: false, why: 'That is exactly what `externalAddresses()` allows.' },
      ],
    },
    {
      id: 'l8-7-q3',
      type: 'short',
      prompt: 'Which exception do Boot\'s HTTP clients throw when an `InetAddressFilter` refuses a host?',
      accept: ['FilteredHostException', 'org.springframework.boot.http.client.FilteredHostException', '/^(org\\.springframework\\.boot\\.http\\.client\\.)?filteredhostexception$/i'],
      answer: '`FilteredHostException`, with the message "Filtered host \'<host>\'".',
      why: 'The recorded controller mapped it to a 422 problem detail with exactly that message.',
    },
  ],
  refs: [
    { title: 'Spring Boot reference: Actuator endpoints', url: 'https://docs.spring.io/spring-boot/reference/actuator/endpoints.html' },
    { title: 'Spring Boot API: InetAddressFilter', url: 'https://docs.spring.io/spring-boot/api/java/org/springframework/boot/http/client/InetAddressFilter.html' },
    { title: 'OWASP Server Side Request Forgery Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html' },
  ],
};
