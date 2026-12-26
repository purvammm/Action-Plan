package com.kiranaloop.images;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ImageKeysTest {

  @Test
  void uploadsGoUnderTheStoreAndProduct() {
    assertEquals("stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg", ImageKeys.original("ST-PUN-0042", "PR-ATTA-5KG"));
    assertEquals("stores/ST-HYD-0007/", ImageKeys.storePrefix("ST-HYD-0007"));
  }

  @Test
  void derivedImagesNeverMatchTheNotificationSuffix() {
    String thumbnail = ImageKeys.derived("ST-PUN-0042", "PR-ATTA-5KG", 320);
    assertEquals("stores/ST-PUN-0042/products/PR-ATTA-5KG/w320.jpg", thumbnail);
    assertFalse(thumbnail.endsWith("/" + ImageKeys.ORIGINAL), "a thumbnail must not start the pipeline again");
  }

  @ParameterizedTest
  @ValueSource(strings = {"ST-PUN-42", "st-pun-0042", "ST-PUN-0042/../ST-HYD-0007", "ST-PUN-0042 ", ""})
  void rejectsStoreIdsThatAreNotIds(String storeId) {
    assertThrows(IllegalArgumentException.class, () -> ImageKeys.original(storeId, "PR-ATTA-5KG"));
  }

  @ParameterizedTest
  @ValueSource(strings = {"PR-ATTA-5KG/../../ST-HYD-0007", "PR-", "ATTA-5KG", "PR-ATTA 5KG"})
  void rejectsProductIdsThatCouldEscapeThePrefix(String productId) {
    assertThrows(IllegalArgumentException.class, () -> ImageKeys.original("ST-PUN-0042", productId));
  }

  @Test
  void rejectsMissingIds() {
    assertThrows(IllegalArgumentException.class, () -> ImageKeys.original(null, "PR-ATTA-5KG"));
    assertThrows(IllegalArgumentException.class, () -> ImageKeys.original("ST-PUN-0042", null));
  }
}
