package com.kiranaloop.orders;

import software.amazon.awssdk.services.sfn.SfnClient;
import software.amazon.awssdk.services.sfn.model.ExecutionAlreadyExistsException;

/** PlaceOrderService.Saga on Step Functions: one Standard execution of kl-order-saga per order, named after it. */
public final class StepFunctionsSaga implements PlaceOrderService.Saga {
  private final SfnClient sfn;
  private final String stateMachineArn;

  public StepFunctionsSaga(SfnClient sfn, String stateMachineArn) {
    this.sfn = sfn;
    this.stateMachineArn = stateMachineArn;
  }

  @Override
  public void start(String orderId, String inputJson) {
    try {
      sfn.startExecution(b -> b.stateMachineArn(stateMachineArn).name(orderId).input(inputJson));
    } catch (ExecutionAlreadyExistsException alreadyStarted) {
      // Same name: this order's saga already ran or is running (StartExecution returns this for a closed execution
      // or a different input). Either way there is nothing more to start.
    }
  }
}
