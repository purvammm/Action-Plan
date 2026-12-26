package com.kiranaloop.orders;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.util.function.Consumer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.sfn.SfnClient;
import software.amazon.awssdk.services.sfn.model.StartExecutionRequest;
import software.amazon.awssdk.services.sfn.model.StartExecutionResponse;

/** The saga joins the caller's trace: StartExecution carries Lambda's trace header. */
class StepFunctionsSagaTest {
  private static final String ARN = "arn:aws:states:ap-south-1:000000000000:stateMachine:kl-order-saga";
  private static final String HEADER = "Root=1-6b30213c-0123456789abcdef01234561;Parent=53995c3f42cd8ad8;Sampled=1";

  /** An SfnClient that only records the StartExecution request it receives. */
  private static final class RecordingSfn implements SfnClient {
    StartExecutionRequest last;

    @Override
    public StartExecutionResponse startExecution(Consumer<StartExecutionRequest.Builder> request) {
      StartExecutionRequest.Builder builder = StartExecutionRequest.builder();
      request.accept(builder);
      last = builder.build();
      return StartExecutionResponse.builder().executionArn(ARN.replace(":stateMachine:", ":execution:") + ":" + last.name()).build();
    }

    @Override
    public String serviceName() {
      return "sfn";
    }

    @Override
    public void close() { }
  }

  @AfterEach
  void forgetTheHeader() {
    System.clearProperty(OrderTelemetry.TRACE_PROPERTY);
  }

  @Test
  @Disabled("EXERCISE 2: delete this line once StepFunctionsSaga.start passes the trace header")
  void passesLambdasTraceHeaderToStartExecution() {
    System.setProperty(OrderTelemetry.TRACE_PROPERTY, HEADER);
    RecordingSfn sfn = new RecordingSfn();
    new StepFunctionsSaga(sfn, ARN).start("ORD-2026-000187", "{}");
    assertEquals("ORD-2026-000187", sfn.last.name(), "the execution is still named after the order");
    assertEquals(HEADER, sfn.last.traceHeader(), "without the header, kl-order-saga starts a trace of its own");
  }

  @Test
  void sendsNoHeaderWhenThereIsNone() {
    RecordingSfn sfn = new RecordingSfn();
    new StepFunctionsSaga(sfn, ARN).start("ORD-2026-000188", "{}");
    assertNull(sfn.last.traceHeader());
  }
}
