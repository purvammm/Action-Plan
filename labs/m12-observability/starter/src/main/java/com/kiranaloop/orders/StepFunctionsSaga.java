package com.kiranaloop.orders;

import software.amazon.awssdk.services.sfn.SfnClient;
import software.amazon.awssdk.services.sfn.model.ExecutionAlreadyExistsException;

/**
 * PlaceOrderService.Saga on Step Functions: one Standard execution of kl-order-saga per order, named after it.
 * Module 12: the execution joins the trace of the request that started it. Step Functions continues a trace only if
 * the caller passes its trace header; the OpenTelemetry layer's AWS SDK instrumentation adds one as an HTTP header,
 * and this class also passes Lambda's header in the request (Step Functions prefers the HTTP header when both are
 * there), so the saga stays in the same trace without the layer too, as in the rehearsal.
 */
public final class StepFunctionsSaga implements PlaceOrderService.Saga {
  private final SfnClient sfn;
  private final String stateMachineArn;

  public StepFunctionsSaga(SfnClient sfn, String stateMachineArn) {
    this.sfn = sfn;
    this.stateMachineArn = stateMachineArn;
  }

  @Override
  public void start(String orderId, String inputJson) {
    // Lambda sets this per invocation, and an Event Function handles one invocation at a time per environment.
    String traceHeader = System.getProperty(OrderTelemetry.TRACE_PROPERTY, "");
    try {
      sfn.startExecution(b -> {
        b.stateMachineArn(stateMachineArn).name(orderId).input(inputJson);
        // EXERCISE 2: pass Lambda's trace header to StartExecution, so that kl-order-saga joins the trace of this
        //   request instead of starting a trace of its own: when traceHeader is not blank, call b.traceHeader(traceHeader).
        //   It looks like Root=<trace ID>;Parent=<segment ID>;Sampled=<0 or 1>. Without it X-Ray shows two traces for
        //   one order, and the trace you find from the order's log line ends at the StartExecution call. Delete the
        //   @Disabled line in StepFunctionsSagaTest to check it.
      });
    } catch (ExecutionAlreadyExistsException alreadyStarted) {
      // Same name: this order's saga already ran or is running (StartExecution returns this for a closed execution
      // or a different input). Either way there is nothing more to start.
    }
  }
}
