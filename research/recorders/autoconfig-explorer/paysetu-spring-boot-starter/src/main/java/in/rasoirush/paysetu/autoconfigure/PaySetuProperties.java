package in.rasoirush.paysetu.autoconfigure;

import java.net.URI;
import java.time.Duration;

import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Settings under rasoi.paysetu.*.
 *
 * @param enabled whether the starter configures a client at all
 * @param baseUrl PaySetu's API root; no client is created without it
 * @param merchantId the merchant ID PaySetu issued to Rasoi Rush
 * @param timeout how long to wait for PaySetu before giving up
 */
@ConfigurationProperties("rasoi.paysetu")
public record PaySetuProperties(
        @DefaultValue("true") boolean enabled,
        @Nullable URI baseUrl,
        @Nullable String merchantId,
        @DefaultValue("3s") Duration timeout) {
}
