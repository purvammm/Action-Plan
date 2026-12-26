package com.kiranaloop.images;

/**
 * One record of an S3 event notification, reduced to what the image worker needs.
 *
 * @param name      the event, for example ObjectCreated:Put (S3 sends it without the "s3:" prefix)
 * @param rule      the Id of the notification configuration that matched, for example new-product-photos
 * @param bucket    the bucket name
 * @param key       the object key, URL-decoded (S3 sends keys URL-encoded in events)
 * @param size      the object size in bytes
 * @param versionId the object version the event is about (null in an unversioned bucket)
 * @param sequencer orders events for the same key: a greater value happened later
 */
public record ImageEvent(String name, String rule, String bucket, String key, long size, String versionId,
                         String sequencer) {

  /**
   * The same object version always gives the same value. S3 delivers at least once, so a worker stores this key
   * for every event it has handled and skips an event whose key it has already seen.
   */
  public String idempotencyKey() {
    return bucket + "/" + key + "#" + (versionId != null ? versionId : sequencer);
  }
}
