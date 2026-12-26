package com.kiranaloop.orders;

import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.RequestHandler;
import com.amazonaws.services.lambda.runtime.events.APIGatewayV2HTTPEvent;
import com.amazonaws.services.lambda.runtime.events.APIGatewayV2HTTPResponse;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.ZoneId;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import org.crac.Core;
import org.crac.Resource;
import software.amazon.awssdk.core.warmup.SdkWarmUp;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.sfn.SfnClient;

/**
 * kl-place-order: POST /orders and GET /orders/{id} of the HTTP API kl-orders-api (payload format 2.0, JWT authorizer).
 * Handler: com.kiranaloop.orders.PlaceOrderHandler. Environment: TABLE_NAME, SAGA_ARN.
 *
 * Init (static fields, field initialisers, the constructor) runs once per execution environment; with SnapStart it runs
 * once per published version, followed by beforeCheckpoint, and every new environment is restored from that snapshot.
 * So the snapshot may hold anything that is the same for every environment (clients, the ObjectMapper, configuration),
 * and must not hold anything that has to be unique or fresh: order IDs and random values (drawn per request from a
 * SecureRandom, which Lambda reseeds on restore), "now" (read per request), temporary credentials (the default chain
 * refreshes them; never EnvironmentVariableCredentialsProvider) and the environment ID below (set again afterRestore).
 */
public class PlaceOrderHandler implements RequestHandler<APIGatewayV2HTTPEvent, APIGatewayV2HTTPResponse>, Resource {

  private static final ObjectMapper JSON = new ObjectMapper();
  private static final ZoneId IST = ZoneId.of("Asia/Kolkata");
  private static final String SAMPLE_ORDER = "{\"items\":[{\"productId\":\"PR-ATTA-5KG\",\"qty\":1}],\"upiVpa\":\"st-pun-0042@okaxis\"}";

  private final String table = System.getenv().getOrDefault("TABLE_NAME", "kl-orders");
  private final String sagaArn = System.getenv().getOrDefault("SAGA_ARN", "");
  private final Region region = Region.of(System.getenv().getOrDefault("AWS_REGION", "ap-south-1"));
  // Clients are built once and reused. Time budget (lesson 8.3): 800 ms per attempt, 2 s per call with retries,
  // well inside the function's 10-second timeout, which is inside the API's 12-second integration timeout.
  private final DynamoDbClient ddb = DynamoDbClient.builder().region(region)
      .httpClient(UrlConnectionHttpClient.create())
      .overrideConfiguration(o -> o.apiCallAttemptTimeout(Duration.ofMillis(800)).apiCallTimeout(Duration.ofSeconds(2)))
      .build();
  private final SfnClient sfn = SfnClient.builder().region(region)
      .httpClient(UrlConnectionHttpClient.create())
      .overrideConfiguration(o -> o.apiCallAttemptTimeout(Duration.ofMillis(800)).apiCallTimeout(Duration.ofSeconds(2)))
      .build();
  private final PlaceOrderService service = new PlaceOrderService(new DynamoOrderStore(ddb, table),
      new StepFunctionsSaga(sfn, sagaArn), Clock.system(IST), PlaceOrderService::randomOrderNumber);
  private String environmentId = newEnvironmentId();

  public PlaceOrderHandler() {
    Core.getGlobalContext().register(this);   // the runtime keeps only a weak reference; the handler object stays alive
  }

  @Override
  public APIGatewayV2HTTPResponse handleRequest(APIGatewayV2HTTPEvent event, Context context) {
    String storeId = claim(event, "custom:storeId");   // verified by the JWT authorizer before the function runs
    PlaceOrderService.Reply reply = switch (String.valueOf(event.getRouteKey())) {
      case "POST /orders" -> service.place(storeId, header(event, "idempotency-key"), body(event));
      case "GET /orders/{id}" -> service.get(storeId, event.getPathParameters() == null ? null : event.getPathParameters().get("id"));
      default -> PlaceOrderService.Reply.error(404, "no route " + event.getRouteKey());
    };
    context.getLogger().log("env " + environmentId + " " + event.getRouteKey() + " " + storeId + " -> " + reply.status()
        + (reply.body().containsKey("orderId") ? " " + reply.body().get("orderId") : "") + (reply.replayed() ? " (replayed)" : ""));
    return response(reply);
  }

  /** SnapStart: runs once when Lambda publishes a version, just before the snapshot. Prime, but never write. */
  @Override
  public void beforeCheckpoint(org.crac.Context<? extends Resource> context) throws Exception {
    // EXERCISE 3: prime the request path so that the snapshot already holds loaded and compiled code. Run what a
    //   request runs, with no side effects (this runs at publish time, against your real table):
    //   - SdkWarmUp.warmUp(DynamoDbClient.class) and SdkWarmUp.warmUp(SfnClient.class);
    //   - parse SAMPLE_ORDER with OrderRequest.parse and hash it; build a saga input with PlaceOrderService.sagaInput;
    //   - one ddb.getItem of a key that does not exist (PK and SK "PRIMING");
    //   - if sagaArn is not empty, sfn.describeStateMachine for it (a read; never startExecution, which is a write).
    // Until then the snapshot holds a cold JVM, and the first request after each restore pays for class loading.
  }

  /** SnapStart: runs in every execution environment restored from the snapshot. */
  @Override
  public void afterRestore(org.crac.Context<? extends Resource> context) {
    environmentId = newEnvironmentId();   // made during Init it would be the same in every restored environment
  }

  private static String newEnvironmentId() {
    return UUID.randomUUID().toString().substring(0, 8);
  }

  private static String claim(APIGatewayV2HTTPEvent event, String name) {
    var context = event.getRequestContext();
    if (context == null || context.getAuthorizer() == null || context.getAuthorizer().getJwt() == null
        || context.getAuthorizer().getJwt().getClaims() == null) {
      return null;
    }
    return context.getAuthorizer().getJwt().getClaims().get(name);
  }

  private static String header(APIGatewayV2HTTPEvent event, String name) {   // payload 2.0 header names are lower case
    return event.getHeaders() == null ? null : event.getHeaders().get(name);
  }

  private static String body(APIGatewayV2HTTPEvent event) {
    if (event.getBody() != null && event.getIsBase64Encoded()) {
      return new String(Base64.getDecoder().decode(event.getBody()), StandardCharsets.UTF_8);
    }
    return event.getBody();
  }

  static APIGatewayV2HTTPResponse response(PlaceOrderService.Reply reply) {
    Map<String, String> headers = new HashMap<>(Map.of("Content-Type", "application/json"));
    if (reply.status() == 201) {
      headers.put("Location", "/orders/" + reply.body().get("orderId"));
    }
    if (reply.replayed()) {
      headers.put("Idempotent-Replayed", "true");          // the same answer as the first request with this key
    }
    try {
      return APIGatewayV2HTTPResponse.builder().withStatusCode(reply.status()).withHeaders(headers)
          .withBody(JSON.writeValueAsString(reply.body())).build();
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }
}
