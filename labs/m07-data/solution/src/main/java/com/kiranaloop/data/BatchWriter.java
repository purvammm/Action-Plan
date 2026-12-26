package com.kiranaloop.data;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import software.amazon.awssdk.services.dynamodb.DynamoDbClient;
import software.amazon.awssdk.services.dynamodb.model.AttributeValue;
import software.amazon.awssdk.services.dynamodb.model.BatchWriteItemResponse;
import software.amazon.awssdk.services.dynamodb.model.ConsumedCapacity;
import software.amazon.awssdk.services.dynamodb.model.DeleteRequest;
import software.amazon.awssdk.services.dynamodb.model.PutRequest;
import software.amazon.awssdk.services.dynamodb.model.ReturnConsumedCapacity;
import software.amazon.awssdk.services.dynamodb.model.WriteRequest;

/**
 * Writes many items with BatchWriteItem: at most 25 put or delete requests per call (lesson 7.8). A call can return
 * HTTP 200 and still leave some requests unwritten when the table or a partition is throttled: those come back in
 * UnprocessedItems, and the SDK does not resend them. This writer resends them with exponential backoff and full
 * jitter until none are left, and gives up after maxAttempts calls for one batch.
 */
public final class BatchWriter {
  public static final int MAX_BATCH = 25;

  /** What a load did: calls made, requests resent, and the write units DynamoDB reported per table and index. */
  public static final class Stats {
    private int requests;
    private int calls;
    private int resent;
    private long waitedMillis;
    private double tableUnits;
    private final Map<String, Double> indexUnits = new TreeMap<>();

    public int requests() {
      return requests;
    }

    public int calls() {
      return calls;
    }

    public int resent() {
      return resent;
    }

    public long waitedMillis() {
      return waitedMillis;
    }

    public double tableUnits() {
      return tableUnits;
    }

    public Map<String, Double> indexUnits() {
      return indexUnits;
    }

    public double totalUnits() {
      return tableUnits + indexUnits.values().stream().reduce(0.0, Double::sum);
    }

    void add(List<ConsumedCapacity> used) {
      for (ConsumedCapacity c : used == null ? List.<ConsumedCapacity>of() : used) {
        if (c.table() != null && c.table().capacityUnits() != null) {
          tableUnits += c.table().capacityUnits();
        } else if (c.capacityUnits() != null && !c.hasGlobalSecondaryIndexes()) {
          tableUnits += c.capacityUnits();
        }
        if (c.hasGlobalSecondaryIndexes()) {
          c.globalSecondaryIndexes().forEach((name, cap) -> indexUnits.merge(name, cap.capacityUnits(), Double::sum));
        }
      }
    }
  }

  private final DynamoDbClient ddb;
  private final String table;
  private final Backoff backoff;
  private final int maxAttempts;

  public BatchWriter(DynamoDbClient ddb, String table, Backoff backoff, int maxAttempts) {
    this.ddb = ddb;
    this.table = table;
    this.backoff = backoff;
    this.maxAttempts = maxAttempts;
  }

  /** Puts every item, 25 per call. */
  public Stats putAll(List<Map<String, AttributeValue>> items) {
    return writeAll(items.stream().map(i -> WriteRequest.builder().putRequest(PutRequest.builder().item(i).build()).build()).toList());
  }

  /** Deletes the items with these primary keys, 25 per call. */
  public Stats deleteAll(List<Map<String, AttributeValue>> keys) {
    return writeAll(keys.stream().map(k -> WriteRequest.builder().deleteRequest(DeleteRequest.builder().key(k).build()).build()).toList());
  }

  public Stats writeAll(List<WriteRequest> requests) {
    Stats stats = new Stats();
    for (int from = 0; from < requests.size(); from += MAX_BATCH) {
      List<WriteRequest> batch = requests.subList(from, Math.min(from + MAX_BATCH, requests.size()));
      writeBatch(new ArrayList<>(batch), stats);
      stats.requests += batch.size();
    }
    return stats;
  }

  /** One batch of up to 25 requests, resending UnprocessedItems with backoff until all are written. */
  void writeBatch(List<WriteRequest> batch, Stats stats) {
    List<WriteRequest> pending = batch;
    for (int attempt = 0; ; attempt++) {
      final List<WriteRequest> send = pending;
      BatchWriteItemResponse response = ddb.batchWriteItem(b -> b.requestItems(Map.of(table, send))
          .returnConsumedCapacity(ReturnConsumedCapacity.INDEXES));
      stats.calls++;
      stats.add(response.consumedCapacity());
      List<WriteRequest> left = response.hasUnprocessedItems()
          ? response.unprocessedItems().getOrDefault(table, List.of()) : List.of();
      if (left.isEmpty()) {
        return;
      }
      if (attempt + 1 >= maxAttempts) {
        throw new IllegalStateException(left.size() + " request(s) still unprocessed after " + maxAttempts
            + " calls for one batch: the table is throttled; slow down or raise its throughput");
      }
      stats.resent += left.size();
      stats.waitedMillis += backoff.pause(attempt);
      pending = new ArrayList<>(left);
    }
  }
}
