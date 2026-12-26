package com.kiranaloop.orders;

import com.amazonaws.services.lambda.runtime.ClientContext;
import com.amazonaws.services.lambda.runtime.CognitoIdentity;
import com.amazonaws.services.lambda.runtime.Context;
import com.amazonaws.services.lambda.runtime.LambdaLogger;
import com.amazonaws.services.lambda.runtime.events.APIGatewayV2HTTPEvent;
import com.amazonaws.services.lambda.runtime.events.APIGatewayV2HTTPResponse;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Rehearsal only, and not part of the function: AWS Emulator cannot run java25 functions, so this main method plays
 * the parts of API Gateway and Lambda on your machine. It builds the payload 2.0 event that kl-orders-api would send,
 * with the claims of a real Cognito ID token (decoded here; in AWS the JWT authorizer verifies the signature first),
 * runs the handler through the SnapStart lifecycle (Init, beforeCheckpoint, afterRestore) and prints the response.
 *
 * <p>Module 12 adds what Lambda does around one invocation for observability: it gives the invocation an X-Ray trace
 * header (in the system property com.amazonaws.xray.traceHeader, as the Java runtime does), captures what the handler
 * prints to stdout, and, with --out DIR, writes DIR/events.json (the log events for /aws/lambda/kl-place-order) and
 * DIR/segments.json (the function's segment, with the SDK calls LocalTracing recorded as subsegments). kl-orders.sh
 * sends both to the emulator with the AWS CLI: put-log-events and put-trace-segments.
 *
 *   LocalApi POST /orders --token ID_TOKEN --key IDEMPOTENCY_KEY --body JSON [--timings] [--out DIR]
 *   LocalApi GET /orders/ORD-2026-000187 --token ID_TOKEN [--out DIR]
 */
public final class LocalApi {
  private static final ObjectMapper JSON = new ObjectMapper();

  public static void main(String[] args) throws Exception {
    if (args.length < 2) {
      System.err.println("usage: LocalApi POST /orders --token T --key K --body JSON [--timings] [--out DIR] | LocalApi GET /orders/<id> --token T [--out DIR]");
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

    // The trace header Lambda gives an invocation that starts a new, sampled trace: Root is the trace ID (1-, eight
    // hex digits of epoch seconds, 24 random hex digits) and Parent the ID of the function's segment.
    long started = System.currentTimeMillis();
    String traceId = "1-%08x-%s".formatted(started / 1000, LocalTracing.newId() + LocalTracing.newId().substring(0, 8));
    String segmentId = LocalTracing.newId();
    System.setProperty(OrderTelemetry.TRACE_PROPERTY, "Root=" + traceId + ";Parent=" + segmentId + ";Sampled=1");

    ByteArrayOutputStream stdout = new ByteArrayOutputStream();   // Lambda sends a function's stdout to its log group
    PrintStream console = System.out;
    System.setOut(new PrintStream(new Tee(console, stdout), true, StandardCharsets.UTF_8));
    LocalTracing.start();
    t = System.nanoTime();
    APIGatewayV2HTTPResponse response = null;
    RuntimeException failure = null;
    try {
      response = handler.handleRequest(event(method, path, opts), new LocalContext());
    } catch (RuntimeException e) {   // in Lambda: a function error, which API Gateway turns into 500
      failure = e;
    } finally {
      System.out.flush();
      System.setOut(console);
    }
    List<Map<String, Object>> calls = LocalTracing.stop();
    long ended = System.currentTimeMillis();
    int status = failure != null ? 500 : response.getStatusCode();
    if (opts.containsKey("out")) {
      write(Path.of(opts.get("out")), stdout.toString(StandardCharsets.UTF_8), ended,
          segment(traceId, segmentId, started, ended, status, calls));
    }
    if (failure != null) {
      System.out.println("The handler threw " + failure + "; through kl-orders-api the caller would get 500 Internal Server Error");
      System.exit(1);
      return;
    }
    step(timings, "handleRequest", t);
    System.out.println("HTTP " + response.getStatusCode() + " (LocalApi: the handler on this machine; trace " + traceId + ")");
    for (String h : new String[] {"Location", "Idempotent-Replayed"}) {
      if (response.getHeaders().containsKey(h)) {
        System.out.println(h + ": " + response.getHeaders().get(h));
      }
    }
    System.out.println(response.getBody());
  }

  /** The function's segment as Lambda would record it, with the SDK calls of the request inside it. */
  static Map<String, Object> segment(String traceId, String id, long started, long ended, int status,
      List<Map<String, Object>> calls) {
    Map<String, Object> segment = new LinkedHashMap<>();
    segment.put("trace_id", traceId);
    segment.put("id", id);
    segment.put("name", "kl-place-order");
    segment.put("origin", "AWS::Lambda::Function");
    segment.put("start_time", started / 1000.0);
    segment.put("end_time", ended / 1000.0);
    segment.put("http", Map.of("response", Map.of("status", status)));
    if (status >= 500) {
      segment.put("fault", true);
    } else if (status >= 400) {
      segment.put("error", true);
    }
    if (!calls.isEmpty()) {
      segment.put("subsegments", calls);
    }
    return segment;
  }

  /** events.json for put-log-events (one event per printed line) and segments.json for put-trace-segments. */
  private static void write(Path dir, String printed, long timestamp, Map<String, Object> segment) throws IOException {
    Files.createDirectories(dir);
    List<Map<String, Object>> events = new ArrayList<>();
    for (String line : printed.split("\n")) {
      if (!line.isBlank()) {
        events.add(Map.of("timestamp", timestamp, "message", line.strip()));
      }
    }
    Files.writeString(dir.resolve("events.json"), JSON.writeValueAsString(events));
    Files.writeString(dir.resolve("segments.json"), JSON.writeValueAsString(List.of(JSON.writeValueAsString(segment))));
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
    var context = APIGatewayV2HTTPEvent.RequestContext.builder().withHttp(http).withRequestId(apiRequestId())
        .withRouteKey(routeKey).withStage("$default").withTimeEpoch(System.currentTimeMillis())
        .withAuthorizer(APIGatewayV2HTTPEvent.RequestContext.Authorizer.builder().withJwt(jwt).build()).build();
    var event = APIGatewayV2HTTPEvent.builder().withVersion("2.0").withRouteKey(routeKey).withRawPath(path)
        .withHeaders(headers).withRequestContext(context).withBody(opts.get("body"));
    if (isGet) {
      event.withPathParameters(Map.of("id", path.substring(path.lastIndexOf('/') + 1)));
    }
    return event.build();
  }

  /** An HTTP API request ID looks like "GPTnqw5VDmcOVQ4=": 16 random characters of base64. */
  private static String apiRequestId() {
    return Base64.getEncoder().encodeToString(UUID.randomUUID().toString().getBytes(StandardCharsets.UTF_8)).substring(0, 15) + "=";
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

  /** Writes everything to two streams: the terminal and the buffer that becomes the log events. */
  private static final class Tee extends OutputStream {
    private final OutputStream first;
    private final OutputStream second;

    Tee(OutputStream first, OutputStream second) {
      this.first = first;
      this.second = second;
    }

    @Override
    public void write(int b) throws IOException {
      first.write(b);
      second.write(b);
    }

    @Override
    public void write(byte[] b, int off, int len) throws IOException {
      first.write(b, off, len);
      second.write(b, off, len);
    }

    @Override
    public void flush() throws IOException {
      first.flush();
      second.flush();
    }
  }

  private static final class LocalContext implements Context {
    private final String requestId = UUID.randomUUID().toString();

    public String getAwsRequestId() { return requestId; }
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
        public void log(String message) { System.out.println(message); }
        public void log(byte[] message) { log(new String(message, StandardCharsets.UTF_8)); }
      };
    }
  }
}
