package com.kiranaloop.events;

import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.firehose.FirehoseClient;
import software.amazon.awssdk.services.sqs.SqsClient;

/**
 * kl-events: the three consumers of kl-orders-bus in the Module 9 lab. Each one drains its own queue and stops
 * when the queue has been quiet for a while. The SDK finds the Region and credentials as the AWS CLI does
 * (AWS_REGION, AWS_PROFILE, an `aws login` session), and AWS_ENDPOINT_URL when the shell points at AWS Emulator.
 */
public final class KlEvents {

  private KlEvents() {
  }

  static final String USAGE = """
      usage: ./kl-events.sh <consumer> [--idle SECONDS]
        inventory       kl-inventory-q: adds each order to its store's units sold for the day in kl-orders, once per
                        order, and rejects events it cannot trust (they end in kl-inventory-dlq)
        notifications   kl-notifications-q: one SMS per order (printed, not sent), none for replayed events
        analytics       kl-analytics-q: every kl.orders event as one JSON line to the Firehose stream kl-orders-raw
        help            this text
      --idle SECONDS    stop after this many seconds without a message (default 20)
      Environment: KL_TABLE (default kl-orders), KL_STREAM (default kl-orders-raw), AWS_REGION, AWS_PROFILE""";

  public static void main(String[] args) {
    if (args.length == 0 || args[0].equals("help") || args[0].equals("--help")) {
      System.out.println(USAGE);
      return;
    }
    int idle = 20;
    for (int i = 1; i < args.length; i++) {
      if (args[i].equals("--idle") && i + 1 < args.length && args[i + 1].matches("\\d{1,4}")) {
        idle = Integer.parseInt(args[++i]);
      } else {
        System.err.println("unknown option " + args[i] + "\n" + USAGE);
        System.exit(2);
      }
    }
    String table = System.getenv().getOrDefault("KL_TABLE", "kl-orders");
    String stream = System.getenv().getOrDefault("KL_STREAM", "kl-orders-raw");
    try (SqsClient sqs = SqsClient.create()) {
      Consumer consumer = switch (args[0]) {
        case "inventory" -> new InventoryConsumer(DynamoDbClient.create(), table);
        case "notifications" -> new NotificationsConsumer(DynamoDbClient.create(), table);
        case "analytics" -> new AnalyticsConsumer(FirehoseClient.create(), stream);
        default -> null;
      };
      if (consumer == null) {
        System.err.println("unknown consumer " + args[0] + "\n" + USAGE);
        System.exit(2);
      }
      new QueueWorker(sqs, System.out).drain(consumer, idle);
    } catch (Exercise.NotDone e) {
      System.err.println(e.getMessage());
      System.exit(3);
    } catch (SdkException e) {
      System.err.println("kl-events: " + e.getMessage());
      System.exit(1);
    }
  }
}
