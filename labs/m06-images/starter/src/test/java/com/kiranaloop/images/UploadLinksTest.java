package com.kiranaloop.images;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.s3.presigner.model.PresignedPutObjectRequest;

/** Signing is local, so these tests need no network, no account and no emulator: made-up keys are enough. */
@Disabled("EXERCISE 4: delete this line once UploadLinks.presignPut is written; these tests then check its URLs")
class UploadLinksTest {
  static final String KEY = "stores/ST-PUN-0042/products/PR-ATTA-5KG/original.jpg";
  static S3Presigner presigner;
  static UploadLinks links;

  @BeforeAll
  static void signer() {
    // Sign for AWS itself even when this shell points at AWS Emulator (AWS_ENDPOINT_URL).
    System.setProperty("aws.ignoreConfiguredEndpointUrls", "true");
    presigner = S3Presigner.builder()
        .region(Region.AP_SOUTH_1)
        .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create("AKIDKLTESTONLY", "not-a-real-secret")))
        .build();
    links = new UploadLinks(presigner, "kl-product-images-test");
  }

  @AfterAll
  static void close() {
    presigner.close();
  }

  @Test
  void putUrlNamesOneKeyAndSignsTheContentType() {
    PresignedPutObjectRequest put = links.presignPut(KEY, Duration.ofMinutes(10));
    assertEquals("kl-product-images-test.s3.ap-south-1.amazonaws.com", put.url().getHost());
    assertEquals("/" + KEY, put.url().getPath());
    assertTrue(put.url().getQuery().contains("X-Amz-Expires=600"), put.url().getQuery());
    assertTrue(put.signedHeaders().containsKey("content-type"), "the phone must send the signed Content-Type");
    assertEquals(UploadLinks.CONTENT_TYPE, put.signedHeaders().get("content-type").get(0));
    assertTrue(put.httpRequest().method().name().equals("PUT"));
  }

  @Test
  void expiryIsTheRequestedDuration() {
    Instant before = Instant.now();
    var put = links.presignPut(KEY, Duration.ofSeconds(90));
    long seconds = Duration.between(before, put.expiration()).toSeconds();
    assertTrue(seconds >= 88 && seconds <= 90, "expires in " + seconds + " s");
  }

  @Test
  void getUrlIsForTheSameKey() {
    var get = links.presignGet(KEY, Duration.ofMinutes(5));
    assertEquals("/" + KEY, get.url().getPath());
    assertTrue(get.url().getQuery().contains("X-Amz-Expires=300"));
  }

  @Test
  void refusesExpiriesOutsideTheSigV4Limits() {
    assertThrows(IllegalArgumentException.class, () -> links.presignPut(KEY, Duration.ofDays(8)));
    assertThrows(IllegalArgumentException.class, () -> links.presignPut(KEY, Duration.ZERO));
  }
}
