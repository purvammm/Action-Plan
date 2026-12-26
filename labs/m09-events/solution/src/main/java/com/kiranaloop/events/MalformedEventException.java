package com.kiranaloop.events;

/** An event that a consumer cannot trust, with the reason in words. Retrying it will not help. */
public class MalformedEventException extends Exception {
  public MalformedEventException(String reason) {
    super(reason);
  }
}
