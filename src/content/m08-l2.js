/* Lesson 8.2: Lambda in Java (RequestHandler and RequestStreamHandler, the AWS SDK for Java 2.x on Lambda,
   SnapStart, CRaC runtime hooks and priming, what must not come from a snapshot, Powertools for AWS Lambda (Java) v2,
   zip versus container image packaging, arm64). AWS Emulator registers java25 functions but cannot run them, so the
   handler is driven by a small LocalRun main class against the emulator's DynamoDB. */
(function () {
  const pom = `<?xml version="1.0" encoding="UTF-8"?>
<!-- kl-place-order: the KiranaLoop order handler for Lambda (java25).
     mvn -q -B package compiles to target/classes and copies the runtime jars to target/lib. -->
<project xmlns="http://maven.apache.org/POM/4.0.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>
  <groupId>com.kiranaloop</groupId>
  <artifactId>kl-place-order</artifactId>
  <version>1.0.0</version>
  <properties>
    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
    <maven.compiler.release>25</maven.compiler.release>
    <aws.sdk.version>2.61.6</aws.sdk.version>
  </properties>
  <dependencyManagement>
    <dependencies>
      <dependency>
        <groupId>software.amazon.awssdk</groupId>
        <artifactId>bom</artifactId>
        <version>\${aws.sdk.version}</version>
        <type>pom</type>
        <scope>import</scope>
      </dependency>
    </dependencies>
  </dependencyManagement>
  <dependencies>
    <!-- Handler interfaces and the Context object -->
    <dependency>
      <groupId>com.amazonaws</groupId>
      <artifactId>aws-lambda-java-core</artifactId>
      <version>1.4.1</version>
    </dependency>
    <!-- Typed events: APIGatewayV2HTTPEvent for an HTTP API, SQSEvent and others -->
    <dependency>
      <groupId>com.amazonaws</groupId>
      <artifactId>aws-lambda-java-events</artifactId>
      <version>3.17.0</version>
    </dependency>
    <!-- SnapStart runtime hooks: beforeCheckpoint and afterRestore -->
    <dependency>
      <groupId>org.crac</groupId>
      <artifactId>crac</artifactId>
      <version>1.5.0</version>
    </dependency>
    <!-- Only the DynamoDB client, without the default Apache 5 (sync) and Netty (async) HTTP clients -->
    <dependency>
      <groupId>software.amazon.awssdk</groupId>
      <artifactId>dynamodb</artifactId>
      <exclusions>
        <exclusion><groupId>software.amazon.awssdk</groupId><artifactId>apache5-client</artifactId></exclusion>
        <exclusion><groupId>software.amazon.awssdk</groupId><artifactId>netty-nio-client</artifactId></exclusion>
      </exclusions>
    </dependency>
    <dependency>
      <groupId>software.amazon.awssdk</groupId>
      <artifactId>url-connection-client</artifactId>
    </dependency>
    <dependency>
      <groupId>com.fasterxml.jackson.core</groupId>
      <artifactId>jackson-databind</artifactId>
      <version>2.23.1</version>
    </dependency>
    <dependency>
      <groupId>org.slf4j</groupId>
      <artifactId>slf4j-nop</artifactId>
      <version>1.7.36</version>
      <scope>runtime</scope>
    </dependency>
  </dependencies>
  <build>
    <plugins>
      <plugin>
        <groupId>org.apache.maven.plugins</groupId>
        <artifactId>maven-compiler-plugin</artifactId>
        <version>3.15.0</version>
      </plugin>
      <plugin>
        <groupId>org.apache.maven.plugins</groupId>
        <artifactId>maven-dependency-plugin</artifactId>
        <version>3.11.0</version>
        <executions>
          <execution>
            <id>copy-runtime-jars</id>
            <phase>package</phase>
            <goals><goal>copy-dependencies</goal></goals>
            <configuration>
              <includeScope>runtime</includeScope>
              <outputDirectory>\${project.build.directory}/lib</outputDirectory>
            </configuration>
          </execution>
        </executions>
      </plugin>
    </plugins>
  </build>
</project>`;

  const handler = String.raw`package com.kiranaloop.orders;

import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.RequestHandler;
import com.amazonaws.services.lambda.runtime.events.APIGatewayV2HTTPEvent;
import com.amazonaws.services.lambda.runtime.events.APIGatewayV2HTTPResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.crac.Core;
import org.crac.Resource;
import software.amazon.awssdk.core.warmup.SdkWarmUp;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;

/** POST /orders for the KiranaLoop HTTP API (payload format 2.0). Handler: com.kiranaloop.orders.PlaceOrderHandler */
public class PlaceOrderHandler implements RequestHandler<APIGatewayV2HTTPEvent, APIGatewayV2HTTPResponse>, Resource {

  record Line(String productId, int qty) {}
  record OrderRequest(String storeId, List<Line> items) {}
  record Placed(String orderId, String status) {}                   // a record keeps its JSON field order

  // Init: runs once per execution environment, or once per published version with SnapStart
  private static final ObjectMapper JSON = new ObjectMapper();
  private static final SecureRandom RANDOM = new SecureRandom();     // NativePRNG: still unique after a restore
  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
  private final String table = System.getenv().getOrDefault("TABLE_NAME", "kl-orders");
  private final DynamoDbClient ddb = DynamoDbClient.builder()
      .region(Region.of(System.getenv().getOrDefault("AWS_REGION", "ap-south-1")))   // Lambda sets AWS_REGION
      .httpClient(UrlConnectionHttpClient.create())       // the only HTTP client on the classpath
      .build();                                           // default credentials chain: works with SnapStart
  private String environmentId = UUID.randomUUID().toString().substring(0, 8);

  public PlaceOrderHandler() {
    Core.getGlobalContext().register(this);               // the runtime holds this handler: a strong reference
  }

  @Override
  public APIGatewayV2HTTPResponse handleRequest(APIGatewayV2HTTPEvent event, Context context) {
    OrderRequest order;
    try {
      order = JSON.readValue(event.getBody(), OrderRequest.class);
    } catch (Exception e) {
      return reply(400, Map.of("error", "body is not a valid order"));
    }
    if (order.storeId() == null || !order.storeId().matches("ST-[A-Z]{3}-\\d{4}")
        || order.items() == null || order.items().isEmpty()
        || order.items().stream().anyMatch(l -> l.qty() < 1 || l.qty() > 500)) {
      return reply(400, Map.of("error", "storeId and 1 to 500 units of each item are required"));
    }
    String orderId = "ORD-2026-%06d".formatted(RANDOM.nextInt(1_000_000));
    String day = Instant.ofEpochMilli(event.getRequestContext().getTimeEpoch()).atZone(IST).toLocalDate().toString();
    ddb.putItem(b -> b.tableName(table)
        .item(Map.of(
            "PK", s("STORE#" + order.storeId()), "SK", s("ORDER#" + day + "#" + orderId),
            "GSI1PK", s("ORDER#" + orderId), "GSI1SK", s("ORDER"),
            "status", s("PLACED"), "lines", AttributeValue.fromN(Integer.toString(order.items().size()))))
        .conditionExpression("attribute_not_exists(PK)"));    // never overwrite an existing order
    context.getLogger().log("env " + environmentId + " placed " + orderId + " for " + order.storeId());
    return reply(201, new Placed(orderId, "PLACED"));
  }

  /** SnapStart: runs once, when Lambda publishes the version, right before it takes the snapshot. */
  @Override
  public void beforeCheckpoint(org.crac.Context<? extends Resource> context) throws Exception {
    SdkWarmUp.warmUp(DynamoDbClient.class);                // exercises the SDK request path (SDK 2.54.0 or later)
    JSON.readValue("{\"storeId\":\"ST-PUN-0042\",\"items\":[{\"productId\":\"PR-ATTA-5KG\",\"qty\":1}]}", OrderRequest.class);
    JSON.writeValueAsString(new Placed("ORD-2026-000000", "PLACED"));
    ddb.getItem(b -> b.tableName(table).key(Map.of("PK", s("PRIMING"), "SK", s("PRIMING"))));   // a read: no side effects
  }

  /** SnapStart: runs in every execution environment that Lambda restores from the snapshot. */
  @Override
  public void afterRestore(org.crac.Context<? extends Resource> context) {
    environmentId = UUID.randomUUID().toString().substring(0, 8);   // must differ per environment, so not from the snapshot
  }

  private static APIGatewayV2HTTPResponse reply(int status, Object body) {
    try {
      return APIGatewayV2HTTPResponse.builder().withStatusCode(status)
          .withHeaders(Map.of("Content-Type", "application/json")).withBody(JSON.writeValueAsString(body)).build();
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  private static AttributeValue s(String v) { return AttributeValue.fromS(v); }
}`;

  const health = String.raw`package com.kiranaloop.orders;

import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.RequestStreamHandler;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** RequestStreamHandler: raw bytes in, raw bytes out. Lambda does no JSON mapping for you. */
public class HealthHandler implements RequestStreamHandler {
  @Override
  public void handleRequest(InputStream in, OutputStream out, Context context) throws IOException {
    int bytes = in.readAllBytes().length;
    String body = "{\"status\":\"ok\",\"eventBytes\":" + bytes + ",\"msLeft\":" + context.getRemainingTimeInMillis() + "}";
    out.write(body.getBytes(StandardCharsets.UTF_8));
  }
}`;

  const localRun = String.raw`package com.kiranaloop.orders;

import com.amazonaws.services.lambda.runtime.ClientContext;
import com.amazonaws.services.lambda.runtime.CognitoIdentity;
import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.LambdaLogger;
import com.amazonaws.services.lambda.runtime.events.APIGatewayV2HTTPEvent;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

/** Drives the handlers on your machine in the order Lambda would. Not part of the function's configuration. */
public final class LocalRun {
  public static void main(String[] args) throws Exception {
    boolean snapStart = args.length > 0 && args[0].equals("--snapstart");
    long t = System.nanoTime();
    PlaceOrderHandler handler = new PlaceOrderHandler();            // Init: static fields, field initialisers, constructor
    step("Init (class loading, SDK client, constructor)", t);
    if (snapStart) {
      t = System.nanoTime();
      handler.beforeCheckpoint(null);                               // Lambda calls this when you publish a version
      step("beforeCheckpoint: priming", t);
      System.out.println("   (Lambda takes the snapshot here; every new environment resumes from it)");
      t = System.nanoTime();
      handler.afterRestore(null);
      step("afterRestore", t);
    }
    String body = "{\"storeId\":\"ST-PUN-0042\",\"items\":[{\"productId\":\"PR-ATTA-5KG\",\"qty\":2},{\"productId\":\"PR-TOOR-1KG\",\"qty\":5}]}";
    for (int i = 1; i <= 3; i++) {
      t = System.nanoTime();
      var response = handler.handleRequest(event(body), new LocalContext("req-" + i));
      step("Invoke " + i + ": " + response.getStatusCode() + " " + response.getBody(), t);
    }
    var bad = handler.handleRequest(event("{\"storeId\":\"PUNE-42\",\"items\":[]}"), new LocalContext("req-4"));
    System.out.println("Invalid body: " + bad.getStatusCode() + " " + bad.getBody());
    var out = new ByteArrayOutputStream();
    new HealthHandler().handleRequest(new ByteArrayInputStream("{\"source\":\"probe\"}".getBytes(StandardCharsets.UTF_8)), out, new LocalContext("req-5"));
    System.out.println("HealthHandler wrote: " + out.toString(StandardCharsets.UTF_8));
  }

  static void step(String what, long startNanos) {
    System.out.printf("%-72s %5d ms%n", what, (System.nanoTime() - startNanos) / 1_000_000);
  }

  static APIGatewayV2HTTPEvent event(String body) {
    return APIGatewayV2HTTPEvent.builder().withRouteKey("POST /orders").withBody(body)
        .withRequestContext(APIGatewayV2HTTPEvent.RequestContext.builder()
            .withRequestId("local").withTimeEpoch(1_798_261_200_000L).build())   // 26 Dec 2026, 10:30 IST
        .build();
  }

  record LocalContext(String requestId) implements Context {
    public String getAwsRequestId() { return requestId; }
    public String getLogGroupName() { return "/aws/lambda/kl-place-order"; }
    public String getLogStreamName() { return "local"; }
    public String getFunctionName() { return "kl-place-order"; }
    public String getFunctionVersion() { return "$LATEST"; }
    public String getInvokedFunctionArn() { return "arn:aws:lambda:ap-south-1:000000000000:function:kl-place-order"; }
    public CognitoIdentity getIdentity() { return null; }
    public ClientContext getClientContext() { return null; }
    public int getRemainingTimeInMillis() { return 10_000; }
    public int getMemoryLimitInMB() { return 1024; }
    public LambdaLogger getLogger() {
      return new LambdaLogger() {
        public void log(String message) { System.out.println("   log: " + message); }
        public void log(byte[] message) { log(new String(message, StandardCharsets.UTF_8)); }
      };
    }
  }
}`;

  const tableSetup = `aws dynamodb create-table --table-name kl-orders --billing-mode PAY_PER_REQUEST \\
  --attribute-definitions AttributeName=PK,AttributeType=S AttributeName=SK,AttributeType=S \\
  --key-schema AttributeName=PK,KeyType=HASH AttributeName=SK,KeyType=RANGE >/dev/null
aws dynamodb wait table-exists --table-name kl-orders`;

  COURSE.addLessons('m08', [{
    id: 'm08-l2',
    num: '8.2',
    title: 'Lambda in Java',
    minutes: 60,
    label: 'Core',
    prereqs: ['m08-l1', 'm07-l5', 'm02-l4'],
    exam: ['3.2', '4.2'],
    simple: `A Java Lambda function is an ordinary class with a handler method that Lambda calls for each event. Java's weak spot on Lambda is the cold start: the JVM must load and compile your classes before the first request runs fast. SnapStart removes most of that delay by snapshotting a fully started function once and copying the snapshot into every new environment, and Powertools for AWS Lambda adds structured logging, metrics, tracing and idempotency without boilerplate.`,
    analogy: {
      text: `Opening a new kirana shop takes a morning: unlock, switch on the lights, stock the shelves, test the billing machine. SnapStart is like photographing a fully stocked, switched-on shop once and then conjuring every new branch from the photo: the shelves are already full when the first customer walks in. Priming is ringing up one practice sale before the photo, so even the billing machine is warmed up.`,
      limit: `A conjured copy would also copy the cash in the till and the next bill number in every branch; SnapStart copies memory too, which is exactly why anything that must be unique (random seeds, IDs, connections, timestamps) has to be created after the restore, not before the snapshot.`
    },
    how: [
      `### Handler interfaces
The library \`com.amazonaws:aws-lambda-java-core\` defines two interfaces. Implement one of them and Lambda checks the method signature for you; the handler setting is then \`package.Class\`, for example \`com.kiranaloop.orders.PlaceOrderHandler\`.`,
      { type: 'table', caption: 'Choosing a handler interface', head: ['Interface', 'Method', 'Use it when'], rows: [
        ['`RequestHandler<I, O>`', '`O handleRequest(I event, Context context)`', 'The runtime\'s built-in JSON mapping suits your types: records, POJOs or the typed events in `aws-lambda-java-events` (`APIGatewayV2HTTPEvent` for an HTTP API, `SQSEvent` for a queue)'],
        ['`RequestStreamHandler`', '`void handleRequest(InputStream in, OutputStream out, Context context)`', 'You want full control of serialisation, for example your own Jackson settings, very large payloads or a web framework adapter'],
        ['No interface', 'Any public method; handler `package.Class::method`', 'Simple types only (`String`, `Map`, `List`); the context argument becomes optional']
      ] },
      `The \`Context\` gives you the request ID, \`getRemainingTimeInMillis()\` and a logger. Keep the handler thin: parse, validate, call a service class, map the result. That service class can be unit-tested without Lambda.

### Where a Java cold start goes
Init for Java means starting the JVM, loading every class you touch, running static initialisers and building SDK clients. The first request then pays again: the first DynamoDB call loads marshallers, the signer and the HTTP client, and opens a TLS connection, while the JIT compiler has not yet compiled anything. With the AWS SDK for Java 2.x:

- Create clients once, in a static field or the constructor, and reuse them.
- Set the Region from \`AWS_REGION\` and keep the default credentials chain (SnapStart needs it).
- Depend on single service modules (\`dynamodb\`, not the whole SDK) and exclude HTTP clients you do not use. Since SDK 2.46.0 the default synchronous client is the Apache 5 one; AWS recommends the CRT-based client on Lambda, and the URLConnection client is the smallest. This lesson uses URLConnection because it also honours the Java trust store that AWS Emulator needs.
- Package dependency jars in \`lib/\` inside the zip: Lambda unpacks that faster than one huge jar.
- Prefer plain constructors or a compile-time framework such as Dagger over reflection-heavy dependency injection.

The \`java25\` runtime also tunes the JVM for you: the Serial garbage collector, an ahead-of-time (AOT) cache for Lambda's runtime client, and tiered compilation stopped at level 1 (fast C1 code only) on on-demand functions. With SnapStart or provisioned concurrency it leaves full tiered compilation on, because compiling then happens before any request waits.

### SnapStart
With {{term:SnapStart}} turned on (\`--snap-start ApplyOn=PublishedVersions\`), Lambda runs Init when you **publish a version**, not when a request arrives. It then runs your \`beforeCheckpoint\` hooks, takes a Firecracker snapshot of memory and disk, encrypts and caches it. Each new execution environment **restores** from the snapshot instead of running Init, then runs your \`afterRestore\` hooks (restore and hooks must finish within 10 seconds). Logs show \`Restore Duration\` instead of \`Init Duration\`.`,
      { type: 'diagram', kind: 'sequence', id: 'm08-l2-d1', title: 'SnapStart: Init once at publish time, restore many times', desc: 'Three actors: the developer or deployment pipeline, the Lambda service, and a new execution environment. The developer publishes version 1 of kl-place-order. Lambda runs Init (JVM start, static code, constructor) and then the beforeCheckpoint hook, which primes the code with SdkWarmUp and a harmless read. Lambda encrypts and caches a snapshot of memory and disk, and the version becomes Active. Later, during a burst, a request needs a new execution environment: Lambda restores it from the snapshot, the afterRestore hook creates fresh per-environment values, and the handler runs. Init never runs on the request path.',
        actors: ['Developer or pipeline', 'Lambda service', 'New execution environment'],
        steps: [
          { from: 0, to: 1, label: 'publish-version' },
          { from: 1, to: 1, label: 'Init: JVM and your code' },
          { from: 1, to: 1, label: 'beforeCheckpoint: priming' },
          { note: 'snapshot encrypted and cached; version Active', at: 1 },
          { from: 1, to: 2, label: 'restore from snapshot' },
          { from: 2, to: 2, label: 'afterRestore: new IDs' },
          { from: 2, to: 2, label: 'handleRequest' }
        ] },
      `SnapStart supports Java 11 and later (so \`java25\`), Python 3.12 and later and .NET 8 and later, on x86_64 and arm64, for zip and container image functions. It is available in all commercial Regions except Asia Pacific (New Zealand) and Asia Pacific (Taipei), so in ap-south-1. For Java it costs nothing extra; Python and .NET pay {{price:lambda.snapstart.cache.gbsecond}} to cache each active version and {{price:lambda.snapstart.restore.gb}} per restore. It works only on published versions and aliases, never \`$LATEST\`, and not together with provisioned concurrency, Amazon EFS, Amazon S3 Files or more than 512 MB of \`/tmp\`. A Java version that is not invoked for 14 days loses its snapshot and answers the next call with \`SnapStartNotReadyException\` while Lambda rebuilds it.

**Priming** means exercising your request path in \`beforeCheckpoint\`, so the snapshot already holds loaded classes and compiled code. Register a CRaC \`Resource\` (package \`org.crac\`) with \`Core.getGlobalContext().register(this)\` and keep a strong reference to it. In the hook, call \`SdkWarmUp.warmUp(DynamoDbClient.class)\` (SDK 2.54.0 or later), parse a sample order and make a read that changes nothing. Never prime with a write: the hook runs at publish time, against production.

**What must not come from the snapshot.** Every restored environment starts with the *same* memory:

- **Uniqueness:** a UUID, random seed or ID created during Init is identical in all of them. Create such values in the handler or in \`afterRestore\`. Use \`new SecureRandom()\` (NativePRNG, which Lambda reseeds); \`DRBG\` and \`SHA1PRNG\` instances are not safe.
- **Credentials and timestamps:** do not cache temporary credentials or "now". With SnapStart the runtime gives the SDK container credentials that refresh themselves, which is why \`EnvironmentVariableCredentialsProvider\` breaks after a restore.
- **Connections:** the SDK re-establishes its own; your JDBC connections and sockets must be checked or reopened in the handler or \`afterRestore\`. Hostnames are identical too, so do not use them as IDs.

### Powertools for AWS Lambda (Java)
{{term:Powertools for AWS Lambda}} is an AWS open-source toolkit; version 2.12.0 (8 December 2026) supports Java 17 to 25. Its modules are separate Maven artifacts in the group \`software.amazon.lambda\`.`,
      { type: 'table', caption: 'Powertools for AWS Lambda (Java) 2.12.0 utilities used in this course', head: ['Need', 'Artifact', 'What you get'], rows: [
        ['Structured logs', '`powertools-logging-log4j` (or `-logback`)', 'JSON log lines with request ID, cold start flag, function name and correlation IDs (Module 12 shows how to search them)'],
        ['Metrics', '`powertools-metrics`', 'CloudWatch metrics written as Embedded Metric Format log lines, so no `PutMetricData` calls on the request path'],
        ['Tracing', '`powertools-tracing`', 'AWS X-Ray subsegments around handlers and methods, with annotations'],
        ['Idempotency', '`powertools-idempotency-dynamodb`', 'Safe retries backed by a DynamoDB table ({{lesson:m08-l3}})']
      ] },
      `Each utility works either with annotations (\`@Logging\`, \`@FlushMetrics\`, \`@Tracing\`, \`@Idempotent\`), which need AspectJ compile-time weaving (\`dev.aspectj:aspectj-maven-plugin\`, with \`aspectjrt\` 1.9.25 or later for JDK 25), or through a functional API without AspectJ.`,
      { type: 'code', lang: 'java', code: `private static final Metrics metrics = MetricsFactory.getMetricsInstance();

@Logging(correlationIdPath = CorrelationIdPaths.API_GATEWAY_HTTP)   // structured JSON logs
@FlushMetrics(namespace = "KiranaLoop/Orders", service = "orders", captureColdStart = true)
@Tracing                                                             // X-Ray subsegment for the handler
public APIGatewayV2HTTPResponse handleRequest(APIGatewayV2HTTPEvent event, Context context) {
  metrics.addMetric("OrdersPlaced", 1, MetricUnit.COUNT);
  return placeOrder(event);
}`, caption: 'The annotation style: three lines of configuration for logs, metrics and traces', illustrative: 'needs AspectJ weaving and the Lambda runtime: the metrics and traces only appear in CloudWatch and X-Ray, which AWS Emulator does not provide' },
      `### Zip or container image, x86_64 or arm64
A **zip** (up to 50 MB uploaded directly, 250 MB unpacked including layers) suits almost every Java function: classes at the root, jars in \`lib/\`, fast deploys. A **container image** (up to 10 GB, stored in Amazon ECR, built from \`public.ecr.aws/lambda/java:25\`) suits large native dependencies or a team that already ships everything as images; SnapStart works with the AWS base images. **arm64** (Graviton) runs the same jar and costs about 20% less per GB-second; check that native libraries, such as the CRT HTTP client, have arm64 builds, and measure both.`,
      { type: 'widget', widget: 'lambda-sim', preset: 'burst-cold-starts', caption: 'The festival-sale burst without SnapStart: traffic jumps from 5 to 400 requests a second and every new environment runs a 2-second Init, so concurrency overshoots while they start. The widget task in Try it switches SnapStart on for the same burst.' }
    ],
    examples: [
      {
        title: 'Build kl-place-order, drive it the way Lambda does, and register it with SnapStart',
        intro: `This example builds a real Java 25 handler with Maven, then runs it twice on this machine through \`LocalRun\`, a small main class that calls the handler in Lambda's order: once as a plain cold start and once through the SnapStart hooks with priming. The handler writes to \`kl-orders\` (created in Module 7) in AWS Emulator. Last, the same zip is registered with the emulator as a \`java25\` function on arm64 with SnapStart. The emulator accepts Java functions and SnapStart settings but cannot run Java code (it runs Python and Node.js), which is why \`LocalRun\` exists. Predict first: which invocation will be slowest, and does priming make Init faster?`,
        tabs: [
          { label: 'pom.xml', lang: 'xml', file: 'kl-place-order/pom.xml', code: pom },
          { label: 'PlaceOrderHandler.java', lang: 'java', file: 'kl-place-order/src/main/java/com/kiranaloop/orders/PlaceOrderHandler.java', code: handler },
          { label: 'HealthHandler.java', lang: 'java', file: 'kl-place-order/src/main/java/com/kiranaloop/orders/HealthHandler.java', code: health },
          { label: 'LocalRun.java', lang: 'java', file: 'kl-place-order/src/main/java/com/kiranaloop/orders/LocalRun.java', code: localRun },
          { label: 'Build (bash)', lang: 'bash', code: `cd kl-place-order
mvn -q -B package
# The layout Lambda unpacks fastest: your classes at the root, dependency jars in lib/
(cd target/classes && zip -qr ../kl-place-order.zip .)
(cd target && zip -qr kl-place-order.zip lib)
unzip -Z1 target/kl-place-order.zip | grep -c '^lib/.*\\.jar$'
unzip -Z1 target/kl-place-order.zip | grep '\\.class$'
du -h target/kl-place-order.zip | cut -f1`, run: { id: 'm08-l2-build', env: 'bash', transcript: true, timeout: 300 } },
          { label: 'Run and register (AWS CLI)', lang: 'bash', code: `cd kl-place-order
# 1. A plain cold start, then the SnapStart lifecycle with priming (kl-orders is in AWS Emulator)
java -cp "target/classes:target/lib/*" com.kiranaloop.orders.LocalRun
java -cp "target/classes:target/lib/*" com.kiranaloop.orders.LocalRun --snapstart
aws dynamodb query --table-name kl-orders --key-condition-expression 'PK = :pk' \\
  --expression-attribute-values '{":pk":{"S":"STORE#ST-PUN-0042"}}' --select COUNT --query Count
# 2. The same zip as a java25 function on arm64 with SnapStart
aws iam create-role --role-name kl-place-order-role --query Role.Arn --output text \\
  --assume-role-policy-document '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"lambda.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
aws lambda create-function --function-name kl-place-order --runtime java25 --architectures arm64 \\
  --handler com.kiranaloop.orders.PlaceOrderHandler --memory-size 1024 --timeout 10 \\
  --role arn:aws:iam::000000000000:role/kl-place-order-role --zip-file fileb://target/kl-place-order.zip \\
  --snap-start ApplyOn=PublishedVersions --environment 'Variables={TABLE_NAME=kl-orders}' \\
  --tags project=kiranaloop,lab=m08,owner=purvam,expires=2026-12-31 \\
  --query '{Runtime:Runtime,Arch:Architectures[0],MemoryMb:MemorySize,SnapStart:SnapStart}'
aws lambda wait function-active-v2 --function-name kl-place-order
# 3. Publishing a version is what creates the snapshot
aws lambda publish-version --function-name kl-place-order --query '{Version:Version,SnapStart:SnapStart.OptimizationStatus}'
aws lambda wait function-active-v2 --function-name kl-place-order:1
aws lambda get-function-configuration --function-name kl-place-order:1 --query '{State:State,SnapStart:SnapStart.OptimizationStatus}'
aws lambda put-provisioned-concurrency-config --function-name kl-place-order --qualifier 1 \\
  --provisioned-concurrent-executions 2
aws lambda create-alias --function-name kl-place-order --name live --function-version 1 --query AliasArn --output text`, run: { id: 'm08-l2-snapstart', env: 'emulator', transcript: true, timeout: 300, setup: tableSetup,
            normalize: [['ORD-2026-\\d{6}', 'ORD-2026-<n>'], ['env [0-9a-f]{8}', 'env <id>']] } }
        ],
        after: `What to notice (timings come from this build machine's JVM talking to AWS Emulator; Lambda's numbers differ, the pattern does not):

- **The zip** holds the handler classes at the root and the jars in \`lib/\`; about 10 MB, well under the 50 MB upload limit. Without the two exclusions in the POM, Maven would also pull in the Apache 5 and Netty HTTP clients.
- **Without SnapStart**, Init took about half a second, and the *first* invocation took about as long again: class loading, the SDK's first request and the first TLS connection all happen on the request path. The second and third invocations took a few milliseconds.
- **With the SnapStart hooks**, priming moved that work into \`beforeCheckpoint\`, which runs once when a version is published, and the first invocation after the restore took a few tens of milliseconds instead of half a second. Priming does not shorten Init; it moves cost off the request path.
- **The environment ID** printed in the log line changed in \`afterRestore\`. Created only during Init, it would be identical in every environment restored from the same snapshot.
- **RequestStreamHandler** saw the raw 18 bytes of its event and wrote its own JSON.
- **The emulator** accepted \`java25\` on arm64 with SnapStart and reported \`OptimizationStatus: On\` for version 1 only after \`publish-version\`; \`$LATEST\` stays \`Off\`. It refused provisioned concurrency on the SnapStart version, exactly as AWS does. On AWS, invoke \`kl-place-order:live\` and look for \`Restore Duration\` in the \`REPORT\` line.`
      }
    ],
    tryIt: [
      { type: 'predict', prompt: `A teammate adds this to \`kl-place-order\`, which runs with SnapStart. During a festival burst, Lambda restores 200 environments from the same snapshot. What goes wrong?`, code: `private static final Random RANDOM = new Random(System.nanoTime());
private static final String BATCH_PREFIX = "B" + RANDOM.nextInt(100_000);

public APIGatewayV2HTTPResponse handleRequest(APIGatewayV2HTTPEvent event, Context context) {
  String orderId = BATCH_PREFIX + "-" + RANDOM.nextInt(1_000);   // used as the order key
  ...`, lang: 'java', options: [
        { text: 'Every restored environment starts with the same seed and the same prefix, so they produce the same sequence of order IDs and overwrite or reject each other\'s orders.', correct: true, why: 'The Random object, its seed and BATCH_PREFIX are part of the snapshot. Create unique values in the handler or afterRestore, use new SecureRandom(), and keep the conditional write that refuses duplicates.' },
        { text: 'Nothing: System.nanoTime() differs in each environment.', correct: false, why: 'It ran once, during Init at publish time. Restored environments never run that static initialiser again.' },
        { text: 'SnapStart refuses to publish a version that uses java.util.Random.', correct: false, why: 'Lambda does not inspect your code. The open-source SnapStart scanning tool (a SpotBugs plugin) can flag it, but only if you run it.' },
        { text: 'Only the first environment works; the other 199 fail to restore.', correct: false, why: 'All of them restore successfully, which is what makes the bug quiet: they share state that should be unique.' }
      ] },
      { type: 'order', prompt: 'Put the life of a SnapStart version of kl-place-order in order, from deployment to the first request in a new environment.', items: [
        'Publish a new function version with SnapStart set to PublishedVersions',
        'Lambda runs Init: JVM start, static fields and the constructor',
        'The beforeCheckpoint hook primes the code with SdkWarmUp and a harmless read',
        'Lambda snapshots memory and disk, encrypts the snapshot and caches it; the version becomes Active',
        'A request arrives that needs a new execution environment',
        'Lambda restores the environment from the snapshot and runs afterRestore',
        'The handler runs the request'
      ], explain: `Init and beforeCheckpoint happen once per published version, off the request path. Every new environment pays only for the restore and afterRestore (together at most 10 seconds), then runs the handler. Calls to $LATEST never use the snapshot.` },
      { type: 'widget', widget: 'lambda-sim', preset: 'snapstart', prompt: `Run the preset, then switch SnapStart off and run again. How do the cold starts and the peak concurrency change, and why are there still cold starts with SnapStart on? Then switch SnapStart off, set provisioned concurrency to 80 and run once more.`, model: `With SnapStart the burst causes about 230 cold starts and concurrency peaks near 230; without it, about 770 cold starts and a peak near 770, because each new environment is busy for a 2-second Init instead of a 400 ms restore, so more environments are needed while they start. SnapStart shortens cold starts but every new environment still restores. Provisioned concurrency of 80 (400 requests a second × 0.2 s) removes cold starts entirely in this simulation, but it is billed for as long as it is configured and cannot be combined with SnapStart.` }
    ],
    mistakes: [
      { mistake: `Creating IDs, random seeds or "now" timestamps during Init in a SnapStart function.`, fix: `Every restored environment shares them. Generate unique values in the handler or in \`afterRestore\`, use \`new SecureRandom()\`, and run the SnapStart scanning tool (aws-lambda-snapstart-java-rules) in the build.` },
      { mistake: `Turning SnapStart on and still invoking \`$LATEST\`, for example from an API Gateway integration that points at the unqualified function.`, fix: `SnapStart applies only to published versions. Publish a version on every deployment, point an alias such as \`live\` at it, and integrate API Gateway with the alias ARN.` },
      { mistake: `Priming with a write: placing a test order or sending a test SMS in \`beforeCheckpoint\`.`, fix: `The hook runs at publish time against real resources. Prime with \`SdkWarmUp\`, local parsing and serialising, and reads of a key that does not exist.` },
      { mistake: `Building one fat jar with the whole AWS SDK, several HTTP clients and a reflection-heavy framework, then blaming Lambda for slow cold starts.`, fix: `Depend on single service modules, exclude unused HTTP clients, put jars in \`lib/\` inside the zip, and prefer plain constructors or Dagger. Measure Init before and after.` },
      { mistake: `Building SDK clients with \`EnvironmentVariableCredentialsProvider\` "to save time", then turning on SnapStart.`, fix: `After a restore, the runtime supplies container credentials, not access-key variables. Keep the default credentials chain.` }
    ],
    production: `### Choosing a cold-start fix
For a Java API like \`kl-place-order\`, start with SnapStart plus priming: it is free for Java and usually brings cold starts close to warm latency. Choose provisioned concurrency instead when you need predictable double-digit-millisecond starts for a known peak, or when SnapStart's limits rule it out (EFS, more than 512 MB of \`/tmp\`); it costs {{cost:lambda.provisioned.gbsecond.x86 * 3600}} per hour for each 1 GB environment on x86_64. GraalVM native images on the OS-only runtime usually start fastest of all, but they need a much heavier build and configuration for reflection.

### Measure the right thing
Users feel \`Restore Duration\` (or \`Init Duration\`) plus \`Duration\`. Track p99 latency per alias, not averages, and compare versions with traffic shifting between aliases. Load-test at sale volumes, because SnapStart works best with many restores; a function called a few times a day may still wait for a cold cache.

### Deploy with versions
Every deployment publishes a new version (a new snapshot), and the \`live\` alias moves to it, which gives you instant rollback. Delete old versions you no longer route to; for Java they cost nothing, but they count towards the 300 GB code storage quota. In CDK (Module 11) this is one property on the function plus an alias.

### Cost and security
arm64 saves about 20% per GB-second, and right-sizing memory with real measurements often saves more. SnapStart snapshots are encrypted with an AWS managed key by default, or with your customer managed key (\`--kms-key-arn\`). Java 25 runtimes no longer include the Log4Shell patch agent, so keep Log4j at 2.17.0 or later if you use it.`,
    deeper: `### Runtime hooks in detail
\`beforeCheckpoint\` hooks run in reverse order of registration and \`afterRestore\` hooks in registration order. The CRaC context holds only a weak reference, so a resource registered as \`register(new MyHook())\` can be garbage-collected and silently never run. Before-checkpoint work counts towards the Init limit, which with SnapStart is 130 seconds or the function timeout, whichever is higher, capped at 900 seconds. A restore that, with its hooks, exceeds 10 seconds fails with \`SnapStartTimeoutException\`. For SnapStart functions the Init details appear in the \`INIT_REPORT\` log line at publish time, and \`REPORT\` carries \`Restore Duration\` and \`Billed Restore Duration\`.

### JVM options on java25
\`JAVA_TOOL_OPTIONS\` adds options to Lambda's defaults (Serial GC, the runtime client's AOT cache, C1-only tiered compilation on on-demand functions), but Lambda ignores \`-Xmx\` there. Java 25 adds \`AWS_LAMBDA_JAVA_TOOL_OPTIONS\`, which replaces all the tuning defaults, including the heap size, so you must list every default you want to keep. Change these only with measurements: the defaults are tuned for small, short functions.

### Why the first request is slow even when Init is done
Class loading is lazy: a class loads the first time code touches it, and the JVM interprets code before the JIT compiles it. That is why \`LocalRun\` showed a slow first invocation after a complete Init, and why priming runs the real request path, not only the constructor.`,
    interview: {
      answer: `In Java I implement RequestHandler with typed events, keep the handler thin, and create the SDK clients once during initialisation with an explicit Region and only the modules and HTTP client I need. The big issue is the cold start: JVM start-up, class loading and the first SDK request. For a latency-sensitive API I turn on SnapStart, which snapshots the initialised function when I publish a version, and I prime it in a beforeCheckpoint hook with SdkWarmUp and a harmless read, so the first request after a restore is already warm. I make sure nothing unique comes from the snapshot: IDs and random values are created in the handler or afterRestore. Provisioned concurrency is the fallback when I need guaranteed latency.`,
      followups: [
        { q: 'SnapStart or provisioned concurrency for a Java API?', a: 'SnapStart first: it is free for Java, scales with traffic and needs only versions and aliases. Provisioned concurrency gives the most predictable latency for a known peak but bills for as long as it is configured. They cannot be combined on the same version, and SnapStart rules out EFS and /tmp above 512 MB.' },
        { q: 'What can go wrong when an execution environment is restored from a snapshot?', a: 'Anything created once during Init is shared by every restored environment: random seeds, UUIDs, cached credentials or timestamps, and network connections that may be stale. I generate unique values after restore, use SecureRandom, keep the default credentials chain, and reopen my own connections in afterRestore or on first use.' }
      ]
    },
    recall: {
      line: 'RequestHandler<I,O> for typed events, RequestStreamHandler for raw bytes; clients once in Init; SnapStart = Init at publish, restore per environment, free for Java, versions and aliases only, not with provisioned concurrency; prime in beforeCheckpoint without side effects; nothing unique from the snapshot.',
      cards: [
        { front: 'RequestHandler or RequestStreamHandler?', back: 'RequestHandler<I, O> when the runtime\'s JSON mapping suits your types (records, POJOs, aws-lambda-java-events). RequestStreamHandler when you want full control of the bytes and serialisation.' },
        { front: 'What does SnapStart not support?', back: 'Provisioned concurrency, Amazon EFS, Amazon S3 Files, /tmp above 512 MB, and $LATEST (only published versions and aliases). It is also not available in Asia Pacific (New Zealand) and Asia Pacific (Taipei).' },
        { front: 'What is priming, and what must it never do?', back: 'Running the request path in the beforeCheckpoint hook (SdkWarmUp, parsing a sample, a harmless read) so the snapshot holds loaded and compiled code. It must never write or cause side effects, because it runs at publish time.' },
        { front: 'Which Powertools for AWS Lambda (Java) artifacts give logs, metrics, traces and idempotency?', back: 'powertools-logging-log4j (or -logback), powertools-metrics (EMF), powertools-tracing (X-Ray) and powertools-idempotency-dynamodb, version 2.12.0, group software.amazon.lambda.' }
      ]
    },
    quick: [
      { id: 'm08-l2-q1', type: 'single', stem: 'kl-place-order (java25, SnapStart on) is behind an HTTP API whose integration points at the unqualified function name. Users still see 2-second cold starts. What is the most likely cause?', options: [
        { text: 'The API invokes $LATEST, which never uses a snapshot.', correct: true, why: 'SnapStart applies only to published versions and aliases. Point the integration at the live alias.' },
        { text: 'SnapStart is not available for Java 25.', correct: false, why: 'SnapStart supports Java 11 and later, including java25.' },
        { text: 'SnapStart is not available in ap-south-1.', correct: false, why: 'It is available in all commercial Regions except Asia Pacific (New Zealand) and Asia Pacific (Taipei).' },
        { text: 'The function is on arm64, which SnapStart does not support.', correct: false, why: 'SnapStart supports both x86_64 and arm64.' }
      ] },
      { id: 'm08-l2-q2', type: 'multi', stem: 'Which values must a SnapStart function create after the restore rather than during Init? (Choose two.)', options: [
        { text: 'A unique ID used to tag this execution environment\'s log lines', correct: true, why: 'Created during Init, it would be identical in every environment restored from the snapshot.' },
        { text: 'The seed of a java.util.Random used to generate order numbers', correct: true, why: 'A seeded Random in the snapshot produces the same sequence in every environment.' },
        { text: 'The ObjectMapper that parses request bodies', correct: false, why: 'It holds no unique state; creating it during Init is exactly what SnapStart is for.' },
        { text: 'The DynamoDbClient built with the default credentials chain', correct: false, why: 'Build it during Init. The SDK refreshes container credentials and re-establishes its connections after a restore.' }
      ] },
      { id: 'm08-l2-q3', type: 'short', stem: 'Which handler interface lets a Java function read the raw input stream and write its own output stream?', accept: ['RequestStreamHandler', 're:^(com\\.amazonaws\\.services\\.lambda\\.runtime\\.)?RequestStreamHandler$'], explain: 'RequestStreamHandler.handleRequest(InputStream, OutputStream, Context). RequestHandler<I, O> lets the runtime map JSON to and from your types.' }
    ],
    refs: [
      { title: 'Define Lambda Event Function handler in Java (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/java-handler.html' },
      { title: 'Improving startup performance with Lambda SnapStart (AWS Lambda Developer Guide)', url: 'https://docs.aws.amazon.com/lambda/latest/dg/snapstart.html' },
      { title: 'Powertools for AWS Lambda (Java)', url: 'https://docs.aws.amazon.com/powertools/java/latest/' }
    ]
  }]);
})();
