package com.kiranaloop.images;

import java.util.regex.Pattern;

/**
 * The key layout of the bucket kl-product-images-&lt;suffix&gt;. Keys are built here from validated IDs and never
 * taken from a client, so a caller cannot reach another store's prefix or pick a key that the event filter ignores.
 *
 * <pre>
 *   stores/&lt;storeId&gt;/products/&lt;productId&gt;/original.jpg   the photo a store owner uploads (sends an S3 event)
 *   stores/&lt;storeId&gt;/products/&lt;productId&gt;/w320.jpg       derived sizes written by the image worker (no event)
 * </pre>
 */
public final class ImageKeys {
  static final Pattern STORE_ID = Pattern.compile("ST-[A-Z]{3}-[0-9]{4}");
  static final Pattern PRODUCT_ID = Pattern.compile("PR-[A-Z0-9]{1,20}(-[A-Z0-9]{1,20}){0,3}");
  /** The notification filter matches this suffix, so only uploads start the pipeline. */
  public static final String ORIGINAL = "original.jpg";

  private ImageKeys() {}

  /** stores/ST-PUN-0042/ : everything that belongs to one store, for policies and lifecycle filters. */
  public static String storePrefix(String storeId) {
    require(STORE_ID, storeId, "store ID", "ST-PUN-0042");
    return "stores/" + storeId + "/";
  }

  /** stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg */
  public static String original(String storeId, String productId) {
    return productPrefix(storeId, productId) + ORIGINAL;
  }

  /** stores/ST-PUN-0042/products/PR-ATTA-5KG/w320.jpg: a resized copy, which must never trigger the pipeline. */
  public static String derived(String storeId, String productId, int width) {
    if (width < 16 || width > 4096) throw new IllegalArgumentException("width must be 16 to 4096 pixels");
    return productPrefix(storeId, productId) + "w" + width + ".jpg";
  }

  private static String productPrefix(String storeId, String productId) {
    String store = storePrefix(storeId);
    require(PRODUCT_ID, productId, "product ID", "PR-ATTA-5KG");
    return store + "products/" + productId + "/";
  }

  private static void require(Pattern pattern, String value, String what, String example) {
    if (value == null || !pattern.matcher(value).matches()) {
      throw new IllegalArgumentException(what + " \"" + value + "\" does not look like " + example);
    }
  }
}
