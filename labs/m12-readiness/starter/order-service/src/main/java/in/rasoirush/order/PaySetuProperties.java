package in.rasoirush.order;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** paysetu.merchant-id and paysetu.signing-key (the HMAC key PaySetu issued to Rasoi Rush). */
@ConfigurationProperties("paysetu")
record PaySetuProperties(String merchantId, String signingKey) {
}
