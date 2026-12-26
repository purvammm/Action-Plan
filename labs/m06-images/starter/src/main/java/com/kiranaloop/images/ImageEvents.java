package com.kiranaloop.images;

import java.io.PrintStream;
import java.util.ArrayList;
import java.util.List;
import software.amazon.awssdk.eventnotifications.s3.model.S3EventNotification;
import software.amazon.awssdk.eventnotifications.s3.model.S3EventNotificationRecord;
import software.amazon.awssdk.eventnotifications.s3.model.S3Object;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.Message;
import software.amazon.awssdk.services.sqs.model.MessageSystemAttributeName;

/**
 * Reads the S3 events that kl-product-images-&lt;suffix&gt; sends to kl-image-events-q. SQS delivers every message at
 * least once, so a message is deleted only after it has been handled. A message that cannot be handled stays: it
 * becomes visible again after the queue's visibility timeout, and after five receives SQS moves it to
 * kl-image-events-dlq.
 */
public final class ImageEvents {
  /** The redrive policy of kl-image-events-q moves a message to the DLQ after this many receives. */
  static final int MAX_RECEIVES = 5;

  private final SqsClient sqs;
  private final String queueUrl;

  public ImageEvents(SqsClient sqs, String queueUrl) {
    this.sqs = sqs;
    this.queueUrl = queueUrl;
  }

  /** What one drain did. */
  public record Summary(int handled, int testEvents, int kept) {}

  /**
   * The records in one SQS message body. The s3:TestEvent that S3 sends when a notification configuration is saved
   * has no records, so it gives an empty list; a body that is not an S3 event notification is an error.
   */
  static List<ImageEvent> parse(String body) {
    S3EventNotification notification;
    try {
      notification = S3EventNotification.fromJson(body);
    } catch (RuntimeException e) {
      throw new IllegalArgumentException("the body is not JSON");
    }
    List<S3EventNotificationRecord> records = notification.getRecords();
    if (records == null || records.isEmpty()) {
      if (body.contains("\"s3:TestEvent\"")) {
        return List.of();
      }
      throw new IllegalArgumentException("the body is JSON but not an S3 event notification");
    }
    List<ImageEvent> events = new ArrayList<>();
    // EXERCISE 5: add one ImageEvent per record and return the list. Take the event name from the record, and
    //   from r.getS3(): the configuration Id (the rule that matched), the bucket name, and from its S3Object the
    //   URL-decoded key (getUrlDecodedKey: S3 URL-encodes keys in events), the size (getSizeAsLong, which can be
    //   null), the version ID and the sequencer. Throw IllegalArgumentException for a record without a bucket or an
    //   object: drain() then keeps the message, and after five receives SQS parks it in kl-image-events-dlq.
    //   Then delete the @Disabled line in ImageEventsTest and run mvn -q -B package.
    if (events.isEmpty()) {
      throw new UnsupportedOperationException("EXERCISE 5 is not done: ImageEvents.parse turns no record into an event");
    }
    return events;
  }

  /** Waits up to waitSeconds for the first message, then receives until the queue has nothing more to give. */
  public Summary drain(int waitSeconds, PrintStream out) {
    int handled = 0;
    int testEvents = 0;
    int kept = 0;
    int wait = waitSeconds;
    while (true) {
      int thisWait = wait;
      List<Message> messages = sqs.receiveMessage(r -> r.queueUrl(queueUrl)
          .waitTimeSeconds(thisWait)
          .maxNumberOfMessages(10)
          .messageSystemAttributeNames(MessageSystemAttributeName.APPROXIMATE_RECEIVE_COUNT)).messages();
      if (messages.isEmpty()) {
        break;
      }
      for (Message m : messages) {
        List<ImageEvent> events;
        try {
          events = parse(m.body());
        } catch (IllegalArgumentException e) {
          String receives = m.attributes().getOrDefault(MessageSystemAttributeName.APPROXIMATE_RECEIVE_COUNT, "?");
          out.printf("kept     message %s: %s (receive %s of %d; then SQS moves it to the DLQ)%n",
              m.messageId().substring(0, 8), e.getMessage(), receives, MAX_RECEIVES);
          kept++;
          continue;
        }
        if (events.isEmpty()) {
          out.println("s3:TestEvent  S3 checked that it may send to this queue when the configuration was saved");
          testEvents++;
        }
        for (ImageEvent e : events) {
          out.printf("%-18s %s  %,d bytes  (rule %s)%n", e.name(), e.key(), e.size(), e.rule());
          out.printf("%-18s %s%n", "  idempotency key", e.idempotencyKey());
          handled++;
        }
        sqs.deleteMessage(r -> r.queueUrl(queueUrl).receiptHandle(m.receiptHandle()));
      }
      wait = 1;
    }
    return new Summary(handled, testEvents, kept);
  }
}
