package com.kiranaloop.events;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.NullNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.ArrayList;
import java.util.List;
import software.amazon.awssdk.core.SdkBytes;
import software.amazon.awssdk.services.firehose.FirehoseClient;
import software.amazon.awssdk.services.firehose.model.PutRecordBatchResponse;
import software.amazon.awssdk.services.firehose.model.PutRecordBatchResponseEntry;
import software.amazon.awssdk.services.firehose.model.Record;

/**
 * kl-analytics: turns every kl.orders event into one row for the data lake and forwards the rows to the Firehose
 * stream kl-orders-raw, which writes them to S3 as GZIP JSON lines. Analytics keeps everything, odd events included,
 * so it rejects nothing it can read. It deletes a message only after Firehose has accepted its row: a record that
 * Firehose refuses (throttling, for example) comes back from the queue instead of being lost.
 */
public final class AnalyticsConsumer implements Consumer {

  private final FirehoseClient firehose;
  private final String stream;

  public AnalyticsConsumer(FirehoseClient firehose, String stream) {
    this.firehose = firehose;
    this.stream = stream;
  }

  @Override
  public String name() {
    return "kl-analytics";
  }

  @Override
  public String queueName() {
    return "kl-analytics-q";
  }

  @Override
  public Outcome handle(Envelope event) {
    return handleBatch(List.of(event)).get(0);
  }

  /** One PutRecordBatch call for the whole receive (at most 10 rows here; Firehose takes up to 500 per call). */
  @Override
  public List<Outcome> handleBatch(List<Envelope> events) {
    List<Record> records = events.stream().map(e -> Record.builder().data(SdkBytes.fromUtf8String(row(e))).build()).toList();
    PutRecordBatchResponse response = firehose.putRecordBatch(b -> b.deliveryStreamName(stream).records(records));
    List<Outcome> outcomes = new ArrayList<>();
    for (int i = 0; i < events.size(); i++) {
      PutRecordBatchResponseEntry entry = response.requestResponses().get(i);
      outcomes.add(entry.errorCode() == null
          ? Outcome.done("row sent to " + stream)
          : Outcome.leave("Firehose refused the row (" + entry.errorCode() + "); it comes back after the visibility timeout"));
    }
    return outcomes;
  }

  @Override
  public String note() {
    return "Firehose writes the rows to S3 when its buffer holds 1 MiB or 60 seconds have passed, whichever comes first.";
  }

  /**
   * One JSON line: the event's identity and time, the fields analytics queries filter on, and the whole detail as
   * published. Replayed copies keep their replay name, so queries can tell them apart and de-duplicate on the
   * business key (type and orderId).
   */
  static String row(Envelope e) {
    ObjectNode row = Envelope.JSON.createObjectNode();
    row.put("eventId", e.id());
    row.put("eventTime", e.time());
    row.put("type", e.detailType());
    if (e.isReplay()) {
      row.put("replayName", e.replayName());
    }
    JsonNode d = e.detail();
    for (String field : List.of("orderId", "storeId", "totalInr", "placedAt")) {
      row.set(field, d.has(field) ? d.get(field) : NullNode.instance);
    }
    String store = d.path("storeId").asText("");
    row.put("city", OrderPlaced.STORE_ID.matcher(store).matches() ? store.substring(3, 6) : null);
    row.set("detail", d);
    return row + "\n";   // Firehose joins records exactly as sent: the newline makes the object JSON lines
  }
}
