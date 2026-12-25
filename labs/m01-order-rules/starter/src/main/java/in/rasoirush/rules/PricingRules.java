package in.rasoirush.rules;

import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Objects;
import java.util.Properties;

/**
 * Pricing settings read from configuration rather than written into the code. The GST rate is
 * an illustrative value for the course, not a statement of current tax law.
 *
 * @param gstRate     tax on the goods, as a fraction (0.05 is 5%)
 * @param deliveryFee charged on baskets below {@code freeAbove}
 * @param freeAbove   a basket of this amount or more, after the coupon, is delivered free
 */
public record PricingRules(BigDecimal gstRate, Money deliveryFee, Money freeAbove) {

    public static final String DEFAULT_RESOURCE = "/rasoi-pricing.properties";

    public PricingRules {
        Objects.requireNonNull(gstRate, "gstRate");
        Objects.requireNonNull(deliveryFee, "deliveryFee");
        Objects.requireNonNull(freeAbove, "freeAbove");
        if (gstRate.signum() < 0 || gstRate.compareTo(BigDecimal.ONE) >= 0) {
            throw new IllegalArgumentException("gst rate must be at least 0 and below 1, was " + gstRate);
        }
    }

    /** Reads rasoi.tax.gst-rate, rasoi.delivery.fee and rasoi.delivery.free-above from the classpath. */
    public static PricingRules fromClasspath(String resource) {
        Properties settings = new Properties();
        try (InputStream in = PricingRules.class.getResourceAsStream(resource)) {
            if (in == null) {
                throw new IllegalStateException(resource + " is not on the classpath");
            }
            settings.load(new InputStreamReader(in, StandardCharsets.UTF_8));
        } catch (IOException e) {
            throw new UncheckedIOException("cannot read " + resource, e);
        }
        return from(settings);
    }

    public static PricingRules from(Properties settings) {
        return new PricingRules(
                new BigDecimal(required(settings, "rasoi.tax.gst-rate")),
                Money.of(required(settings, "rasoi.delivery.fee")),
                Money.of(required(settings, "rasoi.delivery.free-above")));
    }

    private static String required(Properties settings, String key) {
        String value = settings.getProperty(key);
        if (value == null || value.isBlank()) {
            throw new IllegalStateException("missing setting " + key);
        }
        return value.strip();
    }
}
