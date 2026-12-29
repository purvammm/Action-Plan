package in.rasoirush.order;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** PaySetu's sandbox: where to call it, the secret our requests are signed with, the one its callbacks are. */
@ConfigurationProperties("paysetu")
record PaySetuProperties(String baseUrl, String signingSecret, String webhookSecret) {
}
