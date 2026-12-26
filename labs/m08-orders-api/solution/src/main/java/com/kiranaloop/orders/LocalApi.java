package com.kiranaloop.orders;

import com.amazonaws.services.lambda.runtime.ClientContext;
import com.amazonaws.services.lambda.runtime.CognitoIdentity;
import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.LambdaLogger;
import com.amazonaws.services.lambda.runtime.events.APIGatewayV2HTTPEvent;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.UUID;

/**
 * Rehearsal only, and not part of the function: AWS Emulator cannot run java25 functions, so this main method plays
 * the parts of API Gateway and Lambda on your machine. It builds the payload 2.0 event that kl-orders-api would send,
 * with the claims of a real Cognito ID token (decoded here; in AWS the JWT authorizer verifies the signature first),
 * runs the handler through the SnapStart lifecycle (Init, beforeCheckpoint, afterRestore) and prints the response.
 *
 *   LocalApi POST /orders --token ID_TOKEN --key IDEMPOTENCY_KEY --body JSON [--timings]
 *   LocalApi GET /orders/ORD-2026-000187 --token ID_TOKEN
 */
public final class LocalApi {
  private static final ObjectMapper JSON = new ObjectMapper();

  public static void main(String[] args) throws Exception {
    if (args.length < 2) {
      System.err.println("usage: LocalApi POST /orders --token T --key K --body JSON [--timings] | LocalApi GET /orders/<id> --token T");
      System.exit(2);
    }
    Map<String, String> opts = new HashMap<>();
    for (int i = 2; i < args.length; i++) {
      if (args[i].equals("--timings")) {
        opts.put("timings", "true");
      } else if (i + 1 < args.length) {
        opts.put(args[i].substring(2), args[++i]);
      }
    }
    String method = args[0];
    String path = args[1];
    boolean timings = opts.containsKey("timings");

    long t = System.nanoTime();
    PlaceOrderHandler handler = new PlaceOrderHandler();          // Init
    step(timings, "Init: classes, SDK clients, constructor", t);
    t = System.nanoTime();
    handler.beforeCheckpoint(null);                               // Lambda: once per published version
    step(timings, "beforeCheckpoint: priming (Lambda snapshots here)", t);
    t = System.nanoTime();
    handler.afterRestore(null);                                   // Lambda: in every restored environment
    step(timings, "afterRestore", t);

    t = System.nanoTime();
    com.amazonaws.services.lambda.runtime.events.APIGatewayV2HTTPResponse response;
    try {
      response = handler.handleRequest(event(method, path, opts), new LocalContext());
    } catch (RuntimeException e) {   // in Lambda: a function error, which API Gateway turns into 500
      System.out.println("The handler threw " + e + "; through kl-orders-api the caller would get 500 Internal Server Error");
      System.exit(1);
      return;
    }
    step(timings, "handleRequest", t);
    System.out.println("HTTP " + response.getStatusCode() + " (LocalApi: the handler on this machine)");
    for (String h : new String[] {"Location", "Idempotent-Replayed"}) {
      if (response.getHeaders().containsKey(h)) {
        System.out.println(h + ": " + response.getHeaders().get(h));
      }
    }
    System.out.println(response.getBody());
  }

  static APIGatewayV2HTTPEvent event(String method, String path, Map<String, String> opts) throws Exception {
    boolean isGet = method.equals("GET");
    String routeKey = isGet ? "GET /orders/{id}" : method + " " + path;
    Map<String, String> headers = new HashMap<>();
    headers.put("content-type", "application/json");
    if (opts.containsKey("key")) {
      headers.put("idempotency-key", opts.get("key"));
    }
    var http = APIGatewayV2HTTPEvent.RequestContext.Http.builder().withMethod(method).withPath(path).build();
    var jwt = APIGatewayV2HTTPEvent.RequestContext.Authorizer.JWT.builder().withClaims(claims(opts.get("token"))).build();
    var context = APIGatewayV2HTTPEvent.RequestContext.builder().withHttp(http).withRequestId(UUID.randomUUID().toString())
        .withRouteKey(routeKey).withStage("$default").withTimeEpoch(System.currentTimeMillis())
        .withAuthorizer(APIGatewayV2HTTPEvent.RequestContext.Authorizer.builder().withJwt(jwt).build()).build();
    var event = APIGatewayV2HTTPEvent.builder().withVersion("2.0").withRouteKey(routeKey).withRawPath(path)
        .withHeaders(headers).withRequestContext(context).withBody(opts.get("body"));
    if (isGet) {
      event.withPathParameters(Map.of("id", path.substring(path.lastIndexOf('/') + 1)));
    }
    return event.build();
  }

  /** The token's claims as an HTTP API passes them to Lambda: every value as a string. Decoded, not verified. */
  static Map<String, String> claims(String token) throws Exception {
    Map<String, String> claims = new HashMap<>();
    if (token == null || token.split("\\.").length != 3) {
      return claims;
    }
    JsonNode payload = JSON.readTree(Base64.getUrlDecoder().decode(token.split("\\.")[1]));
    payload.fields().forEachRemaining(e -> claims.put(e.getKey(), e.getValue().asText()));
    return claims;
  }

  private static void step(boolean timings, String what, long startNanos) {
    if (timings) {
      System.out.printf("%-52s %5d ms%n", what, (System.nanoTime() - startNanos) / 1_000_000);
    }
  }

  private static final class LocalContext implements Context {
    public String getAwsRequestId() { return "local"; }
    public String getLogGroupName() { return "/aws/lambda/kl-place-order"; }
    public String getLogStreamName() { return "local"; }
    public String getFunctionName() { return "kl-place-order"; }
    public String getFunctionVersion() { return "local"; }
    public String getInvokedFunctionArn() { return "arn:aws:lambda:ap-south-1:000000000000:function:kl-place-order:live"; }
    public CognitoIdentity getIdentity() { return null; }
    public ClientContext getClientContext() { return null; }
    public int getRemainingTimeInMillis() { return 10_000; }
    public int getMemoryLimitInMB() { return 1024; }
    public LambdaLogger getLogger() {
      return new LambdaLogger() {
        public void log(String message) { System.out.println("log: " + message); }
        public void log(byte[] message) { log(new String(message, StandardCharsets.UTF_8)); }
      };
    }
  }
}
