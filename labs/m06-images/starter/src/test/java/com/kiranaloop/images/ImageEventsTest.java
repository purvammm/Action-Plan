package com.kiranaloop.images;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;

@Disabled("EXERCISE 5: delete this line once ImageEvents.parse turns records into events")
class ImageEventsTest {
  /** The shape S3 sends to SQS for a new upload (event version 2.1), trimmed to the fields that matter here. */
  static final String UPLOAD = """
      {"Records":[{"eventVersion":"2.1","eventSource":"aws:s3","awsRegion":"ap-south-1",
        "eventTime":"2026-12-23T11:42:07.512Z","eventName":"ObjectCreated:Put",
        "s3":{"s3SchemaVersion":"1.0","configurationId":"new-product-photos",
          "bucket":{"name":"kl-product-images-7f3a","arn":"arn:aws:s3:::kl-product-images-7f3a"},
          "object":{"key":"stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg","size":48000,
            "eTag":"a1b2c3d4e5f60718293a4b5c6d7e8f90","versionId":"3sL4kqtJlcpXroDTDmJ.rmSpXd3dIbrHY",
            "sequencer":"0066A1B2C3D4E5F601"}}}]}""";

  static final String TEST_EVENT = """
      {"Service":"Amazon S3","Event":"s3:TestEvent","Time":"2026-12-23T11:40:00.000Z",
       "Bucket":"kl-product-images-7f3a","RequestId":"5582815E1AEA5ADF","HostId":"8cLeGAmw098X5cv4Zkwcmo8vvZa3eH3eKxsPzbB9wrR+YstdA6Knx4Ip8EXAMPLE"}""";

  @Test
  void anUploadBecomesOneEvent() {
    List<ImageEvent> events = ImageEvents.parse(UPLOAD);
    assertEquals(1, events.size());
    ImageEvent e = events.get(0);
    assertEquals("ObjectCreated:Put", e.name());
    assertEquals("new-product-photos", e.rule());
    assertEquals("kl-product-images-7f3a", e.bucket());
    assertEquals("stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg", e.key());
    assertEquals(48_000, e.size());
    assertEquals("kl-product-images-7f3a/stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg#3sL4kqtJlcpXroDTDmJ.rmSpXd3dIbrHY",
        e.idempotencyKey());
  }

  @Test
  void keysArriveUrlEncoded() {
    String encoded = UPLOAD.replace("PR-ATTA-5KG/original.jpg", "PR-ATTA-5KG%2Foriginal.jpg");
    assertEquals("stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg", ImageEvents.parse(encoded).get(0).key());
  }

  @Test
  void theTestEventHasNoRecords() {
    assertTrue(ImageEvents.parse(TEST_EVENT).isEmpty());
  }

  @Test
  void anythingElseIsKeptForTheDeadLetterQueue() {
    assertThrows(IllegalArgumentException.class, () -> ImageEvents.parse("hello from a script"));
    assertThrows(IllegalArgumentException.class, () -> ImageEvents.parse("{\"orderId\":\"ORD-2026-000187\"}"));
  }
}
