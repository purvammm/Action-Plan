package com.kiranaloop.images;

import java.io.PrintStream;
import java.time.Duration;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import software.amazon.awssdk.awscore.presigner.PresignedRequest;
import software.amazon.awssdk.core.exception.SdkException;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.presigner.S3Presigner;
import software.amazon.awssdk.services.sqs.SqsClient;

/**
 * kl-images: the KiranaLoop product-image CLI for the Module 6 lab.
 *
 * <pre>
 *   kl-images presign-put --store ST-PUN-0042 --product PR-ATTA-5KG [--expires 10m]
 *   kl-images presign-get --store ST-PUN-0042 --product PR-ATTA-5KG [--expires 5m]
 *   kl-images events [--wait 20]
 * </pre>
 *
 * The bucket is kl-product-images-$KL_SUFFIX (or --bucket), the queue kl-image-events-q and the Region $AWS_REGION
 * (default ap-south-1). Credentials come from the SDK's default chain: AWS_PROFILE with `aws login`, a role on
 * AWS compute, or AWS Emulator's credential files. A presign command prints the URL alone on standard output, so
 * that URL=$(kl-images presign-put ...) works, and describes it on standard error.
 */
public final class KlImages {
  static final String QUEUE = "kl-image-events-q";
  private static final Pattern DURATION = Pattern.compile("([0-9]{1,6})([smhd])");

  private KlImages() {}

  public static void main(String[] args) {
    System.exit(run(args, System.out, System.err));
  }

  static int run(String[] args, PrintStream out, PrintStream err) {
    if (args.length == 0 || List.of("help", "-h", "--help").contains(args[0])) {
      usage(out);
      return 0;
    }
    try {
      Map<String, String> opts = options(args);
      return switch (args[0]) {
        case "presign-put" -> presign(opts, true, out, err);
        case "presign-get" -> presign(opts, false, out, err);
        case "events" -> events(opts, out);
        default -> throw new IllegalArgumentException("unknown command " + args[0] + " (try kl-images help)");
      };
    } catch (IllegalArgumentException e) {
      err.println("kl-images: " + e.getMessage());
      return 2;
    } catch (UnsupportedOperationException e) {
      err.println("kl-images: " + e.getMessage());
      return 3;
    } catch (SdkException e) {
      err.println("kl-images: the AWS call failed: " + e.getMessage());
      return 1;
    }
  }

  private static int presign(Map<String, String> opts, boolean put, PrintStream out, PrintStream err) {
    String key = ImageKeys.original(required(opts, "store"), required(opts, "product"));
    Duration expiry = duration(opts.getOrDefault("expires", put ? "10m" : "5m"));
    String bucket = bucket(opts);
    try (S3Presigner presigner = S3Presigner.builder().region(region()).build()) {
      UploadLinks links = new UploadLinks(presigner, bucket);
      PresignedRequest signed = put ? links.presignPut(key, expiry) : links.presignGet(key, expiry);
      err.printf("signed %s s3://%s/%s%s, valid %s until %s (signed headers: %s)%n",
          put ? "PUT" : "GET", bucket, key, put ? " as " + UploadLinks.CONTENT_TYPE : "", words(expiry),
          signed.expiration().truncatedTo(ChronoUnit.SECONDS), String.join(", ", signed.signedHeaders().keySet()));
      out.println(signed.url());
    }
    return 0;
  }

  private static int events(Map<String, String> opts, PrintStream out) {
    int wait = Integer.parseInt(opts.getOrDefault("wait", "20"));
    if (wait < 0 || wait > 20) {
      throw new IllegalArgumentException("--wait must be 0 to 20 seconds (the SQS long-polling maximum)");
    }
    try (SqsClient sqs = SqsClient.builder().region(region()).build()) {
      String queueUrl = sqs.getQueueUrl(r -> r.queueName(QUEUE)).queueUrl();
      out.printf("waiting up to %d s for messages on %s%n", wait, QUEUE);
      ImageEvents.Summary s = new ImageEvents(sqs, queueUrl).drain(wait, out);
      out.printf("%d event(s) handled, %d test event(s), %d message(s) kept for a retry%n",
          s.handled(), s.testEvents(), s.kept());
    }
    return 0;
  }

  private static Map<String, String> options(String[] args) {
    Map<String, String> opts = new HashMap<>();
    for (int i = 1; i < args.length; i += 2) {
      if (!args[i].startsWith("--") || i + 1 >= args.length) {
        throw new IllegalArgumentException("expected --name value pairs after the command, found " + args[i]);
      }
      opts.put(args[i].substring(2), args[i + 1]);
    }
    return opts;
  }

  private static String required(Map<String, String> opts, String name) {
    String value = opts.get(name);
    if (value == null) {
      throw new IllegalArgumentException("--" + name + " is required");
    }
    return value;
  }

  private static String bucket(Map<String, String> opts) {
    if (opts.containsKey("bucket")) {
      return opts.get("bucket");
    }
    String suffix = System.getenv("KL_SUFFIX");
    if (suffix == null || suffix.isBlank()) {
      throw new IllegalArgumentException("set KL_SUFFIX (the bucket is kl-product-images-$KL_SUFFIX) or pass --bucket");
    }
    return "kl-product-images-" + suffix;
  }

  private static Region region() {
    String name = System.getenv("AWS_REGION");
    return Region.of(name == null || name.isBlank() ? "ap-south-1" : name);
  }

  /** 90s, 10m, 1h or 7d. */
  static Duration duration(String text) {
    Matcher m = DURATION.matcher(text);
    if (!m.matches()) {
      throw new IllegalArgumentException("--expires " + text + " is not a duration such as 90s, 10m, 1h or 7d");
    }
    long n = Long.parseLong(m.group(1));
    return switch (m.group(2)) {
      case "s" -> Duration.ofSeconds(n);
      case "m" -> Duration.ofMinutes(n);
      case "h" -> Duration.ofHours(n);
      default -> Duration.ofDays(n);
    };
  }

  private static String words(Duration d) {
    long s = d.toSeconds();
    if (s % 86_400 == 0) return s / 86_400 + " d";
    if (s % 3_600 == 0) return s / 3_600 + " h";
    if (s % 60 == 0) return s / 60 + " min";
    return s + " s";
  }

  private static void usage(PrintStream out) {
    out.println("""
        kl-images: presigned URLs and S3 events for KiranaLoop product photos

          kl-images presign-put --store ST-PUN-0042 --product PR-ATTA-5KG [--expires 10m]
              a URL that uploads one JPEG to stores/<store>/products/<product>/original.jpg
          kl-images presign-get --store ST-PUN-0042 --product PR-ATTA-5KG [--expires 5m]
              a URL that downloads that photo, for the store owner's preview
          kl-images events [--wait 20]
              reads the S3 events in kl-image-events-q and deletes each one it has handled

        Bucket kl-product-images-$KL_SUFFIX (or --bucket name), Region $AWS_REGION (default ap-south-1).
        Expiry: 1s to 7d, and never longer than the credentials that sign the URL.""");
  }
}
