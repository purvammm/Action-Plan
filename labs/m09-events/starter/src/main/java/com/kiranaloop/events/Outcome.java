package com.kiranaloop.events;

/**
 * What a consumer did with one message. {@code delete} true: the work is done (or was done before), so the worker
 * deletes the message. {@code delete} false: the message stays in the queue; SQS delivers it again when its
 * visibility timeout ends and moves it to the dead-letter queue after maxReceiveCount receives.
 */
public record Outcome(boolean delete, String text) {

  public static Outcome done(String text) {
    return new Outcome(true, text);
  }

  public static Outcome leave(String text) {
    return new Outcome(false, text);
  }
}
