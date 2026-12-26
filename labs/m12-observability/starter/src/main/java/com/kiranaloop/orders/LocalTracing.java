package com.kiranaloop.orders;

import java.security.SecureRandom;
import java.time.Duration;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import software.amazon.awssdk.core.SdkRequest;
import software.amazon.awssdk.core.interceptor.Context;
import software.amazon.awssdk.core.interceptor.ExecutionAttribute;
import software.amazon.awssdk.core.interceptor.ExecutionAttributes;
import software.amazon.awssdk.core.interceptor.ExecutionInterceptor;
import software.amazon.awssdk.core.interceptor.SdkExecutionAttribute;
import software.amazon.awssdk.http.SdkHttpResponse;
import software.amazon.awssdk.services.sfn.model.StartExecutionRequest;

/**
 * Rehearsal only, like LocalApi, and not part of the function (deploy-api.sh leaves both out of the zip). The SDK loads
 * it through the classpath file software/amazon/awssdk/global/handlers/execution.interceptors in the lab's rehearsal/
 * folder, which only kl-orders.sh puts on the classpath. It has two jobs:
 *
 * <p>1. Spans. In Lambda the OpenTelemetry layer's AWS SDK instrumentation records every SDK call of the handler as a
 * span. AWS Emulator cannot run that layer, so this interceptor times each DynamoDB and Step Functions call made during
 * a request and keeps it as an X-Ray subsegment, which LocalApi puts into the function's segment.
 *
 * <p>2. A longer budget for StartExecution. AWS Emulator 1.0.1367 runs a Standard workflow inside the StartExecution
 * call until the workflow reaches its first Wait state, while AWS starts it and answers at once. With an injected
 * payment delay that call takes over 3 seconds in the emulator, so the handler's 800 ms per attempt would time out,
 * the SDK would retry, and the emulator would run the saga a second time. In the rehearsal only, StartExecution gets
 * 10 seconds per attempt; the handler's own budget, used in Lambda, does not change.
 */
public final class LocalTracing implements ExecutionInterceptor {
  private static final ExecutionAttribute<Long> STARTED = new ExecutionAttribute<>("kl.local-tracing.started");
  private static final List<Map<String, Object>> CALLS = new CopyOnWriteArrayList<>();
  private static final SecureRandom RANDOM = new SecureRandom();
  private static volatile boolean recording;

  /** Starts recording the SDK calls of one request (priming calls before it are not part of any request). */
  static void start() {
    CALLS.clear();
    recording = true;
  }

  /** Stops recording and returns the calls as X-Ray subsegments, oldest first. */
  static List<Map<String, Object>> stop() {
    recording = false;
    return List.copyOf(CALLS);
  }

  static String newId() {
    byte[] bytes = new byte[8];
    RANDOM.nextBytes(bytes);
    return HexFormat.of().formatHex(bytes);
  }

  @Override
  public void beforeExecution(Context.BeforeExecution context, ExecutionAttributes attributes) {
    attributes.putAttribute(STARTED, System.currentTimeMillis());
  }

  @Override
  public SdkRequest modifyRequest(Context.ModifyRequest context, ExecutionAttributes attributes) {
    if (context.request() instanceof StartExecutionRequest start) {
      return start.toBuilder().overrideConfiguration(o -> o.apiCallAttemptTimeout(Duration.ofSeconds(10))
          .apiCallTimeout(Duration.ofSeconds(12))).build();
    }
    return context.request();
  }

  @Override
  public void afterExecution(Context.AfterExecution context, ExecutionAttributes attributes) {
    record(attributes, context.httpResponse().statusCode(), false);
  }

  @Override
  public void onExecutionFailure(Context.FailedExecution context, ExecutionAttributes attributes) {
    record(attributes, context.httpResponse().map(SdkHttpResponse::statusCode).orElse(0), true);
  }

  private static void record(ExecutionAttributes attributes, int status, boolean failed) {
    Long started = attributes.getAttribute(STARTED);
    if (!recording || started == null) {
      return;
    }
    String service = String.valueOf(attributes.getAttribute(SdkExecutionAttribute.SERVICE_NAME));
    Map<String, Object> subsegment = new LinkedHashMap<>();
    subsegment.put("id", newId());
    subsegment.put("name", switch (service) {
      case "DynamoDb" -> "DynamoDB";
      case "SFN", "Sfn" -> "StepFunctions";
      default -> service;
    });
    subsegment.put("namespace", "aws");
    subsegment.put("start_time", started / 1000.0);
    subsegment.put("end_time", System.currentTimeMillis() / 1000.0);
    subsegment.put("aws", Map.of("operation", String.valueOf(attributes.getAttribute(SdkExecutionAttribute.OPERATION_NAME))));
    if (status > 0) {
      subsegment.put("http", Map.of("response", Map.of("status", status)));
    }
    if (failed && (status == 0 || status >= 500)) {
      subsegment.put("fault", true);
    } else if (failed) {
      subsegment.put("error", true);
    }
    CALLS.add(subsegment);
  }
}
