// Lesson 2.4 · Proxies and AOP
export default {
  id: 'l2-4',
  num: '2.4',
  title: 'Proxies and AOP',
  minutes: 60,
  label: 'High priority',
  prereqs: ['l2-2'],
  simple:
    'Spring adds behaviour such as transactions, caching or running a method in the background without changing your class: it gives other beans a stand-in object, a proxy, that does the extra work and then calls your real object. The extra work happens only when a call passes through that stand-in. When one method of your class calls another method of the same class, the call never reaches the proxy, so the annotation on the second method is silently ignored.',
  analogy: {
    text:
      'A proxy is the front desk of a Rasoi Rush dark store. Every request from outside, a rider collecting an order or a supplier dropping stock, goes through the desk, which logs it, checks the paperwork and only then calls the right person inside. But when a packer inside asks the store-room keeper for a crate, nobody walks out to the front desk: the request goes straight across the room, unlogged and unchecked. That inside request is self-invocation.',
    limit:
      'The analogy breaks at identity: a JDK proxy only implements your interfaces and cannot be cast to your class, and a CGLIB proxy is a generated subclass whose own fields stay empty, which no real front desk is.',
  },
  how: `#### What a proxy is and when it appears

Annotations such as \`@Transactional\`, \`@Cacheable\` and \`@Async\` are only metadata. In step 6 of the bean lifecycle ([lesson 2.2](#/learn/m02/l2-2)), an *auto-proxy creator*, a \`BeanPostProcessor\`, checks each new bean against the registered *advisors*. An advisor pairs a *pointcut*, which selects methods, with *advice*, the code to run around them. If any advisor matches, the container stores a proxy instead of the bean, and every other bean is injected with that proxy. A call on the proxy walks a chain of interceptors, such as \`TransactionInterceptor\`, \`CacheInterceptor\`, the async interceptor and your own aspects, and the last link calls the real object, the *target*.

For \`@Transactional\`, the \`TransactionInterceptor\` reads the attributes (propagation, isolation, read-only, rollback rules), asks the \`PlatformTransactionManager\` to begin or join a transaction, calls the target, and then commits, or rolls back on a \`RuntimeException\` or \`Error\`. Propagation and rollback rules are covered in depth in [lesson 6.5](#/learn/m06/l6-5).

#### JDK dynamic proxies and CGLIB proxies

| | JDK dynamic proxy | CGLIB proxy |
|---|---|---|
| What it is | a \`java.lang.reflect.Proxy\` that implements the bean's interfaces | a generated subclass, \`PaySetuGateway$$SpringCGLIB$$0\` |
| Can be injected as | the interfaces only | the class and its interfaces |
| Methods it can intercept | interface methods | non-private, non-final methods |
| Chosen by default | plain Spring, when the bean implements an interface | no interface, \`proxyTargetClass = true\`, or Boot (\`spring.aop.proxy-target-class=true\`) |

The recorded run shows each row. With plain Spring's default, \`paySetuGateway\` became \`$Proxy17\`, and \`getBean(PaySetuGateway.class)\` failed with \`NoSuchBeanDefinitionException\`, because the proxy is a \`PaymentGateway\` but not a \`PaySetuGateway\`. \`RiderPayouts\`, with no interface, got a CGLIB proxy anyway, and Spring 7's \`@Proxyable(ProxyType.TARGET_CLASS)\` forced one for \`cashOnDeliveryGateway\` alone. With class-based proxies, a \`final\` method cannot be overridden, so it runs on the proxy instance itself. Spring creates that instance through Objenesis without running your constructor, so its fields are empty: \`merchantId()\` returned \`null\` on the proxy and \`RR-MERCHANT-PNQ\` on the target, and Spring warned about it at start-up. \`private\` methods are never intercepted by either kind; since Spring 6.0, \`protected\` and package-private \`@Transactional\` methods work with class-based proxies.

#### Self-invocation

{{diagram:l2-4-self-invocation}}

Inside the target, \`this\` is the target, not the proxy. So when \`OrderService.importAll()\` calls \`place()\`, the call never meets an interceptor. The recorded run on PostgreSQL printed \`transaction active=false\` for that path, each \`insert\` committed on its own, and the failed order \`RR-PNQ-2027-000131\` stayed in the table: a half-placed order. Called from \`CheckoutFacade\`, through the proxy, the same method ran in a transaction and the failed \`RR-PNQ-2027-000133\` was rolled back. \`@Cacheable\` and \`@Async\` failed the same way: three price lookups instead of one, and \`sendSms\` ran on \`main\` instead of an executor thread. The fixes, in order of preference:

1. Move the method to another bean, as \`CheckoutFacade\` does, or split the class by responsibility.
2. Inject the proxy into the class itself, for example \`ObjectProvider<OrderService> self\`, and call \`self.getObject().place(...)\`.
3. Call \`AopContext.currentProxy()\` after setting \`@EnableAspectJAutoProxy(exposeProxy = true)\`. The Spring reference calls this a last resort, because it ties the class to Spring AOP.
4. Manage the transaction in code with \`TransactionTemplate\`.
5. Use AspectJ compile-time or load-time weaving, which changes the class's bytecode and has no self-invocation gap, at the cost of a special build or a Java agent.

#### Writing an aspect: pointcuts and advice

An *aspect* is a bean annotated \`@Aspect\` whose methods are advice. The pointcut expression selects the methods: \`execution(* in.rasoirush.order..*Service.*(..))\` matches by signature, \`within(in.rasoirush.payment..*)\` by package, \`@annotation(in.rasoirush.payment.Audited)\` by annotation, and \`bean(paySetuGateway)\` by bean name. \`@Before\`, \`@AfterReturning\`, \`@AfterThrowing\` and \`@After\` (like \`finally\`) run at fixed points; \`@Around\` wraps the call and must call \`proceed()\` and return its result. With several aspects, \`@Order\` on the aspect class decides nesting: the lowest value is the outermost. Spring AOP intercepts only method calls on beans, through their proxies; constructors, field access and objects created with \`new\` need AspectJ weaving.

#### Boot 4: \`spring-boot-starter-aspectj\`

Boot 4 renamed \`spring-boot-starter-aop\` to \`spring-boot-starter-aspectj\`. The starter brings \`spring-aop\` and \`aspectjweaver\` (1.9.27 with Boot 4.2.1), and \`AopAutoConfiguration\` enables \`@EnableAspectJAutoProxy\` for you (\`spring.aop.auto=true\`) with class-based proxies (\`spring.aop.proxy-target-class=true\`). \`@Transactional\`, \`@Cacheable\` and \`@Async\` do not need the starter: they use Spring's own proxy infrastructure, and Boot makes those proxies class-based as well. You need it for your own \`@Aspect\` classes.`,
  diagrams: [
    {
      id: 'l2-4-self-invocation',
      type: 'sequence',
      title: 'Through the proxy versus a call on this',
      colW: 124,
      desc:
        'First path: CheckoutFacade calls place() on the OrderService proxy. The proxy hands the call to the TransactionInterceptor, which begins a transaction on PostgreSQL and calls place() on the target. The target inserts the order and throws, so the interceptor rolls back and no row is left. Second path: the caller invokes importAll() on the proxy; importAll has no annotation, so the proxy passes straight through to the target. Inside the target, importAll calls this.place(), which never reaches the proxy or the interceptor. The insert autocommits, and after the exception the row of the failed order stays.',
      actors: [
        { id: 'caller', label: 'Caller', kind: 'actor' },
        { id: 'proxy', label: 'OrderService proxy', kind: 'box' },
        { id: 'tx', label: 'Transaction interceptor', kind: 'box' },
        { id: 'target', label: 'OrderService target', kind: 'service' },
        { id: 'pg', label: 'PostgreSQL', kind: 'store' },
      ],
      steps: [
        { from: 'caller', to: 'proxy', label: 'place(…000133)' },
        { from: 'proxy', to: 'tx', label: 'invoke' },
        { from: 'tx', to: 'pg', label: 'begin' },
        { from: 'tx', to: 'target', label: 'place()' },
        { from: 'target', to: 'pg', label: 'insert' },
        { from: 'target', to: 'tx', label: 'throws', style: 'bad' },
        { from: 'tx', to: 'pg', label: 'rollback: no row left' },
        { divider: 'self-invocation' },
        { from: 'caller', to: 'proxy', label: 'importAll(…)' },
        { from: 'proxy', to: 'target', label: 'no advice: straight through' },
        { from: 'target', to: 'target', label: 'this.place()', style: 'self' },
        { from: 'target', to: 'pg', label: 'insert, autocommit' },
        { note: 'throws after the insert: the …000131 row stays', over: ['target', 'pg'] },
      ],
    },
  ],
  example: {
    intro:
      'Three examples. The first, on PostgreSQL 19 with plain Spring 7.1.1, calls the same `@Transactional`, `@Cacheable` and `@Async` methods twice: once on `this` from inside `OrderService`, and once through the proxy from another bean. The second shows which kind of proxy each bean gets, with the Framework\'s interface-based default and with class-based proxies, and what a `final` method does on a CGLIB proxy. The third is a Boot 4.2.1 application with `spring-boot-starter-aspectj` and no `@EnableAspectJAutoProxy`. With no logging library on the classpath, plain Spring logs through `java.util.logging`; a small `logging.properties` prints each of its warnings on one short line.',
    tabs: [
      { label: 'Self-invocation', example: 'm02/l2-4/self-invocation' },
      { label: 'JDK and CGLIB proxies', example: 'm02/l2-4/proxy-types' },
      { label: 'Boot: spring-boot-starter-aspectj', example: 'm02/l2-4/boot-aspectj' },
    ],
    after:
      'In the self-invocation run, the same `place()` method printed `transaction active=false` when called on `this`, and the failed order `RR-PNQ-2027-000131` stayed in the table. Through the proxy the transaction was active and `RR-PNQ-2027-000133` was rolled back. The cache and the executor were bypassed in the same way. Spring also logged that it found no task executor bean and fell back to `SimpleAsyncTaskExecutor`, which starts a new thread for every task. In the proxy-type run, the interface-based proxy could not be fetched by its class, `@Proxyable` changed one bean only, and the `final` method returned `null` on the CGLIB proxy while the target held `RR-MERCHANT-PNQ`. Notice also that the advice saw `PaymentGateway.charge(..)` through the JDK proxy and `PaySetuGateway.charge(..)` through CGLIB. The Boot run chose CGLIB without being asked, switched to a JDK proxy with one property, and the dependency tree shows what the renamed starter contains. The lab [Spring without Boot](#/learn/m02/lab/lab-m02-spring-without-boot) has you fix a self-invocation bug two ways and prove it with tests.',
  },
  tryIt: [
    {
      id: 'l2-4-t1',
      type: 'predict',
      prompt:
        'In `order-service`, `OrderService.placeAll(List<OrderRequest>)` has no annotation and loops over `place(request)`, which is `@Transactional` and inserts the order row before it checks stock. The third of five orders fails its stock check with an `IllegalStateException`, which `placeAll` does not catch. Which order rows are left?',
      options: [
        { text: 'Orders 1, 2 and the failed order 3; orders 4 and 5 never ran', correct: true, why: 'Right. `place()` is called on `this`, so no transaction exists and every insert commits at once, as `RR-PNQ-2027-000131` did in the recorded run. The exception then ends the loop.' },
        { text: 'Orders 1 and 2: order 3 was rolled back', correct: false, why: 'That is what happens when each `place()` call goes through the proxy, as `RR-PNQ-2027-000133` did.' },
        { text: 'None: the whole batch was rolled back', correct: false, why: 'Only if `placeAll` itself were transactional and called through the proxy, and then a single failure would undo all five.' },
        { text: 'All five: the proxy catches the exception', correct: false, why: 'Proxies never swallow exceptions; the `IllegalStateException` reaches the caller of `placeAll`.' },
      ],
    },
    {
      id: 'l2-4-t2',
      type: 'design',
      prompt:
        'You must make each order of a nightly import run in its own transaction, so that one bad order does not undo the others or leave a half-written row. Which change do you make to `OrderService.placeAll`, which calls `place()` on `this`?',
      options: [
        { text: 'Move the loop into a new `OrderImporter` bean that calls `orderService.place(...)` for each order and catches failures per order.', correct: true, why: 'Every call now crosses the proxy, the class contains no Spring-specific tricks, and a test can check the rows left after a failure. This is the fix the Spring reference prefers.' },
        { text: 'Inject `ObjectProvider<OrderService>` into `OrderService` and call `self.getObject().place(...)`.', correct: false, why: 'It works and the reference lists it, but the class now relies on being proxied, and the next developer may "simplify" it back to `this.place(...)`. Prefer a separate bean.' },
        { text: 'Call `((OrderService) AopContext.currentProxy()).place(...)` with `exposeProxy = true`.', correct: false, why: 'It works, but the reference calls it a last resort: it couples business code to Spring AOP and fails when the class runs without a proxy, for example in a unit test.' },
        { text: 'Annotate `placeAll` with `@Transactional` as well.', correct: false, why: 'All orders would share one transaction, so the first failure would roll back the whole import: a different behaviour from one transaction per order.' },
        { text: 'Make `place()` private so that only `placeAll` can call it.', correct: false, why: 'Proxies never intercept `private` methods, so this guarantees that no transaction ever starts.' },
      ],
    },
    {
      id: 'l2-4-t3',
      type: 'fixbug',
      prompt: 'After this timing aspect was added to `catalogue-service`, every `@Timed` method returns `null`, and some failures disappear from the logs. Click the two faulty lines.',
      code: `@Aspect
@Component
class TimingAspect {
    private static final Logger log = LoggerFactory.getLogger(TimingAspect.class);

    @Around("@annotation(in.rasoirush.catalogue.Timed)")
    public Object time(ProceedingJoinPoint call) throws Throwable {
        long start = System.nanoTime();
        call.proceed();
        log.info("{} took {} ms", call.getSignature().toShortString(), (System.nanoTime() - start) / 1_000_000);
        return null;
    }
}`,
      bugLines: [9, 11],
      fix: 'Keep and return the result, and log in a `finally` block so that exceptions still propagate: `try { return call.proceed(); } finally { log.info(...); }`.',
      why: '`@Around` advice replaces the method call: whatever it returns is what the caller gets. Discarding `proceed()`\'s result and returning `null` breaks every advised method.',
    },
  ],
  mistakes: [
    {
      mistake: 'Calling a `@Transactional`, `@Cacheable` or `@Async` method on `this` and expecting the annotation to apply.',
      fix: 'Call it from another bean, or split the class. The recorded run left a failed order in the table for exactly this reason.',
    },
    {
      mistake: 'Putting `@Transactional` on a `private` or `final` method, or on a `final` class.',
      fix: 'Proxies can only intercept methods they can override or implement. Use non-private, non-final methods on non-final classes; in Kotlin, apply the `kotlin-spring` (all-open) compiler plugin.',
    },
    {
      mistake: 'Injecting the implementation class when the bean has a JDK proxy (plain Spring, or Boot with `spring.aop.proxy-target-class=false`).',
      fix: 'Inject the interface. The recorded `getBean(PaySetuGateway.class)` failed with `NoSuchBeanDefinitionException` for this reason.',
    },
    {
      mistake: 'Writing `@Around` advice that ignores the result of `proceed()` or swallows exceptions.',
      fix: 'Always `return call.proceed();`, and use `try`/`finally` for work that must happen after the call.',
    },
    {
      mistake: 'Leaving `@Async` on the default executor.',
      fix: 'Plain Spring falls back to `SimpleAsyncTaskExecutor`, one new thread per call; Boot\'s auto-configured executor has 8 core threads but an unbounded queue by default. Define a bounded executor and name its threads.',
    },
    {
      mistake: 'Adding `spring-boot-starter-aspectj` "to make `@Transactional` work".',
      fix: 'Transactions, caching and `@Async` work without it. Add the starter only when you write your own `@Aspect` classes.',
    },
  ],
  production:
    'Proxies explain a large share of "the annotation does nothing" incidents, and these bugs rarely fail loudly. The recorded import left a half-placed order behind; in production that becomes stock reserved for an order that never existed, found days later in a reconciliation report. Guard proxy boundaries with tests that assert behaviour: the rows left after a failure, `TransactionSynchronizationManager.isActualTransactionActive()` inside the method, `AopUtils.isAopProxy(bean)` on the bean. Keep transaction boundaries on service methods that callers reach through the proxy, and split classes when an internal call needs different behaviour. The per-call cost of a proxy is small (a few extra stack frames per interceptor), but stack traces get deeper, and every `@Async` method is only as good as its executor: an unbounded one turns an IPL-final burst of 10,000 SMS messages into 10,000 threads or an ever-growing queue. Security is affected too: method annotations such as `@PreAuthorize` ([lesson 8.3](#/learn/m08/l8-3)) are proxy-based, so a self-invoked call can skip an authorisation check. Treat that as a security bug, not a style issue.',
  deeper:
    'Proxy creation is ordinary bean post-processing. `@EnableTransactionManagement`, `@EnableCaching` and `@EnableAspectJAutoProxy` each register their advisors and make sure an auto-proxy creator exists. Spring keeps a single creator and escalates it to the most capable class, `InfrastructureAdvisorAutoProxyCreator`, then `AspectJAwareAdvisorAutoProxyCreator`, then `AnnotationAwareAspectJAutoProxyCreator`, and the strongest `proxyTargetClass` setting wins; since 7.0 `@EnableAsync` follows the same global setting. For each bean the creator collects the matching advisors, sorts them by order and builds the proxy with `ProxyFactory`, which chooses `JdkDynamicAopProxy` or `ObjenesisCglibAopProxy`. A call then walks a `ReflectiveMethodInvocation`: each interceptor calls `proceed()` to reach the next one, and the last calls the target. Order matters where interceptors meet. The transaction advisor has `Ordered.LOWEST_PRECEDENCE` by default, so an aspect with an explicit `@Order` runs outside the transaction, and Spring Framework 7\'s `@EnableResilientMethods` uses `LOWEST_PRECEDENCE - 1`, so `@Retryable` wraps the transaction and each attempt gets a fresh one. AspectJ weaving has no self-invocation gap because it rewrites the class itself, at compile time with `ajc` or at load time with a Java agent; Spring supports it with `@EnableTransactionManagement(mode = AdviceMode.ASPECTJ)`.',
  interview: {
    answer:
      '`@Transactional` is only metadata; a proxy does the work. At start-up a bean post-processor wraps every bean with transactional methods in a proxy, a CGLIB subclass by default in Boot or a JDK interface proxy in plain Spring, and other beans are injected with that proxy. When they call a transactional method, the proxy\'s `TransactionInterceptor` asks the transaction manager to begin or join a transaction, calls the real method, then commits, or rolls back on a runtime exception. Self-invocation fails because a call to `this.place()` inside the class goes straight to the target object and never passes through the proxy, so no interceptor runs: no transaction, no cache, no `@Async`. I fix it by moving the method to another bean, or by calling through an injected proxy.',
    followUps: [
      {
        q: 'When does Spring use a JDK dynamic proxy and when CGLIB?',
        a: 'Plain Spring uses a JDK proxy when the bean implements an interface and CGLIB otherwise. Boot sets `spring.aop.proxy-target-class=true`, so it uses CGLIB unless you change it, and Spring 7\'s `@Proxyable` overrides the choice per bean. CGLIB cannot intercept `final` or `private` methods.',
      },
      {
        q: 'Does `@Transactional` work on a `private` or `final` method?',
        a: 'No. A proxy can only intercept methods it can override or implement, so `private` and `final` methods never get a transaction. Since Spring 6.0, `protected` and package-private methods work with class-based proxies.',
      },
    ],
  },
  recall: {
    line: 'Annotations do nothing alone: a proxy (JDK for interfaces in plain Spring, CGLIB in Boot) runs the interceptors, and a call on this bypasses it, so @Transactional, @Cacheable and @Async are ignored.',
    cards: [
      { front: 'Why does a `@Transactional` method called on `this` run without a transaction?', back: 'The transaction logic lives in the proxy\'s interceptor, and a call on `this` goes straight to the target object. The recorded run printed `transaction active=false` and kept the failed order\'s row.' },
      { front: 'What proxy does plain Spring create for a bean that implements an interface, and what does Boot create?', back: 'Plain Spring: a JDK dynamic proxy that implements only the interfaces (`$Proxy17` in the run). Boot: a CGLIB subclass, because `spring.aop.proxy-target-class=true` by default.' },
      { front: 'Why did the `final` method `merchantId()` return `null` on the CGLIB proxy?', back: 'The subclass cannot override a `final` method, so it ran on the proxy instance, whose fields were never set because Objenesis skips the constructor.' },
      { front: 'What did Boot 4 rename `spring-boot-starter-aop` to, and when do you need it?', back: '`spring-boot-starter-aspectj`, which brings `spring-aop` and `aspectjweaver`. You need it only for your own `@Aspect` classes; `@Transactional`, `@Cacheable` and `@Async` work without it.' },
    ],
  },
  quick: [
    {
      id: 'l2-4-q1',
      type: 'single',
      prompt: 'Plain Spring, `@EnableAspectJAutoProxy` with defaults: `PaySetuGateway implements PaymentGateway` is advised by an aspect. What does `ctx.getBean(PaySetuGateway.class)` do?',
      options: [
        { text: 'Throws `NoSuchBeanDefinitionException`', correct: true, why: 'The bean is a JDK proxy that implements `PaymentGateway` but is not a `PaySetuGateway`, as recorded. Look it up by the interface.' },
        { text: 'Returns the proxy', correct: false, why: 'A JDK proxy is not an instance of the implementation class, so a lookup by that class finds nothing.' },
        { text: 'Returns the unproxied target', correct: false, why: 'The container stores only the proxy; the target is reachable only through it.' },
        { text: 'Returns a CGLIB proxy created on demand', correct: false, why: 'Proxies are created once, at bean creation; that needs `proxyTargetClass = true` or `@Proxyable(TARGET_CLASS)`.' },
      ],
    },
    {
      id: 'l2-4-q2',
      type: 'multi',
      prompt: 'Which annotations are silently ignored when their method is called on `this` from another method of the same bean? Select all that apply.',
      options: [
        { text: '`@Transactional`', correct: true, why: 'The recorded run printed `transaction active=false` on that path.' },
        { text: '`@Cacheable`', correct: true, why: 'Three lookups instead of one in the recorded run.' },
        { text: '`@Async`', correct: true, why: 'The method ran on `main` instead of an executor thread.' },
        { text: '`@PreAuthorize`', correct: true, why: 'Method security is also proxy-based, which makes self-invocation a security risk.' },
        { text: '`@PostConstruct`', correct: false, why: 'The container itself calls it once during the lifecycle, not through a proxy, so self-invocation does not apply.' },
      ],
    },
    {
      id: 'l2-4-q3',
      type: 'short',
      prompt: 'Which Boot property, `true` by default, would you set to `false` to get JDK interface proxies instead of CGLIB?',
      accept: ['spring.aop.proxy-target-class', 'spring.aop.proxy-target-class=false', '/^spring\\.aop\\.proxy-target-class(=false)?$/i'],
      answer: '`spring.aop.proxy-target-class=false`',
      why: 'The recorded Boot run switched from `PaySetuGateway$$SpringCGLIB$$0` to a `$Proxy` class with exactly this property.',
    },
  ],
  refs: [
    { title: 'Spring Framework reference: Proxying mechanisms', url: 'https://docs.spring.io/spring-framework/reference/core/aop/proxying.html' },
    { title: 'Spring Framework reference: @AspectJ support', url: 'https://docs.spring.io/spring-framework/reference/core/aop/ataspectj.html' },
    { title: 'Spring Boot reference: Aspect-oriented programming', url: 'https://docs.spring.io/spring-boot/reference/features/aop.html' },
  ],
};
