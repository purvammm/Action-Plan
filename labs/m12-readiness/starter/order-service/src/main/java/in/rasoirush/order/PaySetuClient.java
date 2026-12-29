package in.rasoirush.order;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.HexFormat;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import in.rasoirush.order.PaySetuApi.CollectResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Signs each collect request with HMAC-SHA256, as PaySetu requires, and sends it. */
@Component
class PaySetuClient {

    private static final Logger log = LoggerFactory.getLogger(PaySetuClient.class);

    record CollectRequest(String merchantId, String orderRef, long amountPaise, String upiId) {
    }

    private final PaySetuApi api;
    private final JsonMapper json;
    private final String merchantId;
    private final SecretKeySpec key;

    PaySetuClient(PaySetuApi api, JsonMapper json, PaySetuProperties properties) {
        this.api = api;
        this.json = json;
        this.merchantId = properties.merchantId();
        this.key = new SecretKeySpec(properties.signingKey().getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    }

    /** PaySetu has been flaky this week: try again up to three times. */
    @Retryable(maxRetries = 3)
    CollectResponse collect(String orderRef, long amountPaise, String upiId) {
        String body = json.writeValueAsString(new CollectRequest(merchantId, orderRef, amountPaise, upiId));
        log.info("PaySetu collect for {}: {}", orderRef, body);
        return api.collect(sign(body), body);
    }

    /** HMAC-SHA256 of the exact bytes sent. A Mac is not thread-safe, so every call creates its own. */
    String sign(String body) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(key);
            return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("HmacSHA256 is not available", e);
        }
    }
}
