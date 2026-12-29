// Spring Boot 3 to 4 migration page (#/reference/migration). Each item was checked on
// 29 December 2026 against the official migration guide, release notes or reference page it
// cites, and package names against the real Boot 4.2.1, Framework 7.1.1, Security 7.2.1,
// Testcontainers 2.0.5 and Boot 3.5.16 jars. Old code sits in "> [!LEGACY]" boxes (A13);
// the Boot 4.2 code after each box compiles against Boot 4.2.1 on JDK 25.
// Shape: { title, intro: md, items: [{ title, change: md, before: md, after: md, url, checked }] }.

const C = '2026-12-29';
const GUIDE = 'https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide';

export default {
  title: 'Spring Boot 3 to 4 migration',
  intro: `Spring Boot 4 is a major release: 4.2.1 runs on Spring Framework 7.1, Spring Security 7.2, Jakarta EE 11 (Servlet 6.1, Jakarta Persistence 3.2), Jackson 3 and JUnit 6, still with a Java 17 baseline (the course uses Java 25). Move in two hops: first to the latest 3.5 patch (3.5.16 on Maven Central), with every deprecation warning fixed, then to 4.2.1. Each item says what changed, shows the Boot 3 code in a box marked "Legacy, for migration", then the Boot 4.2 code, and links the source it was checked against.`,
  items: [
    {
      title: 'Modular starters and `spring-boot-starter-webmvc`',
      change: `Boot 4 splits the large auto-configuration jar into one module per technology, named \`spring-boot-<technology>\` with the root package \`org.springframework.boot.<technology>\`. Each technology has a starter, \`spring-boot-starter-<technology>\`, and a test companion, \`spring-boot-starter-<technology>-test\`, which brings \`spring-boot-starter-test\` with it ([lesson 3.1](#/learn/m03/l3-1)).

Two things break builds. A technology you used without a starter now needs one, or its auto-configuration is missing: Flyway needs \`spring-boot-starter-flyway\` (plus \`flyway-database-postgresql\` for PostgreSQL), Liquibase \`spring-boot-starter-liquibase\`. And test support comes from each technology's test starter. \`spring-boot-starter-web\` still resolves in 4.2.1, as a deprecated starter: use \`spring-boot-starter-webmvc\`. For a large application, \`spring-boot-starter-classic\` and \`spring-boot-starter-test-classic\` put every module back on the classpath as an intermediate step; remove them once the imports compile.`,
      before: `> [!LEGACY]
> A Boot 3.5 service: one web starter, Flyway without a starter, one test starter.
>
> \`\`\`xml title="pom.xml (Boot 3.5)"
> <dependency>
>   <groupId>org.springframework.boot</groupId>
>   <artifactId>spring-boot-starter-web</artifactId>
> </dependency>
> <dependency>
>   <groupId>org.flywaydb</groupId>
>   <artifactId>flyway-core</artifactId>
> </dependency>
> <dependency>
>   <groupId>org.springframework.boot</groupId>
>   <artifactId>spring-boot-starter-test</artifactId>
>   <scope>test</scope>
> </dependency>
> \`\`\``,
      after: `\`\`\`xml title="pom.xml (Boot 4.2)"
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-webmvc</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-flyway</artifactId>
</dependency>
<dependency>
  <groupId>org.flywaydb</groupId>
  <artifactId>flyway-database-postgresql</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-webmvc-test</artifactId>
  <scope>test</scope>
</dependency>
\`\`\``,
      url: `${GUIDE}#module-dependencies`,
      checked: C,
    },
    {
      title: 'Renamed starters: AspectJ and the security OAuth2 starters',
      change: `Several starters were renamed to match their modules. The old security and web-services names are still published for 4.2.1 as deprecated starters and will be removed in a later release; \`spring-boot-starter-aop\` is gone, its last version on Maven Central being 4.0.0-M2.

| Boot 3.5 | Boot 4.2 |
|---|---|
| \`spring-boot-starter-aop\` | \`spring-boot-starter-aspectj\` |
| \`spring-boot-starter-oauth2-resource-server\` | \`spring-boot-starter-security-oauth2-resource-server\` |
| \`spring-boot-starter-oauth2-client\` | \`spring-boot-starter-security-oauth2-client\` |
| \`spring-boot-starter-oauth2-authorization-server\` | \`spring-boot-starter-security-oauth2-authorization-server\` |
| \`spring-boot-starter-web-services\` | \`spring-boot-starter-webservices\` |

Before you add \`spring-boot-starter-aspectj\`, check that you need AspectJ at all. Spring's proxy-based features (\`@Transactional\`, \`@Cacheable\`, \`@Async\`) do not; your own \`@Aspect\` classes and annotations such as Micrometer's \`@Timed\` and \`@Counted\` do ([lesson 2.4](#/learn/m02/l2-4)). Spring Authorization Server is now part of Spring Security (\`spring-security-oauth2-authorization-server\` 7.2.1), so the \`spring-authorization-server.version\` property is gone: override \`spring-security.version\` instead.`,
      before: `> [!LEGACY]
> Boot 3.5 starter names:
>
> \`\`\`xml title="pom.xml (Boot 3.5)"
> <dependency>
>   <groupId>org.springframework.boot</groupId>
>   <artifactId>spring-boot-starter-aop</artifactId>
> </dependency>
> <dependency>
>   <groupId>org.springframework.boot</groupId>
>   <artifactId>spring-boot-starter-oauth2-resource-server</artifactId>
> </dependency>
> \`\`\``,
      after: `\`\`\`xml title="pom.xml (Boot 4.2)"
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-aspectj</artifactId>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-security-oauth2-resource-server</artifactId>
</dependency>
\`\`\``,
      url: `${GUIDE}#deprecated-starters`,
      checked: C,
    },
    {
      title: 'Undertow is gone',
      change: `Boot 4 requires Servlet 6.1, which Undertow does not support yet, so Boot dropped the Undertow starter and embedded Undertow; \`spring-boot-starter-undertow\` stops at 4.0.0-M1 on Maven Central. Tomcat 11.0 (11.0.30 in Boot 4.2.1) is the default server, and Jetty 12.1 (12.1.16) is the alternative. Remove any \`server.undertow.*\` keys and Undertow customisers by hand, and load-test again after the switch: thread and buffer settings do not carry over between servers.`,
      before: `> [!LEGACY]
> Boot 3.5 with Undertow instead of Tomcat:
>
> \`\`\`xml title="pom.xml (Boot 3.5)"
> <dependency>
>   <groupId>org.springframework.boot</groupId>
>   <artifactId>spring-boot-starter-web</artifactId>
>   <exclusions>
>     <exclusion>
>       <groupId>org.springframework.boot</groupId>
>       <artifactId>spring-boot-starter-tomcat</artifactId>
>     </exclusion>
>   </exclusions>
> </dependency>
> <dependency>
>   <groupId>org.springframework.boot</groupId>
>   <artifactId>spring-boot-starter-undertow</artifactId>
> </dependency>
> \`\`\``,
      after: `Keep the default Tomcat, or switch to Jetty the same way:

\`\`\`xml title="pom.xml (Boot 4.2, Jetty)"
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-webmvc</artifactId>
  <exclusions>
    <exclusion>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-tomcat</artifactId>
    </exclusion>
  </exclusions>
</dependency>
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-jetty</artifactId>
</dependency>
\`\`\``,
      url: `${GUIDE}#undertow`,
      checked: C,
    },
    {
      title: 'Jackson 3 and the `tools.jackson` packages',
      change: `Boot 4 auto-configures Jackson 3 (3.1.9 in Boot 4.2.1). Group IDs and packages move from \`com.fasterxml.jackson\` to \`tools.jackson\`, except the annotations: \`jackson-annotations\` keeps \`com.fasterxml.jackson.annotation\`, so \`@JsonProperty\` and \`@JsonIgnore\` compile unchanged. Jackson 3 exceptions extend \`RuntimeException\` instead of \`IOException\` ([lesson 4.2](#/learn/m04/l4-2)).

Boot auto-configures a \`JsonMapper\`; to replace it, declare a \`JsonMapper\` bean (an \`ObjectMapper\` bean is no longer enough), or better, customise Boot's builder so the \`spring.jackson.*\` properties keep working. Boot's own types were renamed: \`Jackson2ObjectMapperBuilderCustomizer\` is now \`JsonMapperBuilderCustomizer\`, \`@JsonComponent\` is \`@JacksonComponent\` and \`@JsonMixin\` is \`@JacksonMixin\`. The JSON-specific \`spring.jackson.read.*\` and \`spring.jackson.write.*\` keys move under \`spring.jackson.json.read.*\` and \`spring.jackson.json.write.*\`. Boot 4 registers every Jackson module it finds on the classpath, where Boot 3 registered only well-known ones (\`spring.jackson.find-and-add-modules=false\` turns this off). For a gradual move, \`spring.jackson.use-jackson2-defaults=true\` keeps Boot 3's defaults, and the deprecated \`spring-boot-jackson2\` module keeps a Jackson 2 mapper (2.21.9) for libraries that need one.`,
      before: `> [!LEGACY]
> Boot 3.5 with Jackson 2:
>
> \`\`\`java title="JsonConfig.java (Boot 3.5)"
> import com.fasterxml.jackson.databind.SerializationFeature;
> import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
>
> @Bean
> Jackson2ObjectMapperBuilderCustomizer indentOutput() {
>     return builder -> builder.featuresToEnable(SerializationFeature.INDENT_OUTPUT);
> }
> \`\`\``,
      after: `\`\`\`java title="JsonConfig.java (Boot 4.2)"
import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import tools.jackson.databind.SerializationFeature;

@Bean
JsonMapperBuilderCustomizer indentOutput() {
    return builder -> builder.enable(SerializationFeature.INDENT_OUTPUT);
}
\`\`\``,
      url: `${GUIDE}#upgrading-jackson`,
      checked: C,
    },
    {
      title: 'JSpecify null-safety',
      change: `Framework 7 and Boot 4 declare the nullness of their APIs with JSpecify (\`org.jspecify.annotations\`, version 1.0.1 in Boot 4.2.1). Spring's own \`@Nullable\`, \`@NonNull\`, \`@NonNullApi\` and \`@NonNullFields\` in \`org.springframework.lang\` are deprecated. JSpecify's \`@NullMarked\` makes every type in a package non-null unless marked \`@Nullable\` ([lesson 2.3](#/learn/m02/l2-3)).

JSpecify annotations apply to type usage, so array and varargs declarations change place: \`@Nullable Object[] lines\` becomes \`Object @Nullable [] lines\`. Nothing changes at runtime, but a null checker such as NullAway in your build, or Kotlin code, can now fail to compile where it calls Spring APIs whose nullness is declared. Actuator endpoint parameters must use \`org.jspecify.annotations.Nullable\` to be optional.`,
      before: `> [!LEGACY]
> Boot 3.5 with Spring's JSR 305-style annotations:
>
> \`\`\`java title="package-info.java and PriceService.java (Boot 3.5)"
> @NonNullApi
> package in.rasoirush.catalogue;
>
> import org.springframework.lang.NonNullApi;
>
> // PriceService.java
> import org.springframework.lang.Nullable;
>
> @Nullable
> public Money discountFor(String sku) { ... }
> \`\`\``,
      after: `\`\`\`java title="package-info.java and PriceService.java (Boot 4.2)"
@NullMarked
package in.rasoirush.catalogue;

import org.jspecify.annotations.NullMarked;

// PriceService.java
import org.jspecify.annotations.Nullable;

public @Nullable Money discountFor(String sku) { ... }
\`\`\``,
      url: 'https://docs.spring.io/spring-framework/reference/core/null-safety.html',
      checked: C,
    },
    {
      title: 'The properties migrator',
      change: `Boot ignores configuration keys it does not know, so a renamed key fails silently: the old value stops applying and nothing reports it. Add \`spring-boot-properties-migrator\` as a runtime dependency for the upgrade. At start-up it logs every renamed key with its line and replacement and maps it to the new key for that run, and it lists keys that are no longer supported. New in 4.2: \`spring.properties.migrator.fail\` is \`never\` by default, \`on-error\` fails the start-up on unsupported keys and \`on-warning\` on renamed keys too, which turns the report into a CI gate. Keys added late, for example through \`@PropertySource\`, are not checked. Remove the module once the report is empty ([lesson 3.3](#/learn/m03/l3-3)).

Some renames you will meet: \`server.error.*\` becomes \`spring.web.error.*\`, \`server.servlet.encoding.*\` becomes \`spring.servlet.encoding.*\`, \`spring.http.client.connect-timeout\` and \`read-timeout\` become \`spring.http.clients.*\`, and \`spring.dao.exceptiontranslation.enabled\` becomes \`spring.persistence.exceptiontranslation.enabled\`.`,
      before: `> [!LEGACY]
> Keys written for Boot 3.5, copied unchanged into the upgrade:
>
> \`\`\`properties title="application.properties (Boot 3.5)"
> server.error.include-message=always
> server.servlet.encoding.force=true
> spring.mvc.pathmatch.matching-strategy=path-pattern-parser
> \`\`\``,
      after: `\`\`\`xml title="pom.xml (during the upgrade only)"
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-properties-migrator</artifactId>
  <scope>runtime</scope>
</dependency>
\`\`\`

Recorded from a real run of the lesson 3.3 example (Boot 4.2.1 on JDK 25, 25 December 2026), shortened:

\`\`\`terminal
$ java -jar target/app.jar
WARN  PropertiesMigrationListener -
The use of configuration keys that have been renamed was found in the environment:
	Key: server.error.include-message
		Line: 8
		Replacement: spring.web.error.include-message
	Key: server.servlet.encoding.force
		Line: 9
		Replacement: spring.servlet.encoding.force
ERROR PropertiesMigrationListener -
The use of configuration keys that are no longer supported was found in the environment:
	Key: spring.mvc.pathmatch.matching-strategy
		Line: 10
		Reason: Path matching is no longer configurable
$ java -jar target/app.jar --spring.properties.migrator.fail=on-error
ERROR SpringApplication - Application run failed
java.lang.IllegalStateException: Found configuration keys that need to be migrated
\`\`\`

\`\`\`properties title="application.properties (Boot 4.2)"
spring.web.error.include-message=always
spring.servlet.encoding.force=true
\`\`\``,
      url: 'https://docs.spring.io/spring-boot/upgrading.html',
      checked: C,
    },
    {
      title: '`RestTemplate` is deprecated: move to `RestClient`',
      change: `Framework 7.1 deprecates \`RestTemplate\` for removal ("as of 7.1, in favor of RestClient. For removal in 8.0"; Framework 8.0 has no date yet), and Boot 4.2 deprecates \`RestTemplateBuilder\`, \`RestTemplateAutoConfiguration\` and the related customizers with it. \`RestClient\` uses the same message converters, interceptors and request factories with a fluent API ([lesson 10.1](#/learn/m10/l10-1)).

In Boot 4 both clients live in their own module: add \`spring-boot-starter-restclient\` to get the auto-configured \`RestClient.Builder\`. Set timeouts with \`spring.http.clients.connect-timeout\` and \`spring.http.clients.read-timeout\` (Boot 3's \`spring.http.client.*\` keys are deprecated since 4.0), or per HTTP service group with \`spring.http.serviceclient.<group>.*\`. For many calls to one service, an HTTP interface client with \`@HttpExchange\` and \`@ImportHttpServices\` is the next step ([lesson 10.2](#/learn/m10/l10-2)).`,
      before: `> [!LEGACY]
> Boot 3.5 with \`RestTemplate\`:
>
> \`\`\`java title="InventoryConfig.java (Boot 3.5)"
> @Bean
> RestTemplate inventory(RestTemplateBuilder builder) {
>     return builder.rootUri("http://inventory-service:8082")
>             .connectTimeout(Duration.ofMillis(200))
>             .readTimeout(Duration.ofMillis(250))
>             .build();
> }
>
> StockLevel level = inventory.getForObject(
>         "/stock/{store}/{sku}", StockLevel.class, "PNQ-BANER", "RR-SKU-0042");
> \`\`\``,
      after: `\`\`\`java title="InventoryConfig.java (Boot 4.2)"
@Bean
RestClient inventory(RestClient.Builder builder) {
    return builder.baseUrl("http://inventory-service:8082").build();
}

StockLevel level = inventory.get()
        .uri("/stock/{store}/{sku}", "PNQ-BANER", "RR-SKU-0042")
        .retrieve()
        .body(StockLevel.class);
\`\`\`

\`\`\`properties title="application.properties (Boot 4.2)"
spring.http.clients.connect-timeout=200ms
spring.http.clients.read-timeout=250ms
\`\`\``,
      url: 'https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.1-Release-Notes',
      checked: C,
    },
    {
      title: 'Spring Security 7: the lambda DSL only',
      change: `Boot 4.2.1 brings Spring Security 7.2.1. Version 7.0 removed \`and()\` from the \`HttpSecurity\` DSL, so every configurer takes a lambda (a \`Customizer\`); it also removed \`authorizeRequests\` in favour of \`authorizeHttpRequests\`, and \`AntPathRequestMatcher\` and \`MvcRequestMatcher\` in favour of \`PathPatternRequestMatcher\`. In the 7.2.1 jar, \`HttpSecurity\`'s methods and \`build()\` declare no checked exception, so \`throws Exception\` can go too ([lesson 8.2](#/learn/m08/l8-2)).

\`WebSecurityConfigurerAdapter\` was removed earlier, in Spring Security 6.0 (Boot 3.0): code that still extends it is two major versions behind and needs the \`SecurityFilterChain\` bean below. Also new in 7: Spring Authorization Server is part of Spring Security, and multi-factor authentication is built in, switched on with \`@EnableMultiFactorAuthentication\` ([lesson 8.6](#/learn/m08/l8-6)).`,
      before: `> [!LEGACY]
> The chained style, deprecated in Spring Security 6.1 and removed in 7.0:
>
> \`\`\`java title="SecurityConfig.java (Boot 3.5, Spring Security 6.5)"
> @Bean
> SecurityFilterChain api(HttpSecurity http) throws Exception {
>     http.authorizeHttpRequests()
>             .requestMatchers(HttpMethod.GET, "/orders/**").hasAuthority("SCOPE_orders:read")
>             .anyRequest().authenticated()
>             .and()
>         .csrf().disable()
>         .oauth2ResourceServer().jwt();
>     return http.build();
> }
> \`\`\``,
      after: `\`\`\`java title="SecurityConfig.java (Boot 4.2, Spring Security 7.2)"
@Bean
SecurityFilterChain api(HttpSecurity http) {
    http.authorizeHttpRequests(auth -> auth
            .requestMatchers(HttpMethod.GET, "/orders/**").hasAuthority("SCOPE_orders:read")
            .anyRequest().authenticated())
        .csrf(csrf -> csrf.disable())
        .oauth2ResourceServer(oauth2 -> oauth2.jwt(Customizer.withDefaults()));
    return http.build();
}
\`\`\``,
      url: 'https://docs.spring.io/spring-security/reference/7.0/whats-new.html',
      checked: C,
    },
    {
      title: 'Hibernate 7 and Jakarta Persistence 3.2',
      change: `Boot 4.2.1 manages Hibernate ORM 7.4.18.Final, which implements Jakarta Persistence 3.2 (\`jakarta.persistence-api\` 3.2.0) and is licensed under the Apache License 2.0 from 7.0 on. The native \`Session\` methods deprecated since Hibernate 6 are gone: \`save\` becomes \`persist\`, \`update\` becomes \`merge\`, \`saveOrUpdate\` becomes \`persist\` for a new entity or \`merge\` for a detached one, \`delete\` becomes \`remove\`, and \`load\` becomes \`getReference\`. Spring Data repositories hide most of this; native Hibernate code, custom \`UserType\`s and Criteria code with raw types need work. \`hibernate-jpamodelgen\` is replaced by \`hibernate-processor\` ([lesson 6.1](#/learn/m06/l6-1)).

Jakarta Persistence 3.2 adds record types as embeddables (the course's \`Money\`), \`java.time.Instant\` and \`Year\`, \`union\`, \`intersect\`, \`except\`, \`cast\` and \`||\` in JPQL, \`@EnumeratedValue\`, and \`runInTransaction()\` and \`callInTransaction()\` on \`EntityManagerFactory\`. Hibernate 8.0 is at 8.0.0.CR3 on Maven Central, not final.`,
      before: `> [!LEGACY]
> Native Hibernate 6 calls that no longer compile on Hibernate 7:
>
> \`\`\`java title="OrderArchive.java (Boot 3.5, Hibernate 6.6)"
> Session session = entityManager.unwrap(Session.class);
> session.saveOrUpdate(order);
> Order reference = session.load(Order.class, orderId);
> session.delete(cancelled);
> \`\`\``,
      after: `\`\`\`java title="OrderArchive.java (Boot 4.2, Hibernate 7.4)"
Session session = entityManager.unwrap(Session.class);
session.persist(newOrder);                    // a new entity
Order managed = session.merge(detachedOrder);  // a detached entity
Order reference = session.getReference(Order.class, orderId);
session.remove(cancelled);
\`\`\``,
      url: 'https://docs.hibernate.org/orm/7.0/migration-guide/',
      checked: C,
    },
    {
      title: '`@MockBean` and `@SpyBean` are replaced by `@MockitoBean` and `@MockitoSpyBean`',
      change: `Boot 4 removed \`@MockBean\` and \`@SpyBean\`, deprecated for removal since Boot 3.4.0. Use Framework's \`@MockitoBean\` and \`@MockitoSpyBean\` from \`org.springframework.test.context.bean.override.mockito\`. They work on fields of test classes, not in \`@Configuration\` or \`@TestConfiguration\` classes: to share a set of mocks, put \`@MockitoBean(types = ...)\` on the test class or on a meta-annotation of your own ([lesson 9.2](#/learn/m09/l9-2)).

Boot 4 also removed \`MockitoTestExecutionListener\`, so plain Mockito \`@Mock\` and \`@Captor\` fields in a Spring test stay \`null\` unless the class has \`@ExtendWith(MockitoExtension.class)\`.`,
      before: `> [!LEGACY]
> Boot 3.5:
>
> \`\`\`java title="OrderControllerTest.java (Boot 3.5)"
> import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
> import org.springframework.boot.test.mock.mockito.MockBean;
>
> @WebMvcTest(OrderController.class)
> class OrderControllerTest {
>
>     @MockBean
>     PaySetuClient paySetu;
> }
> \`\`\``,
      after: `\`\`\`java title="OrderControllerTest.java (Boot 4.2)"
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

@WebMvcTest(OrderController.class)
class OrderControllerTest {

    @MockitoBean
    PaySetuClient paySetu;
}
\`\`\`

Shared mocks go on the class:

\`\`\`java title="CheckoutFlowTest.java (Boot 4.2)"
@SpringBootTest
@MockitoBean(types = {PaySetuClient.class, SmsGateway.class})
class CheckoutFlowTest {
}
\`\`\``,
      url: `${GUIDE}#mockbean-and-spybean-removal`,
      checked: C,
    },
    {
      title: 'Test slice annotations in new modules',
      change: `The slice annotations moved with their technology into the new test modules, so the imports change, and each slice needs its test starter on the test classpath. Packages checked in the Boot 3.5.16 and 4.2.1 jars:

| Annotation | Boot 3.5 package | Boot 4.2 package and module |
|---|---|---|
| \`@WebMvcTest\`, \`@AutoConfigureMockMvc\` | \`org.springframework.boot.test.autoconfigure.web.servlet\` | \`org.springframework.boot.webmvc.test.autoconfigure\` (\`spring-boot-webmvc-test\`) |
| \`@DataJpaTest\` | \`org.springframework.boot.test.autoconfigure.orm.jpa\` | \`org.springframework.boot.data.jpa.test.autoconfigure\` (\`spring-boot-data-jpa-test\`) |
| \`@JdbcTest\` | \`org.springframework.boot.test.autoconfigure.jdbc\` | \`org.springframework.boot.jdbc.test.autoconfigure\` (\`spring-boot-jdbc-test\`) |
| \`@RestClientTest\` | \`org.springframework.boot.test.autoconfigure.web.client\` | \`org.springframework.boot.restclient.test.autoconfigure\` (\`spring-boot-restclient-test\`) |
| \`@JsonTest\` | \`org.springframework.boot.test.autoconfigure.json\` | unchanged (\`spring-boot-test-autoconfigure\`) |

Two behaviours changed with them: \`@SpringBootTest\` no longer sets up MockMvc, so add \`@AutoConfigureMockMvc\`, and HtmlUnit settings move under its \`htmlUnit\` attribute. \`@SpringBootTest\` no longer provides a \`TestRestTemplate\` or \`WebTestClient\` bean either (next item).`,
      before: `> [!LEGACY]
> Boot 3.5 imports:
>
> \`\`\`java title="OrderRepositoryTest.java (Boot 3.5)"
> import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
> import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
> \`\`\``,
      after: `\`\`\`java title="OrderRepositoryTest.java (Boot 4.2)"
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
\`\`\`

\`\`\`xml title="pom.xml (Boot 4.2)"
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-data-jpa-test</artifactId>
  <scope>test</scope>
</dependency>
\`\`\``,
      url: `${GUIDE}#test-code`,
      checked: C,
    },
    {
      title: '`TestRestTemplate` is deprecated: move to `RestTestClient`',
      change: `\`TestRestTemplate\` moved to the \`spring-boot-resttestclient\` module (package \`org.springframework.boot.resttestclient\`) in Boot 4.0, and Boot 4.2.0 deprecated it, "for removal in 4.4.0 in favor of RestTestClient". \`@SpringBootTest\` no longer creates one by itself: it needs \`@AutoConfigureTestRestTemplate\` and a runtime dependency on \`spring-boot-restclient\`. Move to Framework 7's \`RestTestClient\` instead: add \`@AutoConfigureRestTestClient\` and inject it. It binds to the running server, to MockMvc, to one controller or to a router function, and its assertions read like \`WebTestClient\`'s ([lesson 9.2](#/learn/m09/l9-2)).`,
      before: `> [!LEGACY]
> Boot 3.5:
>
> \`\`\`java title="OrderApiTest.java (Boot 3.5)"
> import org.springframework.boot.test.web.client.TestRestTemplate;
>
> @SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
> class OrderApiTest {
>
>     @Autowired TestRestTemplate http;
>
>     @Test
>     void readsAnOrder() {
>         ResponseEntity<String> response = http.getForEntity("/orders/RR-PNQ-2027-000123", String.class);
>         assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
>     }
> }
> \`\`\``,
      after: `\`\`\`java title="OrderApiTest.java (Boot 4.2)"
import org.springframework.boot.resttestclient.autoconfigure.AutoConfigureRestTestClient;
import org.springframework.test.web.servlet.client.RestTestClient;

@SpringBootTest(webEnvironment = WebEnvironment.RANDOM_PORT)
@AutoConfigureRestTestClient
class OrderApiTest {

    @Autowired RestTestClient http;

    @Test
    void readsAnOrder() {
        http.get().uri("/orders/{id}", "RR-PNQ-2027-000123").exchange()
                .expectStatus().isOk()
                .expectBody().jsonPath("$.orderNumber").isEqualTo("RR-PNQ-2027-000123");
    }
}
\`\`\``,
      url: 'https://docs.spring.io/spring-boot/api/java/org/springframework/boot/resttestclient/TestRestTemplate.html',
      checked: C,
    },
    {
      title: 'Testcontainers 2 artefact names',
      change: `Boot 4.2.1 manages Testcontainers 2.0.5. Every module now has a \`testcontainers-\` prefix, and container classes moved to a package per module; in 2.0.5 the old classes are still there but deprecated. JUnit 4 support is removed. With \`@ServiceConnection\`, Boot reads the connection details from the container, so no \`@DynamicPropertySource\` is needed ([lesson 9.3](#/learn/m09/l9-3)).

| Testcontainers 1.x (Boot 3.5) | Testcontainers 2 (Boot 4.2) |
|---|---|
| \`org.testcontainers:postgresql\` | \`org.testcontainers:testcontainers-postgresql\` |
| \`org.testcontainers:kafka\` | \`org.testcontainers:testcontainers-kafka\` |
| \`org.testcontainers:junit-jupiter\` | \`org.testcontainers:testcontainers-junit-jupiter\` |
| \`org.testcontainers.containers.PostgreSQLContainer<?>\` | \`org.testcontainers.postgresql.PostgreSQLContainer\` (no type parameter) |
| \`org.testcontainers.containers.KafkaContainer\` (Confluent images) | \`org.testcontainers.kafka.ConfluentKafkaContainer\` for \`confluentinc/cp-kafka\`, or \`org.testcontainers.kafka.KafkaContainer\` for \`apache/kafka\` |

Redis has no module of its own in Testcontainers: Boot 4.2.1 manages \`com.redis:testcontainers-redis\` 2.2.4.`,
      before: `> [!LEGACY]
> Boot 3.5 with Testcontainers 1.x:
>
> \`\`\`java title="OrderRepositoryIT.java (Boot 3.5)"
> import org.testcontainers.containers.PostgreSQLContainer;
>
> @Container
> @ServiceConnection
> static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");
> \`\`\``,
      after: `\`\`\`java title="OrderRepositoryIT.java (Boot 4.2)"
import org.testcontainers.postgresql.PostgreSQLContainer;

@Container
@ServiceConnection
static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:19");
\`\`\`

\`\`\`xml title="pom.xml (Boot 4.2)"
<dependency>
  <groupId>org.testcontainers</groupId>
  <artifactId>testcontainers-postgresql</artifactId>
  <scope>test</scope>
</dependency>
\`\`\``,
      url: 'https://github.com/testcontainers/testcontainers-java/releases/tag/2.0.0',
      checked: C,
    },
    {
      title: 'JUnit 6',
      change: `Boot 4.2.1 manages JUnit 6.1.3. Platform, Jupiter and Vintage now share one version number, so a build that pins \`junit-platform-launcher\` to a 1.x version breaks; let the BOM choose. JUnit 6 needs Java 17 or later and Maven Surefire and Failsafe 3.0.0 or later (Boot 4.2.1 manages 3.6.1), removes deprecated APIs such as \`MethodOrderer.Alphanumeric\`, and declares its own nullness with JSpecify ([lesson 9.1](#/learn/m09/l9-1)).

The Vintage engine, which runs JUnit 4 tests on the platform, is deprecated, and Framework 7 deprecates its JUnit 4 support (\`SpringRunner\`, \`SpringClassRule\`, \`SpringMethodRule\`). Move those tests to Jupiter: \`@SpringBootTest\` and the slice annotations already include the \`SpringExtension\`.`,
      before: `> [!LEGACY]
> A JUnit 4 test that still runs on Boot 3.5 through the Vintage engine:
>
> \`\`\`java title="PricingTest.java (JUnit 4)"
> import org.junit.Test;
> import org.junit.runner.RunWith;
> import org.springframework.test.context.junit4.SpringRunner;
>
> @RunWith(SpringRunner.class)
> @SpringBootTest
> public class PricingTest {
>
>     @Test
>     public void deliveryIsFreeFrom199() { ... }
> }
> \`\`\``,
      after: `\`\`\`java title="PricingTest.java (JUnit 6)"
import org.junit.jupiter.api.Test;

@SpringBootTest
class PricingTest {

    @Test
    void deliveryIsFreeFrom199() { ... }
}
\`\`\``,
      url: 'https://docs.junit.org/6.0.0/release-notes.html',
      checked: C,
    },
    {
      title: 'Spring Retry: use Framework 7\'s `@Retryable`',
      change: `Boot 4 no longer manages Spring Retry's version: the portfolio moved retries into Spring Framework 7 itself, and Spring Kafka and Spring AMQP use the Framework support now. If you keep Spring Retry, declare its version yourself. The Framework annotations are \`@Retryable\` and \`@ConcurrencyLimit\` in \`org.springframework.resilience.annotation\`, switched on by \`@EnableResilientMethods\` on a configuration class. \`maxRetries\` counts the retries after the first attempt; \`includes\` limits which exceptions are retried ([lesson 11.4](#/learn/m11/l11-4)). In Spring Kafka's properties, \`spring.kafka.retry.topic.backoff.random\` became \`spring.kafka.retry.topic.backoff.jitter\`.`,
      before: `> [!LEGACY]
> Boot 3.5 with Spring Retry:
>
> \`\`\`java title="PaySetuClient.java (Boot 3.5, Spring Retry)"
> import org.springframework.retry.annotation.Backoff;
> import org.springframework.retry.annotation.Retryable;
>
> // @EnableRetry goes on a @Configuration class.
> @Retryable(retryFor = PaySetuUnavailable.class, maxAttempts = 3,
>         backoff = @Backoff(delay = 200, multiplier = 2))
> public Collection collect(String orderId, Money amount) { ... }
> \`\`\``,
      after: `\`\`\`java title="PaySetuClient.java (Boot 4.2, Framework 7)"
import org.springframework.resilience.annotation.Retryable;

// @EnableResilientMethods goes on a @Configuration class.
@Retryable(includes = PaySetuUnavailable.class, maxRetries = 2,
        delay = 200, multiplier = 2, jitter = 50)
public Collection collect(String orderId, Money amount) { ... }
\`\`\``,
      url: 'https://docs.spring.io/spring-framework/reference/core/resilience.html',
      checked: C,
    },
    {
      title: 'Liveness and readiness probes are on by default',
      change: `Boot 4 enables the liveness and readiness probes everywhere, not only on Kubernetes: \`/actuator/health\` now exposes the \`liveness\` and \`readiness\` groups by default. That is what most services want, but check the groups before you rely on them: by default readiness does not include the database, and a check of an external system in liveness restarts healthy pods when that system fails. \`management.endpoint.health.probes.enabled=false\` switches the probes off ([lesson 3.5](#/learn/m03/l3-5)).`,
      before: `> [!LEGACY]
> Boot 3.5 outside Kubernetes needed the probes switched on:
>
> \`\`\`properties title="application.properties (Boot 3.5)"
> management.endpoint.health.probes.enabled=true
> \`\`\``,
      after: `\`\`\`properties title="application.properties (Boot 4.2)"
# Probes are on; decide what each group checks.
management.endpoint.health.group.liveness.include=livenessState
management.endpoint.health.group.readiness.include=readinessState,db
\`\`\``,
      url: `${GUIDE}#liveness-and-readiness-probes`,
      checked: C,
    },
    {
      title: 'Spring Cloud: move to the train for Boot 4.2',
      change: `Each Spring Cloud release train supports one Boot generation, so the train moves with Boot. 2025.0.x (Northfields) is for Boot 3.5, 2025.1.x (Oakwood) for Boot 4.0 and 4.1, and 2026.0.1 (Paddington), released on 18 December 2026, is based on Boot 4.2.1. On 29 December 2026 the compatibility table on spring.io had no 2026.0.x row yet; the release announcement states the Boot version.

Spring Cloud Gateway 5.1.1 has only the new starters, \`spring-cloud-starter-gateway-server-webmvc\` and \`spring-cloud-starter-gateway-server-webflux\`, with properties under \`spring.cloud.gateway.server.webmvc.*\` or \`.webflux.*\`. The old \`spring-cloud-starter-gateway\`, the reactive gateway, stops at 4.3.5, so its direct replacement is \`-server-webflux\`; Rasoi Rush runs the Web MVC flavour ([lesson 11.3](#/learn/m11/l11-3)). Spring Cloud Contract is not in the 2026.0 train (its latest release is 5.0.3), which is why the course's contract tests use Pact JVM.`,
      before: `> [!LEGACY]
> Boot 3.5 with the 2025.0 train:
>
> \`\`\`xml title="pom.xml (Boot 3.5)"
> <spring-cloud.version>2025.0.3</spring-cloud.version>
> ...
> <dependency>
>   <groupId>org.springframework.cloud</groupId>
>   <artifactId>spring-cloud-starter-gateway</artifactId>
> </dependency>
> \`\`\``,
      after: `\`\`\`xml title="pom.xml (Boot 4.2)"
<properties>
  <spring-cloud.version>2026.0.1</spring-cloud.version>
</properties>
<dependencyManagement>
  <dependencies>
    <dependency>
      <groupId>org.springframework.cloud</groupId>
      <artifactId>spring-cloud-dependencies</artifactId>
      <version>\${spring-cloud.version}</version>
      <type>pom</type>
      <scope>import</scope>
    </dependency>
  </dependencies>
</dependencyManagement>
<dependencies>
  <dependency>
    <groupId>org.springframework.cloud</groupId>
    <artifactId>spring-cloud-starter-gateway-server-webmvc</artifactId>
  </dependency>
</dependencies>
\`\`\`

\`\`\`properties title="application.properties (Boot 4.2, gateway)"
spring.cloud.gateway.server.webmvc.routes[0].id=catalogue
spring.cloud.gateway.server.webmvc.routes[0].uri=http://catalogue-service:8081
spring.cloud.gateway.server.webmvc.routes[0].predicates[0]=Path=/api/catalogue/**
\`\`\``,
      url: 'https://spring.io/blog/2026/12/18/spring-cloud-2026-0-1-has-been-released/',
      checked: C,
    },
  ],
};
