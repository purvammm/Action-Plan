// Lesson 11.3 · Edge, configuration and discovery
export default {
  id: 'l11-3',
  num: '11.3',
  title: 'Edge, configuration and discovery',
  minutes: 60,
  label: 'Core',
  prereqs: ['l8-4', 'l7-4'],
  simple:
    'A gateway is the single front door of the platform: it sends each request to the right service, adds or removes headers, checks tokens and limits how often one customer can call. A backend-for-frontend is a gateway shaped for one kind of client, such as the mobile app. Services also need their configuration and a way to find each other, and on Kubernetes the platform already provides both.',
  analogy: {
    text:
      'Picture the main gate of a large housing society in Kothrud. The guard checks who you are, notes you in the register, tells the courier which tower to go to, and stops a delivery rider who has already come in twelve times this hour. The towers do not each need a guard of their own, and the residents never see the courier\'s ID card, only the guard\'s note in the register.',
    limit:
      'A guard remembers faces across a shift; three gateway replicas share rate limits and sessions only if you give them a shared store, as the recorded run does with Valkey.',
  },
  how: `#### What belongs at the edge

The gateway owns cross-cutting work that every request needs before any service sees it: routing by path, host, method or header; request and response filters (strip a prefix, add or remove a header, rewrite a path); authentication and token relay; rate limits; CORS, TLS termination and request size limits; access logs, metrics and the first span of every trace. It must stay free of business rules. Once a gateway knows how a price is computed, every pricing change needs a gateway release.

#### Spring Cloud Gateway 5.1: two servers

The Spring Cloud 2026.0.1 train for Boot 4.2.1 ships Gateway 5.1.1 in two flavours:

| | Server WebMVC | Server WebFlux |
|---|---|---|
| Starter | \`spring-cloud-starter-gateway-server-webmvc\` | \`spring-cloud-starter-gateway-server-webflux\` |
| Runtime | Servlet (Tomcat), blocking I/O, suits virtual threads | Reactor Netty, non-blocking |
| Properties | \`spring.cloud.gateway.server.webmvc.routes[n].*\` | \`spring.cloud.gateway.server.webflux.routes[n].*\` |
| Java DSL | \`RouterFunction<ServerResponse>\` with \`GatewayRouterFunctions.route\`, \`HandlerFunctions.http()\` | \`RouteLocator\` with \`RouteLocatorBuilder\` |
| Rate limits | \`Bucket4jFilterFunctions.rateLimit\` (Java DSL only) | \`RequestRateLimiter\` filter |

The old artefacts \`spring-cloud-starter-gateway\` and \`spring-cloud-starter-gateway-mvc\` stop at 4.3.5 on Maven Central; there is no 5.x of them, so Boot 4 projects must use the new names. Rasoi Rush runs WebMVC: the team already knows Spring MVC, and with virtual threads a blocking proxy call parks only a cheap thread.

#### Routes, predicates and filters

A *route* is an ID, a target URI, *predicates* that decide whether a request matches, and *filters* that change it on the way. The recorded properties route matches \`Path=/api/catalogue/**\` and \`Method=GET\`, then applies \`StripPrefix=1\`, \`AddRequestHeader=X-Request-Source, gateway\` and \`RemoveRequestHeader=Cookie\`. The backend received \`GET /catalogue/products/RR-SKU-0042\`, the added header, no cookie, and a \`Host\` header naming itself (the \`PreserveHostHeader\` filter keeps the original instead). The rate-limited order route is Java DSL, because key resolvers cannot be set from properties.

Forwarding headers need care. The gateway adds \`X-Forwarded-For\`, \`-Host\`, \`-Port\`, \`-Proto\`, \`-Prefix\` and \`Forwarded\` only when \`spring.cloud.gateway.server.webmvc.trusted-proxies\` (a regular expression, unset by default) matches the caller. In the run, instance A had \`127\\.0\\.0\\.1\` and sent all six; instance B sent none. \`X-Forwarded-Prefix: /api\` came from \`StripPrefix\`, which lets the backend build correct links. Set the expression to your load balancer's addresses only, or any client can claim any address.

{{diagram:l11-3-edge}}

#### Rate limits that survive replicas

\`rateLimit(c -> c.setCapacity(3).setPeriod(Duration.ofMinutes(1)).setKeyResolver(...))\` gives each key a *token bucket*: three tokens, refilled over a minute. Each request takes one token and the response carries \`X-RateLimit-Remaining\`; an empty bucket answers 429, and a request whose key resolver returns \`null\` gets 403. Where the buckets live is your choice, through an \`AsyncProxyManager<String>\` bean. A Caffeine manager keeps them in each JVM, so three replicas allow three times the limit. The recorded run keeps them in Valkey through \`bucket4j_jdk17-lettuce\` 8.22.0, the Bucket4j version Gateway 5.1.1 is built against: Ananya's orders went to A, B and A, and the fourth and fifth were refused on both instances. Production keys come from the authenticated principal (the JWT \`sub\`), not a header the client can change, and carry a prefix such as \`rl:place-order:\` so you can find and expire them.

#### Token relay and the backend-for-frontend

With token relay, the gateway is the OAuth2 client: it logs the user in with \`oauth2Login\`, keeps the tokens server-side, gives the browser only a session cookie, and forwards the access token as a bearer header (\`TokenRelay=\` in properties, \`tokenRelay()\` in the DSL). It needs \`spring-boot-starter-security-oauth2-client\`; the gateway reference still names \`spring-boot-starter-oauth2-client\`, which Boot 4.2 deprecates in favour of the new name. This is the backend-for-frontend pattern of lesson 8.6. A *BFF* is an edge built for one client type: the Android app's home screen needs catalogue highlights, the open order and loyalty points in one round trip, so its BFF calls three services and returns one response. One BFF per client, owned by that client's team, kept thin.

#### Configuration: Config Server or ConfigMaps

| | Spring Cloud Config Server 5.1.1 | Kubernetes ConfigMaps and Secrets |
|---|---|---|
| Source | Git, Vault or JDBC, read by a separate server | objects in the cluster, mounted as files or environment variables |
| Client | \`spring.config.import=configserver:http://config:8888\` | \`spring.config.import=configtree:/etc/rasoi/\` (lesson 3.3) or env vars |
| Changes | \`/actuator/refresh\` on each instance | a rolling restart (or Spring Cloud Kubernetes reload) |
| Fits | VMs, several platforms, Git history as audit | anything already on Kubernetes |

#### Discovery: Eureka or Kubernetes DNS

Eureka (Spring Cloud Netflix 5.1.1) keeps a registry: instances register and send heartbeats, clients cache the list, and Spring Cloud LoadBalancer resolves \`lb://inventory-service\` on the client side. It is one more highly available server to run. On Kubernetes, every Service gets a stable DNS name such as \`inventory-service.rasoi.svc.cluster.local\` and a virtual IP; the platform balances across ready pods, and a failing readiness probe removes a pod without any client library. Use DNS on Kubernetes; keep Eureka or Consul for VMs and mixed estates.`,
  diagrams: [
    {
      id: 'l11-3-edge',
      type: 'raw',
      title: 'The Rasoi Rush edge',
      desc:
        'The Rasoi Rush app on Ananya\'s phone sends every request to the gateway. The gateway routes GET /api/catalogue/** to catalogue-service after stripping the /api prefix, and POST /api/orders to order-service after taking a token from the customer\'s bucket in Valkey, which all gateway replicas share. For browser sessions, the gateway acts as the OAuth2 client of Keycloak and relays the access token to the services. Inside the cluster, the gateway reaches each service through its Kubernetes DNS name, and only ready pods receive traffic.',
      svg: `<svg viewBox="0 0 640 300" xmlns="http://www.w3.org/2000/svg">
<path class="dg-edge dg-call" d="M136,146 L218,146" fill="none" marker-end="url(#ah-l11-3-edge)"/>
<g class="dg-elabel"><rect x="154.5" y="124" width="45.0" height="19" rx="5"/><text class="dg-small" x="177" y="134" text-anchor="middle" dominant-baseline="middle">HTTPS</text></g>
<path class="dg-edge dg-call" d="M360,130 L410,130 L410,52 L458,52" fill="none" marker-end="url(#ah-l11-3-edge)"/>
<g class="dg-elabel"><rect x="361.1" y="80" width="97.8" height="19" rx="5"/><text class="dg-small" x="410" y="90" text-anchor="middle" dominant-baseline="middle">StripPrefix=1</text></g>
<path class="dg-edge dg-call" d="M360,162 L410,162 L410,238 L458,238" fill="none" marker-end="url(#ah-l11-3-edge)"/>
<g class="dg-elabel"><rect x="364.4" y="192" width="91.2" height="19" rx="5"/><text class="dg-small" x="410" y="202" text-anchor="middle" dominant-baseline="middle">rate-limited</text></g>
<path class="dg-edge dg-line" d="M360,146 L458,146" fill="none"/>
<g class="dg-elabel"><rect x="396.9" y="136" width="58.2" height="19" rx="5"/><text class="dg-small" x="426" y="146" text-anchor="middle" dominant-baseline="middle">resolve</text></g>
<path class="dg-edge dg-call" d="M290,112 L290,60" fill="none" marker-end="url(#ah-l11-3-edge)"/>
<g class="dg-elabel"><rect x="193.7" y="76" width="84.6" height="19" rx="5"/><text class="dg-small" x="236" y="86" text-anchor="middle" dominant-baseline="middle">token relay</text></g>
<path class="dg-edge dg-call" d="M290,180 L290,234" fill="none" marker-end="url(#ah-l11-3-edge)"/>
<g class="dg-elabel"><rect x="188.4" y="197" width="91.2" height="19" rx="5"/><text class="dg-small" x="234" y="207" text-anchor="middle" dominant-baseline="middle">take a token</text></g>
<g class="dg-node dg-actor"><rect class="dg-shape" x="6" y="118" width="130" height="56" rx="28"/><text class="dg-text dg-strong" x="71" y="138.0" text-anchor="middle" dominant-baseline="middle">Rasoi Rush app</text><text class="dg-sub" x="71" y="154.0" text-anchor="middle" dominant-baseline="middle">Ananya, Baner</text></g>
<g class="dg-node dg-gateway"><path class="dg-shape" d="M220,180 V136 Q220,112 244,112 H336 Q360,112 360,136 V180 Z"/><text class="dg-text dg-strong" x="290" y="133.0" text-anchor="middle" dominant-baseline="middle">gateway</text><text class="dg-sub" x="290" y="149.0" text-anchor="middle" dominant-baseline="middle">WebMVC,</text><text class="dg-sub" x="290" y="165.0" text-anchor="middle" dominant-baseline="middle">2+ replicas</text></g>
<g class="dg-node dg-external"><rect class="dg-shape" x="220" y="6" width="140" height="54" rx="14"/><text class="dg-text dg-strong" x="290" y="25.0" text-anchor="middle" dominant-baseline="middle">Keycloak</text><text class="dg-sub" x="290" y="41.0" text-anchor="middle" dominant-baseline="middle">oauth2Login, tokens</text></g>
<g class="dg-node dg-store"><path class="dg-shape" d="M220,244 a70,8 0 0 0 140,0 v42 a70,8 0 0 1 -140,0 z"/><ellipse class="dg-shape" cx="290" cy="244" rx="70" ry="8"/><text class="dg-text dg-strong" x="290" y="262.0" text-anchor="middle" dominant-baseline="middle">Valkey</text><text class="dg-sub" x="290" y="278.0" text-anchor="middle" dominant-baseline="middle">rl:place-order:*</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="460" y="24" width="170" height="56" rx="14"/><text class="dg-text dg-strong" x="545" y="44.0" text-anchor="middle" dominant-baseline="middle">catalogue-service</text><text class="dg-sub" x="545" y="60.0" text-anchor="middle" dominant-baseline="middle">/catalogue/**</text></g>
<g class="dg-node dg-note"><rect class="dg-shape" x="460" y="118" width="170" height="56" rx="4"/><text class="dg-text dg-strong" x="545" y="130.0" text-anchor="middle" dominant-baseline="middle">Kubernetes DNS</text><text class="dg-sub" x="545" y="146.0" text-anchor="middle" dominant-baseline="middle">*.rasoi.svc.cluster.local</text><text class="dg-sub" x="545" y="162.0" text-anchor="middle" dominant-baseline="middle">ready pods only</text></g>
<g class="dg-node dg-service"><rect class="dg-shape" x="460" y="210" width="170" height="56" rx="14"/><text class="dg-text dg-strong" x="545" y="230.0" text-anchor="middle" dominant-baseline="middle">order-service</text><text class="dg-sub" x="545" y="246.0" text-anchor="middle" dominant-baseline="middle">POST /orders</text></g>
</svg>`,
    },
  ],
  example: {
    intro:
      'One echo backend standing in for catalogue-service and order-service, and two instances of the same gateway (A and B) on Spring Cloud Gateway Server WebMVC 5.1.1 and Boot 4.2.1. Only A sets `trusted-proxies`. Both keep their rate-limit buckets in Valkey 9.2.2. The backend answers with the request line and headers it received, so every effect of a filter is visible.',
    tabs: [
      { label: 'Two gateway instances, one bucket store', example: 'm11/l11-3/gateway-routes' },
      {
        label: 'Token relay with Keycloak',
        illustrative: true,
        code: {
          lang: 'yaml',
          title: 'gateway application.yaml',
          code: `spring:
  security:
    oauth2:
      client:
        registration:
          keycloak:
            client-id: rasoi-web
            client-secret: \${KEYCLOAK_CLIENT_SECRET}
            scope: openid,orders:write
        provider:
          keycloak:
            issuer-uri: http://localhost:8180/realms/rasoi-rush
  cloud:
    gateway:
      server:
        webmvc:
          routes:
            - id: orders
              uri: http://order-service.rasoi.svc.cluster.local:8083
              predicates:
                - Path=/api/orders/**
              filters:
                - StripPrefix=1
                - TokenRelay=          # forward the logged-in user's access token`,
        },
        why: 'Token relay needs an interactive browser login against Keycloak, which this recorded command-line run does not perform; it also needs spring-boot-starter-security-oauth2-client.',
      },
      {
        label: 'ConfigMap and Service on Kubernetes',
        illustrative: true,
        code: {
          lang: 'yaml',
          title: 'order-service.yaml',
          code: `apiVersion: v1
kind: ConfigMap
metadata:
  name: order-service-config
  namespace: rasoi
data:
  application.properties: |
    spring.http.serviceclient.inventory.base-url=http://inventory-service.rasoi.svc.cluster.local:8082
    spring.http.serviceclient.inventory.read-timeout=250ms
---
apiVersion: v1
kind: Service
metadata:
  name: order-service          # DNS: order-service.rasoi.svc.cluster.local
  namespace: rasoi
spec:
  selector:
    app: order-service
  ports:
    - port: 8083
      targetPort: 8083
# The Deployment mounts the ConfigMap at /etc/rasoi/ and starts the JVM with
#   --spring.config.import=optional:configtree:/etc/rasoi/`,
        },
        why: 'Kubernetes is not available in the build sandbox; the Docker and Kubernetes course runs manifests like this one.',
      },
    ],
    after:
      'Compare the two answers in step 1: the same route sent six forwarding headers through A and none through B, because only A trusted the caller. Both removed the cookie and stripped `/api`. In step 2 the remaining-token count fell 2, 1, 0 across both instances, and the fourth and fifth requests got 429 whichever instance they reached: one bucket, shared through Valkey. With Caffeine buckets, each instance would have allowed three. Rohan started with a full bucket of his own, a request without a key got 403, and an unmatched path got 404. The last lines are the buckets themselves, one Valkey key per customer.',
  },
  tryIt: [
    {
      id: 'l11-3-t1',
      type: 'design',
      prompt:
        'The gateway runs as three replicas behind a load balancer. Product wants at most 3 order attempts per customer per minute during the IPL-final promotion. Where do the buckets live, and what is the key?',
      options: [
        { text: 'Caffeine in each replica, keyed by the `X-Customer-Id` header', correct: false, why: 'Each replica has its own bucket, so a customer gets up to 9 attempts a minute, and the header is chosen by the client, so anyone can send a new value per request.' },
        { text: 'Valkey shared by all replicas, keyed by the JWT `sub` claim with a route prefix such as `rl:place-order:`', correct: true, why: 'One bucket per customer across replicas, as the recorded run shows, and a key that the client cannot forge because it comes from the validated token.' },
        { text: 'A limit inside order-service with `@ConcurrencyLimit(3)`', correct: false, why: 'That limits concurrent calls in one JVM, not attempts per customer per minute, and the requests have already crossed the edge.' },
        { text: 'The load balancer\'s per-IP limit', correct: false, why: 'Many customers share mobile carrier NAT addresses, so one IP may be thousands of people; and the limit should follow the customer, not the address.' },
      ],
    },
    {
      id: 'l11-3-t2',
      type: 'predict',
      prompt: 'Gateway B does not set `trusted-proxies`. A request with `Cookie: SESSION=4f1c` reaches `GET /api/catalogue/products/RR-SKU-0042` through B. Which headers does the backend see?',
      code: `spring.cloud.gateway.server.webmvc.routes[0].predicates[0]=Path=/api/catalogue/**
spring.cloud.gateway.server.webmvc.routes[0].filters[0]=StripPrefix=1
spring.cloud.gateway.server.webmvc.routes[0].filters[1]=AddRequestHeader=X-Request-Source, gateway
spring.cloud.gateway.server.webmvc.routes[0].filters[2]=RemoveRequestHeader=Cookie`,
      options: [
        { text: '`Host` (the backend\'s own address) and `X-Request-Source: gateway`, on path `/catalogue/products/RR-SKU-0042`', correct: true, why: 'Exactly what the recorded run printed for B: the prefix stripped, the header added, the cookie removed, and no forwarding headers without trusted proxies.' },
        { text: 'The same plus `X-Forwarded-For`, `X-Forwarded-Host` and `X-Forwarded-Prefix: /api`', correct: false, why: 'That is what A sent, because A trusted `127.0.0.1`; B trusted nobody.' },
        { text: 'All original headers including the cookie, on path `/api/catalogue/products/RR-SKU-0042`', correct: false, why: '`StripPrefix=1` removes `/api`, and `RemoveRequestHeader=Cookie` drops the cookie.' },
      ],
    },
    {
      id: 'l11-3-t3',
      type: 'self',
      prompt:
        'Design the Rasoi Rush edge for three clients: the Android app, the web shop and a partner API for corporate canteens. Decide the gateways or BFFs, where authentication happens, the rate limits and how services are found. Then compare with the model.',
      checklist: [
        'Each client type gets an edge shaped for it, and none of them holds business rules.',
        'Browsers hold only a session cookie; tokens stay at the edge and are relayed.',
        'Partners use client credentials and get their own, stricter limits and keys.',
        'Rate-limit buckets live in a store shared by all replicas, keyed by an identity the client cannot forge.',
        '`trusted-proxies` names only the load balancer, so forwarding headers can be trusted.',
        'Services are addressed by Kubernetes DNS names and removed from rotation by readiness probes.',
      ],
      model:
        'One gateway deployment (Server WebMVC, at least two replicas) with three route sets. The **web BFF** routes use `oauth2Login` against Keycloak and `TokenRelay=`, so the browser holds only an HttpOnly session cookie; CORS is unnecessary because the shop is served from the same origin. The **app BFF** accepts bearer tokens from the app\'s PKCE login and adds one aggregation endpoint for the home screen, owned by the app team. The **partner API** accepts client-credentials tokens with a `partner:orders` scope, has its own route prefix and a stricter bucket, keyed by the token\'s `client_id`. All buckets live in Valkey with `rl:<route>:<subject>` keys, so limits hold across replicas. `trusted-proxies` matches the load balancer subnet only. Behind the gateway, every service is addressed by its Kubernetes DNS name, readiness probes take bad pods out, and configuration comes from ConfigMaps (non-secret) and Secrets or Vault (credentials), mounted as config trees.',
    },
  ],
  mistakes: [
    {
      mistake: 'Adding `spring-cloud-starter-gateway` to a Boot 4 project.',
      fix: 'That artefact stops at 4.3.5. With Spring Cloud 2026.0 use `spring-cloud-starter-gateway-server-webmvc` or `-webflux`, and the matching `spring.cloud.gateway.server.webmvc.*` or `.webflux.*` properties.',
    },
    {
      mistake: 'Keeping rate-limit buckets in each gateway replica.',
      fix: 'The effective limit becomes the limit times the replica count, and it changes whenever the gateway scales. Back the `AsyncProxyManager` with a shared store such as Valkey.',
    },
    {
      mistake: 'Keying limits on a header the client sets, or on the source IP when every request comes from the load balancer.',
      fix: 'Key on the authenticated principal (`sub` or `client_id`) and set `trusted-proxies` so the real client address is known when you need it.',
    },
    {
      mistake: 'Setting `trusted-proxies=.*` to "make the headers appear".',
      fix: 'Then any caller can forge `X-Forwarded-For` and pose as an internal address. Match only the load balancer\'s addresses.',
    },
    {
      mistake: 'Letting the gateway grow business logic: price checks, order validation, response rewriting per feature.',
      fix: 'Keep the gateway to routing, security, limits and observability. Put client-specific aggregation in a thin BFF and business rules in the owning service.',
    },
    {
      mistake: 'Running Eureka on Kubernetes next to Kubernetes Services.',
      fix: 'Two registries disagree during deploys and failures. On Kubernetes, use Service DNS names and readiness probes; keep a registry for platforms without one.',
    },
  ],
  production:
    'The gateway is on every request\'s path, so it gets the strictest operations: at least two replicas across zones, readiness probes, graceful shutdown that drains connections, and its own dashboards for latency, 4xx and 5xx by route. Its rate limits protect the platform during the IPL-final spike, but only if their store is shared and highly available; decide whether the gateway refuses orders (fails closed) or lets them through unlimited (fails open) when Valkey is unreachable, test that path, and alert on it. Keep the gateway thin and fast: no blocking business calls, no large response rewriting, and a request size limit (the `RequestSize` filter) so a 50 MB upload cannot tie up a replica. Security work concentrates here: TLS termination, `trusted-proxies` limited to the load balancer, CORS for the one origin that needs it, token relay so browsers never hold access tokens, and audit logs without tokens or OTPs. For configuration, ConfigMaps hold non-secret values and Secrets or Vault hold credentials; a rolling restart after a change is slower than a live refresh but leaves a clear audit trail and a clean rollback. Discovery on Kubernetes needs no library, but it does need honest readiness probes, or traffic keeps flowing to a pod whose database pool is exhausted.',
  deeper:
    'Gateway Server WebMVC is built on Spring MVC\'s functional endpoints: each route is a `RouterFunction<ServerResponse>`, `before` and `after` functions adjust the `ServerRequest` and `ServerResponse`, and `HandlerFunctions.http()` proxies the exchange with a Spring HTTP client. That is why it runs well on virtual threads and fits teams that know MVC; WebFlux remains the choice for very high connection counts or streaming. Bucket4j\'s Lettuce proxy manager is compare-and-swap based: it reads the bucket state, computes the new state locally and writes it back only if nobody changed it in between, retrying on conflict; `ExpirationAfterWriteStrategy.basedOnTimeForRefillingBucketUpToMax` lets Valkey expire buckets that are full again, so idle customers cost no memory. Config Server serves documents at `/{application}/{profile}/{label}`, supports encrypted values (`{cipher}...`) and can combine several back ends. Eureka\'s self-preservation mode stops evicting instances when many heartbeats vanish at once, on the theory that the network, not the instances, failed, which keeps stale entries during real outages.',
  interview: {
    answer:
      'Our gateway is Spring Cloud Gateway Server WebMVC, version 5.1, at least two replicas. It owns routing, token handling, rate limits, CORS and the first span of every trace, and no business rules. Routes are predicates plus filters, like stripping `/api` and removing cookies before order-service. For browsers it\'s also the OAuth2 client: tokens stay server-side and the token relay filter forwards them. Rate limits are Bucket4j token buckets keyed by the JWT subject, and the buckets live in Valkey, so the limit holds across replicas; in-memory buckets would multiply the limit by the replica count. We set `trusted-proxies` to the load balancer only, otherwise anyone could forge `X-Forwarded-For`. Behind it, services are found through Kubernetes DNS and readiness probes, so we don\'t run Eureka.',
    followUps: [
      {
        q: 'Gateway or BFF: what is the difference?',
        a: 'A gateway is shared infrastructure for every client: routing, security, limits. A BFF is an edge for one client type, owned by that client\'s team, that may aggregate calls and shape responses for its screens; it must stay thin and never duplicate business rules.',
      },
      {
        q: 'Config Server or ConfigMaps?',
        a: 'On Kubernetes, ConfigMaps and Secrets mounted as a config tree, changed through a rolling restart that is auditable and easy to roll back. Config Server pays off when services run on several platforms or need live refresh from Git.',
      },
    ],
  },
  recall: {
    line: 'Gateway 5.1 = server-webmvc or server-webflux starters; routes are predicates plus filters; share rate-limit buckets across replicas and key them by identity; X-Forwarded-* needs trusted-proxies; on Kubernetes use DNS and ConfigMaps.',
    cards: [
      { front: 'Which starter gives you Spring Cloud Gateway 5.1 on Spring MVC?', back: '`spring-cloud-starter-gateway-server-webmvc` (with routes under `spring.cloud.gateway.server.webmvc.*`). The old `spring-cloud-starter-gateway` stops at 4.3.5.' },
      { front: 'Why did the backend get no `X-Forwarded-*` headers through gateway B?', back: 'Gateway Server WebMVC adds forwarding headers only when `spring.cloud.gateway.server.webmvc.trusted-proxies` matches the caller, and B left it unset (the default).' },
      { front: 'Why must gateway rate-limit buckets live in a shared store?', back: 'With per-instance buckets (Caffeine), each replica allows the full limit, so three replicas allow three times as much. A shared store such as Valkey gives one bucket per key.' },
      { front: 'What does the gateway answer when the rate-limit key resolver returns `null`, and when the bucket is empty?', back: '403 Forbidden when there is no key; 429 Too Many Requests when the bucket is empty. Responses carry `X-RateLimit-Remaining`.' },
    ],
  },
  quick: [
    {
      id: 'l11-3-q1',
      type: 'single',
      prompt: 'Where does the Rasoi Rush rule "a customer\'s home-screen request returns highlights, the open order and loyalty points in one response" belong?',
      options: [
        { text: 'In the app\'s backend-for-frontend, owned by the app team', correct: true, why: 'Client-specific aggregation is the BFF\'s job; it calls the three services and shapes one response for that screen.' },
        { text: 'In the shared gateway, as a filter', correct: false, why: 'The shared gateway should not know about one client\'s screens; every app change would need an edge release.' },
        { text: 'In order-service, which calls catalogue and loyalty', correct: false, why: 'That couples order-service to a screen it does not own and makes it a chatty orchestrator for unrelated data.' },
      ],
    },
    {
      id: 'l11-3-q2',
      type: 'multi',
      prompt: 'Which statements about service discovery on Kubernetes are true? Select all that apply.',
      options: [
        { text: 'A Service has a stable DNS name such as `inventory-service.rasoi.svc.cluster.local`.', correct: true, why: 'Pods come and go; the Service name and its virtual IP stay.' },
        { text: 'A pod that fails its readiness probe stops receiving traffic through the Service.', correct: true, why: 'Readiness decides membership in the Service\'s endpoints, so honest probes matter.' },
        { text: 'Clients need Spring Cloud LoadBalancer to reach a Service.', correct: false, why: 'The platform balances across ready pods; no client-side library is required.' },
        { text: 'Running Eureka as well gives a second, consistent view.', correct: false, why: 'Two registries can disagree during deploys; pick the platform\'s.' },
      ],
    },
    {
      id: 'l11-3-q3',
      type: 'short',
      prompt: 'Which Gateway Server WebMVC property must match the caller before the gateway adds `X-Forwarded-For` and the other forwarding headers? Give the full key.',
      accept: ['spring.cloud.gateway.server.webmvc.trusted-proxies', '/^spring\\.cloud\\.gateway\\.server\\.webmvc\\.trusted-proxies(\\s*[=:].*)?$/i'],
      answer: '`spring.cloud.gateway.server.webmvc.trusted-proxies`, a regular expression such as `10\\.0\\.0\\.\\d+` for the load balancer.',
      why: 'Unset by default, so no forwarding headers are added; set it to your proxies only, or clients can forge their address.',
    },
  ],
  refs: [
    { title: 'Spring Cloud Gateway reference: Server Web MVC, RateLimiter filter', url: 'https://docs.spring.io/spring-cloud-gateway/reference/spring-cloud-gateway-server-webmvc/filters/ratelimiter.html' },
    { title: 'Spring Cloud Gateway reference: Server Web MVC, TokenRelay filter', url: 'https://docs.spring.io/spring-cloud-gateway/reference/spring-cloud-gateway-server-webmvc/filters/tokenrelay.html' },
    { title: 'Kubernetes documentation: DNS for Services and Pods', url: 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/' },
  ],
};
