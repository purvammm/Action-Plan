// Lesson 7.1 · Spring's cache abstraction
export default {
  id: 'l7-1',
  num: '7.1',
  title: "Spring's cache abstraction",
  minutes: 60,
  label: 'High priority',
  prereqs: ['l2-4', 'l6-6'],
  simple:
    'A cache keeps the answer to an expensive question, so the next caller gets it without asking the database again. In Spring you mark a method with `@Cacheable`, and a proxy checks the cache before the method runs and stores the result afterwards. The hard part is not storing answers but knowing when a stored answer has become wrong.',
  analogy: {
    text:
      'Think of the chalkboard of today\'s prices next to the counter of a kirana store in Kothrud. When a customer asks the price of toned milk, the owner reads the board instead of opening the supplier\'s ledger. When the supplier changes a price, someone must rub out the old figure and write the new one; if nobody does, every customer is quoted yesterday\'s price until the board is wiped at closing time.',
    limit:
      'The analogy stops at the single board: every pod of a Spring service keeps its own in-memory cache, so correcting one copy leaves the others wrong, which is the problem lesson 7.3 solves.',
  },
  how: `#### What the annotations really do

The cache annotations are metadata, like \`@Transactional\` in [lesson 2.4](#/learn/m02/l2-4). \`@EnableCaching\` registers a \`CacheInterceptor\` behind an advisor, and the auto-proxy creator wraps every bean with cache annotations in a proxy. Boot's \`CacheAutoConfiguration\` is conditional on that interceptor (\`@ConditionalOnBean(CacheAspectSupport.class)\`), so without \`@EnableCaching\` there is no \`CacheManager\` and every annotation is silently ignored. The pitfalls run printed \`CacheManager beans: 0\` and loaded the same product twice, with no warning.

On a call, the interceptor computes a key, asks the \`CacheManager\` for each named \`Cache\`, and then:

| Annotation | Runs the method? | Effect on the cache | Typical use |
|---|---|---|---|
| \`@Cacheable\` | only on a miss | stores the result after a miss | reads: \`product(sku)\` |
| \`@CachePut\` | always | stores the result, replacing the entry | updates that return the new state |
| \`@CacheEvict\` | always | removes one key, or all with \`allEntries = true\` | updates, deletes, delisting |
| \`@Caching\` | as its parts | groups several of the above | a price change that also clears searches |

\`@CacheEvict\` runs *after* the method by default (\`beforeInvocation = false\`), so a method that throws leaves the entry alone. \`@CacheConfig\` on the class sets shared defaults such as \`cacheNames\`.

{{diagram:l7-1-proxy}}

#### Keys, conditions and SpEL

Without a \`key\`, Spring's \`SimpleKeyGenerator\` builds one from the arguments: no arguments give \`SimpleKey.EMPTY\`, one argument is the key itself, several are wrapped in a \`SimpleKey\`. The method name is *not* part of the key. Two methods that share the cache name \`products\` and take the same SKU therefore read each other's entries: in the recorded run \`stockLevel("RR-SKU-0042")\` received the cached product name and failed with \`ClassCastException: class java.lang.String cannot be cast to class java.lang.Integer\`. Give each result type its own cache name.

Keys and rules are SpEL expressions over the arguments (\`#sku\`, \`#store + ':' + #sku\`) and, after the call, the return value (\`#result\`). \`condition\` is evaluated *before* the call: when it is false the cache is not consulted at all. \`unless\` is evaluated *after*: the lookup still happens, only the put is vetoed. The Caffeine statistics show the difference. \`search("mi")\` (two letters, \`condition = "#text.length() >= 3"\`) never touched the cache, while \`search("ghee")\` (empty result, \`unless = "#result.isEmpty()"\`) counted two misses and was never stored.

Spring unwraps \`Optional\`: it caches the value inside, or \`null\` for an empty one. Caffeine and the default managers allow \`null\` values, so a "not found" is cached for the full lifetime of the entry. In the run, \`product("RR-SKU-0107")\` after delisting returned \`null\` from the database once and from the cache afterwards: useful negative caching, but a re-listed product stays invisible for up to 10 minutes.

#### Proxy pitfalls

Everything from lesson 2.4 applies. A call on \`this\` skips the proxy: \`priceLabel()\` calls \`product()\` inside the same class and sent SQL on both calls. CGLIB cannot override \`private\` or \`final\` methods, so annotations there do nothing. Reading a *field* of a proxied bean from another bean reads the proxy's own, never-initialised copy; call a method instead.

#### Choosing a cache manager

Boot picks the first provider it finds in this order: Generic, JCache (JSR-107), Hazelcast, Infinispan, Couchbase, Redis, Caffeine, Cache2k, Simple. With both Redis and Caffeine on the classpath you get Redis unless you set \`spring.cache.type=caffeine\`. \`spring.cache.cache-names\` creates caches at start-up, which also lets Actuator bind their metrics.

**Caffeine** is the local cache to use: a bounded, concurrent map with expiry (\`expireAfterWrite\`, \`expireAfterAccess\`), size limits (\`maximumSize\`, or \`maximumWeight\` with a weigher), asynchronous \`refreshAfterWrite\`, and the W-TinyLFU eviction policy, which keeps frequently used entries better than plain LRU. Configure it with \`spring.cache.caffeine.spec=maximumSize=10000,expireAfterWrite=10m,recordStats\`. The **Simple** provider (\`ConcurrentMapCacheManager\`) has no size limit and no expiry: fine in a test, a memory leak in production.

A local cache stores *references*. A caller that changes a returned object changes the cached one: in the run, a caller removed out-of-stock items from the list it received and the next caller got 2 products instead of 3. Cache records and \`List.copyOf(...)\`; Redis does not have this problem because it stores bytes, but it has others (lesson 7.2).

#### Two-level caching

A two-level cache puts a small Caffeine cache in each pod (L1, a hit costs microseconds and no network) in front of Redis (L2, shared by all pods, survives a deploy). Spring has no layered manager: \`CompositeCacheManager\` only asks its managers in turn for a cache with the requested name and uses the first one found. You write a small \`Cache\` implementation that reads L1, then L2, and on a change evicts both and tells the other pods to evict their L1. Lesson 7.3 builds one and shows the stale price you get without that message.

#### What not to cache

Cache for display, recompute for decisions. Product pages, category trees and store opening hours suit a cache. The price charged at checkout, stock at reservation time, payment status and anything security-related must come from the source of truth. Per-customer data needs the customer in the key, or one customer sees another's basket. Data that changes faster than it is reused only adds a hop: watch the hit ratio.`,
  diagrams: [
    {
      id: 'l7-1-proxy',
      type: 'sequence',
      title: 'A @Cacheable call through the proxy: a miss, then a hit',
      desc:
        'The controller calls product("RR-SKU-0042") on the CatalogueService proxy. The CacheInterceptor computes the key RR-SKU-0042 and asks the Caffeine cache named products, which misses. The interceptor invokes the real CatalogueService, which runs one SQL query on PostgreSQL, and the interceptor stores the returned product in the cache before returning it. On the second call the interceptor finds the key in the cache and returns the product without invoking the method, so no SQL runs.',
      actors: [
        { id: 'web', label: 'Controller', kind: 'service' },
        { id: 'proxy', label: 'Proxy + CacheInterceptor', kind: 'box' },
        { id: 'cache', label: 'Caffeine "products"', kind: 'store' },
        { id: 'svc', label: 'CatalogueService', kind: 'service' },
        { id: 'pg', label: 'PostgreSQL', kind: 'store' },
      ],
      steps: [
        { from: 'web', to: 'proxy', label: 'product("RR-SKU-0042")' },
        { from: 'proxy', to: 'cache', label: 'get(RR-SKU-0042)' },
        { from: 'cache', to: 'proxy', label: 'miss', style: 'reply' },
        { from: 'proxy', to: 'svc', label: 'invoke the method' },
        { from: 'svc', to: 'pg', label: 'select ... where sku = ?' },
        { from: 'svc', to: 'proxy', label: 'Product 30.00', style: 'reply' },
        { from: 'proxy', to: 'cache', label: 'put(RR-SKU-0042, product)' },
        { divider: 'second call' },
        { from: 'web', to: 'proxy', label: 'product("RR-SKU-0042")' },
        { from: 'proxy', to: 'cache', label: 'get(RR-SKU-0042)' },
        { from: 'cache', to: 'proxy', label: 'hit: no method call, no SQL', style: 'reply' },
      ],
    },
  ],
  example: {
    intro:
      'Two recorded runs of `catalogue-service` on Boot 4.2.1 with Caffeine 3.3.1. The first, against PostgreSQL 19, calls every annotation and prints whether each call reached the database (`SQL x1`) or was answered by the cache, then the Caffeine statistics. The second reproduces three mistakes that reach production code reviews: one cache name for two result types, a mutable list in an in-memory cache, and a missing `@EnableCaching`.',
    tabs: [
      { label: 'Annotations at work', example: 'm07/l7-1/cache-annotations' },
      { label: 'Three classic pitfalls', example: 'm07/l7-1/cache-pitfalls' },
    ],
    after:
      'Follow the price of toned milk through the first run. `@CachePut` wrote the sale price of ₹25.00 into `products`, yet `search(milk)` still answered ₹30.00 from its own cache: an update must invalidate every cache that embeds the changed data, which `changePriceEverywhere` does with `@Caching`. The statistics count only calls that consulted the cache, so the `condition` calls are missing from them. In the second run, the `--rr.caching=off` start shows the most dangerous property of the abstraction: without `@EnableCaching` the application behaves correctly, only slowly, and nothing tells you.',
  },
  tryIt: [
    {
      id: 'l7-1-t1',
      type: 'predict',
      prompt:
        'A fresh `catalogue-service` (Caffeine, `allowNullValues` left at its default) runs these calls in order. How many SQL statements reach PostgreSQL in total?',
      code: `catalogue.product("RR-SKU-0311");        // @Cacheable("products")
catalogue.product("RR-SKU-0311");
catalogue.changePrice("RR-SKU-0311", new BigDecimal("36.00"));   // @CachePut(key = "#result.sku()")
catalogue.product("RR-SKU-0311");
catalogue.delist("RR-SKU-0311");         // @CacheEvict(key = "#sku")
catalogue.product("RR-SKU-0311");        // returns null: the product is no longer listed
catalogue.product("RR-SKU-0311");`,
      options: [
        { text: '4', correct: true, why: 'Right: one miss, one hit, the `@CachePut` update (it always runs), a hit with the fresh price, the `delist` update, one miss that loads `null`, and a hit on the cached `null`, the same ending as the recorded `RR-SKU-0107` calls. Four statements in total.' },
        { text: '5', correct: false, why: 'That counts the last call as a miss. Caffeine stores `null` by default, so the "not found" is answered from the cache.' },
        { text: '7', correct: false, why: 'That ignores the cache altogether; only `@CachePut` and `@CacheEvict` methods always run.' },
        { text: '3', correct: false, why: '`@CachePut` never skips its method: it runs the update and then stores the result.' },
      ],
    },
    {
      id: 'l7-1-t2',
      type: 'fixbug',
      prompt:
        'After a release, the store dashboard crashes with `ClassCastException` on the second request for any SKU. Click the line that causes it.',
      code: `@Service
class StoreDashboard {
    @Cacheable("products")
    public Product product(String sku) { return products.find(sku); }

    @Cacheable("products")
    public Integer stockAtBaner(String sku) { return stock.available("PNQ-BANER", sku); }
}`,
      bugLines: [6],
      fix: 'Give the stock result its own cache, `@Cacheable("stock")`, and include the store in the key (`key = "\'PNQ-BANER:\' + #sku"`) so a later multi-store version cannot collide either.',
      why: 'The default key is the single argument, and the method name is not part of it. Both methods write and read the entry `RR-SKU-0042` in the same cache, so one of them receives the other\'s type, exactly as the recorded `stockLevel` call did.',
    },
    {
      id: 'l7-1-t3',
      type: 'design',
      prompt:
        'The Diwali sale starts at 18:00 and the product page of `catalogue-service` is the hottest endpoint. Which caching plan do you approve?',
      options: [
        { text: 'Cache the product page in Caffeine (10 minutes, bounded size) and evict on price changes; checkout reads the price from PostgreSQL inside the order transaction.', correct: true, why: 'Right. The page tolerates a short, bounded staleness and has a high hit ratio, while the price that is charged comes from the source of truth, so a stale entry can never cost money.' },
        { text: 'Cache the page and let checkout reuse the cached price, because it was correct when cached.', correct: false, why: 'A cached price is a copy with no guarantee; at the end of the sale it charges ₹25.00 for milk that costs ₹30.00, or the reverse.' },
        { text: 'Use `ConcurrentMapCacheManager`: no configuration, and products are few.', correct: false, why: 'The Simple provider has no expiry and no size limit, so a missed eviction lasts until the next restart and memory grows with every key ever requested.' },
        { text: 'Do not cache at all; add read replicas instead.', correct: false, why: 'Replicas help with load but add replication lag, which is its own staleness, and every read still costs a query. A bounded cache with a clear invalidation rule is cheaper for a read-mostly page.' },
      ],
    },
  ],
  mistakes: [
    {
      mistake: 'Adding `@Cacheable` and forgetting `@EnableCaching`, then concluding from a fast laptop that caching works.',
      fix: 'Put `@EnableCaching` on a configuration class and prove it in a test: call the method twice and assert one repository call, or check that a `CacheManager` bean exists.',
    },
    {
      mistake: 'Sharing one cache name between methods that return different types or mean different things.',
      fix: 'One cache name per kind of result (`products`, `stock`, `search`), and explicit keys that contain every input that changes the answer.',
    },
    {
      mistake: 'Returning mutable objects or `ArrayList`s from methods cached in Caffeine.',
      fix: 'Return records and unmodifiable collections (`List.copyOf`, `Collectors.toUnmodifiableList()`), so no caller can change the shared copy.',
    },
    {
      mistake: 'Evicting the entity cache on an update but forgetting the caches that embed it: search results, category lists, the home-screen offers.',
      fix: 'List every cache that contains the changed data next to the update method and evict them together with `@Caching`, or give derived caches short TTLs.',
    },
    {
      mistake: 'Caching a per-customer response under a key without the customer, such as `@Cacheable("basket") basket(String store)`.',
      fix: 'Include the customer in the key (`key = "#customerId + \':\' + #store"`) or do not cache personal data in a shared cache at all. A wrong key here is a data leak, not a performance bug.',
    },
    {
      mistake: 'Running the default Simple provider in production because no cache library was added.',
      fix: 'Add Caffeine (or Redis) explicitly and set a size limit and a TTL; check `GET /actuator/caches` to see which manager and caches are really in use.',
    },
  ],
  production:
    'Teams agree a staleness budget per cache with the product owner and encode it as the TTL: "a product page may show a price up to 10 minutes old, the checkout never". The TTL is the upper bound for the day an eviction is missed. With Actuator, Boot binds every cache created at start-up to Micrometer: `cache.gets` tagged `result=hit|miss`, `cache.puts` and `cache.evictions` (Caffeine needs `recordStats`), and `GET /actuator/caches` lists managers and caches, with `DELETE` to clear one during an incident. Watch the hit ratio after each release: a sudden drop usually means a key change, such as a new argument that made every key unique. A cache can also hide a bad query until the cache is cold, for example after a deploy at peak, so fix the query and its index first and cache second. Size local caches by entry count or weight against the heap you budgeted (lesson 12.3): 10,000 product records of about 1 KB each cost about 10 MB per pod. Keep security-sensitive and personal data out of shared caches, and never cache an authorisation decision longer than the token it came from.',
  deeper:
    'Several hooks sit behind the annotations. A `KeyGenerator` bean (referenced with `keyGenerator = "..."`) replaces `SimpleKeyGenerator`; a `CacheResolver` chooses caches at run time, for example per tenant. `CachingConfigurer` sets the defaults, including the `CacheErrorHandler`: the default `SimpleCacheErrorHandler` rethrows, so a cache failure fails the request, while a logging handler turns the cache into an optimisation that may disappear. `@Cacheable(sync = true)` asks the provider to compute a missing value once per key; Caffeine honours it inside one JVM, and lesson 7.3 measures what Redis does with it. Methods returning `CompletableFuture`, `Mono` or `Flux` are cached when the value completes; with Caffeine set `spring.cache.caffeine.cache-mode=async` so that lookups return futures too. Caffeine\'s `refreshAfterWrite` serves the old value while one thread reloads it in the background, a stale-while-revalidate behaviour that the annotations alone cannot express. Spring also understands the JSR-107 annotations (`@CacheResult`, `@CacheRemove`) when a JCache provider is present.',
  interview: {
    answer:
      '`@Cacheable` is metadata that a proxy acts on. `@EnableCaching` registers a cache interceptor; on each call it builds a key, by default from the arguments, looks it up in the named caches, and on a miss invokes the method and stores the result. `@CachePut` always runs the method and replaces the entry, and `@CacheEvict` removes it after the method succeeds. The pitfalls are the same as for `@Transactional`: self-invocation and private methods bypass the proxy. On top of that, two methods sharing a cache name collide on the same key, and Caffeine hands out references, so cached values must be immutable. I use Caffeine for local caches with a size limit and a TTL, and I never cache the price that checkout charges.',
    followUps: [
      {
        q: 'What is the difference between `@Cacheable` and `@CachePut`?',
        a: '`@Cacheable` skips the method on a hit, so it suits reads. `@CachePut` never skips it and always writes the result, so it suits updates that return the new state. Putting both on one method is a mistake: the method would always run.',
      },
      {
        q: 'When is `null` cached, and is that good?',
        a: 'With Caffeine and the default managers, null values are allowed, and an empty `Optional` is cached as null. That is negative caching: it protects the database from repeated lookups of missing SKUs, but it hides a newly listed product until the entry expires, so give "not found" a short TTL or use `unless = "#result == null"`.',
      },
    ],
  },
  recall: {
    line: 'A proxy does the caching: key from the arguments, @Cacheable skips the method on a hit, @CachePut always runs it, @CacheEvict removes after success; condition before, unless after; needs @EnableCaching; Caffeine holds references.',
    cards: [
      { front: 'What happens to `@Cacheable` methods when `@EnableCaching` is missing?', back: 'Nothing: there is no cache interceptor, Boot creates no `CacheManager`, and every call runs the method. There is no error or warning.' },
      { front: 'How does `condition` differ from `unless` on `@Cacheable`?', back: '`condition` is evaluated before the call; when false the cache is not consulted at all. `unless` is evaluated after the call and only vetoes storing the result; the lookup still happened.' },
      { front: 'What key does `SimpleKeyGenerator` build for `product(String sku)`?', back: 'The argument itself, `"RR-SKU-0042"`. The method name is not part of the key, so another method on the same cache name with the same argument reads the same entry.' },
      { front: 'Why should values cached in Caffeine be immutable?', back: 'Caffeine stores references in the heap, so a caller that modifies a returned object or list modifies the cached copy for every later caller.' },
    ],
  },
  quick: [
    {
      id: 'l7-1-q1',
      type: 'single',
      prompt: 'A `@CacheEvict(cacheNames = "products", key = "#sku")` method throws an exception halfway through. What happens to the entry?',
      options: [
        { text: 'It stays in the cache, because eviction runs after the method by default.', correct: true, why: '`beforeInvocation` defaults to `false`, so a failed method does not evict. Set it to `true` when the entry must go even if the method fails.' },
        { text: 'It is removed before the method starts.', correct: false, why: 'That only happens with `beforeInvocation = true`.' },
        { text: 'The whole cache is cleared.', correct: false, why: 'Clearing needs `allEntries = true`, and it also runs after a successful call by default.' },
      ],
    },
    {
      id: 'l7-1-q2',
      type: 'multi',
      prompt: 'Which calls bypass the cache although the method is annotated `@Cacheable`? Select all that apply.',
      options: [
        { text: 'A call from another method of the same class, through `this`', correct: true, why: 'Self-invocation never reaches the proxy; the recorded `priceLabel` sent SQL twice.' },
        { text: 'A call to a `private` annotated method', correct: true, why: 'A CGLIB proxy cannot override a private method, so no interceptor runs.' },
        { text: 'A call when the application has no `@EnableCaching`', correct: true, why: 'There is no interceptor at all.' },
        { text: 'A call from a controller to the injected service bean', correct: false, why: 'That is the normal path through the proxy, and it is cached.' },
      ],
    },
    {
      id: 'l7-1-q3',
      type: 'short',
      prompt: 'Which Boot property forces Caffeine when Redis is also on the classpath? Give the property with its value.',
      accept: ['spring.cache.type=caffeine', '/^spring\\.cache\\.type\\s*[=:]\\s*caffeine$/i'],
      answer: '`spring.cache.type=caffeine`',
      why: 'Boot detects providers in a fixed order and Redis comes before Caffeine, so with both present it builds a `RedisCacheManager` unless you choose the type.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: cache abstraction', url: 'https://docs.spring.io/spring-framework/reference/integration/cache.html' },
    { title: 'Spring Boot reference: caching', url: 'https://docs.spring.io/spring-boot/reference/io/caching.html' },
    { title: 'Caffeine wiki (eviction, expiry, refresh, statistics)', url: 'https://github.com/ben-manes/caffeine/wiki' },
  ],
};
