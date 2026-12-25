package in.rasoirush.payment;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("paysetu")
public record PaySetuProperties(String baseUrl, String signingSecret) {
}
