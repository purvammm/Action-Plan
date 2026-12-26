package com.kiranaloop.images;

import java.time.Duration;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PresignedGetObjectRequest;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;

/**
 * Presigned URLs for product photos. Signing is local arithmetic with the caller's credentials: no AWS call is
 * made and nothing is recorded. S3 checks the signature, the expiry and the signer's permissions only when the
 * URL is used, and a URL never outlives the credentials that signed it.
 */
public final class UploadLinks {
  /** Signed into every upload URL: the phone must send exactly this Content-Type. */
  public static final String CONTENT_TYPE = "image/jpeg";
  /** The SigV4 limit for a presigned URL. */
  static final Duration MAX_EXPIRY = Duration.ofDays(7);

  private final S3Presigner presigner;
  private final String bucket;

  public UploadLinks(S3Presigner presigner, String bucket) {
    this.presigner = presigner;
    this.bucket = bucket;
  }

  /** A PUT URL for one key: whoever holds it can upload a JPEG to exactly that key until it expires. */
  public PresignedPutObjectRequest presignPut(String key, Duration expiry) {
    checkExpiry(expiry);
    // EXERCISE 4: sign a PutObject request for this bucket and key, valid for expiry, with the content type
    //   CONTENT_TYPE, and return it. presignGet below is your model: presigner.presignPutObject takes a
    //   signatureDuration and a putObjectRequest. The content type becomes a signed header, so the phone must send
    //   exactly Content-Type: image/jpeg, and an HTML page sent to the same URL is refused (lesson 6.5).
    //   Then delete the @Disabled line in UploadLinksTest and run mvn -q -B package: its tests check your URL.
    throw new UnsupportedOperationException("EXERCISE 4 is not done: UploadLinks.presignPut signs nothing yet");
  }

  /** A GET URL for one key, for the store owner's preview screen. */
  public PresignedGetObjectRequest presignGet(String key, Duration expiry) {
    checkExpiry(expiry);
    return presigner.presignGetObject(r -> r
        .signatureDuration(expiry)
        .getObjectRequest(o -> o.bucket(bucket).key(key)));
  }

  static void checkExpiry(Duration expiry) {
    if (expiry.compareTo(Duration.ofSeconds(1)) < 0 || expiry.compareTo(MAX_EXPIRY) > 0) {
      throw new IllegalArgumentException("expiry " + expiry + " is outside 1 second to 7 days, the SigV4 limits");
    }
  }
}
