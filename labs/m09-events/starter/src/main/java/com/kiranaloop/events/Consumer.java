package com.kiranaloop.events;

import java.util.List;

/** One KiranaLoop consumer of kl-orders-bus events, reading its own queue. */
public interface Consumer {

  /** The consumer's name, as used in its idempotency keys, for example kl-inventory. */
  String name();

  /** The queue it reads, for example kl-inventory-q. */
  String queueName();

  /** Handles one event and says whether its message may be deleted. */
  Outcome handle(Envelope event);

  /** Handles the events of one receive, in order; consumers that can batch their work override it. */
  default List<Outcome> handleBatch(List<Envelope> events) {
    return events.stream().map(this::handle).toList();
  }

  /** A line printed after the queue is drained, or null. */
  default String note() {
    return null;
  }
}
