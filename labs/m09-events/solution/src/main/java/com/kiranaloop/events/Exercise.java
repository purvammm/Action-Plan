package com.kiranaloop.events;

/**
 * Marks the learner's work in starter/: a method that is not written yet throws {@link NotDone} with the number of
 * its exercise, and the CLI prints that message instead of processing anything. The solution never throws it.
 */
final class Exercise {

  private Exercise() {
  }

  static NotDone notDone(int number, String what) {
    return new NotDone("EXERCISE " + number + " is not done: " + what);
  }

  /** Thrown by a method of starter/ whose exercise is still open. */
  static final class NotDone extends RuntimeException {
    NotDone(String message) {
      super(message);
    }
  }
}
