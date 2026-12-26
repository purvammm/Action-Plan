package com.kiranaloop.events;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import java.io.PrintStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import software.amazon.awssdk.services.sqs.SqsClient;
import software.amazon.awssdk.services.sqs.model.DeleteMessageBatchRequestEntry;
import software.amazon.awssdk.services.sqs.model.Message;
import software.amazon.awssdk.services.sqs.model.MessageSystemAttributeName;
import software.amazon.awssdk.services.sqs.model.QueueAttributeName;

/**
 * Drains one queue: receives with long polling until no message has arrived for a while, hands each event to the
 * consumer and deletes only the messages the consumer has finished with. A message it does not delete becomes
 * visible again when its visibility timeout ends; after maxReceiveCount receives SQS moves it to the dead-letter
 * queue. A real worker would run forever; this one stops when the queue has been quiet for idleSeconds.
 */
final class QueueWorker {

  private final SqsClient sqs;
  private final PrintStream out;

  QueueWorker(SqsClient sqs, PrintStream out) {
    this.sqs = sqs;
    this.out = out;
  }

  void drain(Consumer consumer, int idleSeconds) {
    String url = sqs.getQueueUrl(b -> b.queueName(consumer.queueName())).queueUrl();
    Map<QueueAttributeName, String> attributes = sqs.getQueueAttributes(b -> b.queueUrl(url)
        .attributeNames(QueueAttributeName.VISIBILITY_TIMEOUT, QueueAttributeName.REDRIVE_POLICY)).attributes();
    String dlq = null;
    int maxReceives = 0;
    JsonNode policy = redrivePolicy(attributes.get(QueueAttributeName.REDRIVE_POLICY));
    if (policy != null) {
      String arn = policy.path("deadLetterTargetArn").asText("");
      dlq = arn.substring(arn.lastIndexOf(':') + 1);
      maxReceives = policy.path("maxReceiveCount").asInt();
    }
    out.printf("%s reads %s (visibility timeout %s s, %s); it stops after %d s without a message%n", consumer.name(),
        consumer.queueName(), attributes.get(QueueAttributeName.VISIBILITY_TIMEOUT),
        dlq == null ? "no dead-letter queue" : "to " + dlq + " after " + maxReceives + " receives", idleSeconds);
    int deleted = 0;
    int kept = 0;
    long quietSince = System.nanoTime();
    while (true) {
      long quiet = (System.nanoTime() - quietSince) / 1_000_000_000L;
      if (quiet >= idleSeconds) {
        break;
      }
      int wait = (int) Math.max(1, Math.min(20, idleSeconds - quiet));
      List<Message> batch = sqs.receiveMessage(b -> b.queueUrl(url).maxNumberOfMessages(10).waitTimeSeconds(wait)
          .messageSystemAttributeNames(MessageSystemAttributeName.APPROXIMATE_RECEIVE_COUNT)).messages();
      if (batch.isEmpty()) {
        continue;
      }
      quietSince = System.nanoTime();
      Outcome[] outcomes = new Outcome[batch.size()];
      String[] labels = new String[batch.size()];
      List<Envelope> events = new ArrayList<>();
      List<Integer> positions = new ArrayList<>();
      for (int i = 0; i < batch.size(); i++) {
        try {
          Envelope e = Envelope.parse(batch.get(i).body());
          labels[i] = e.label();
          events.add(e);
          positions.add(i);
        } catch (MalformedEventException e) {
          labels[i] = "(not an event)";
          outcomes[i] = Outcome.leave("rejected: " + e.getMessage());
        }
      }
      if (!events.isEmpty()) {
        List<Outcome> handled;
        try {
          handled = consumer.handleBatch(events);
        } catch (Exercise.NotDone e) {
          throw e;
        } catch (RuntimeException e) {
          String why = "error: " + e.getClass().getSimpleName() + ": " + e.getMessage();
          handled = events.stream().map(x -> Outcome.leave(why)).toList();
        }
        for (int k = 0; k < positions.size(); k++) {
          outcomes[positions.get(k)] = handled.get(k);
        }
      }
      List<DeleteMessageBatchRequestEntry> deletes = new ArrayList<>();
      for (int i = 0; i < batch.size(); i++) {
        Message m = batch.get(i);
        String receive = m.attributes().getOrDefault(MessageSystemAttributeName.APPROXIMATE_RECEIVE_COUNT, "?");
        String text = outcomes[i].text();
        if (outcomes[i].delete()) {
          deletes.add(DeleteMessageBatchRequestEntry.builder().id(Integer.toString(i)).receiptHandle(m.receiptHandle()).build());
          deleted++;
        } else {
          kept++;
          text += dlq == null ? "; not deleted" : "; not deleted (receive " + receive + " of " + maxReceives + ", then " + dlq + ")";
        }
        out.printf("receive %s  %s: %s%n", receive, labels[i], text);
      }
      if (!deletes.isEmpty()) {
        sqs.deleteMessageBatch(b -> b.queueUrl(url).entries(deletes));
      }
    }
    Map<QueueAttributeName, String> now = sqs.getQueueAttributes(b -> b.queueUrl(url).attributeNames(
        QueueAttributeName.APPROXIMATE_NUMBER_OF_MESSAGES, QueueAttributeName.APPROXIMATE_NUMBER_OF_MESSAGES_NOT_VISIBLE)).attributes();
    String dlqCount = "";
    if (dlq != null) {
      String dlqName = dlq;
      String dlqUrl = sqs.getQueueUrl(b -> b.queueName(dlqName)).queueUrl();
      dlqCount = ", " + dlq + " " + sqs.getQueueAttributes(b -> b.queueUrl(dlqUrl)
          .attributeNames(QueueAttributeName.APPROXIMATE_NUMBER_OF_MESSAGES)).attributes()
          .get(QueueAttributeName.APPROXIMATE_NUMBER_OF_MESSAGES);
    }
    out.printf("%s: %d message(s) deleted, %d receive(s) left undeleted; now in the queue: %s (%s in flight)%s%n",
        consumer.queueName(), deleted, kept, now.get(QueueAttributeName.APPROXIMATE_NUMBER_OF_MESSAGES),
        now.get(QueueAttributeName.APPROXIMATE_NUMBER_OF_MESSAGES_NOT_VISIBLE), dlqCount);
    if (consumer.note() != null) {
      out.println(consumer.note());
    }
  }

  /** The queue's redrive policy, or null when it has none (or SQS returned something unreadable). */
  private static JsonNode redrivePolicy(String json) {
    if (json == null || json.isBlank()) {
      return null;
    }
    try {
      return Envelope.JSON.readTree(json);
    } catch (JsonProcessingException e) {
      return null;
    }
  }
}
