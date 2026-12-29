package in.rasoirush.order;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.HexFormat;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import in.rasoirush.order.PaySetuApi.CollectResponse;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Signs each collect request with HMAC-SHA256, as PaySetu requires, and sends it. */
@Component
class PaySetuClient {

    record CollectRequest(String merchantId, String orderRef, long amountPaise, String upiId) {
    }

    private final PaySetuApi api;
    private final JsonMapper json;
    private final String merchantId;
    private final Mac mac;

    PaySetuClient(PaySetuApi api, JsonMapper json, PaySetuProperties properties) throws GeneralSecurityException {
        this.api = api;
        this.json = json;
        this.merchantId = properties.merchantId();
        this.mac = Mac.getInstance("HmacSHA256");                 // keyed once, reused for every request
        this.mac.init(new SecretKeySpec(properties.signingKey().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
    }

    /** Mac is not thread-safe, so collect requests are signed and sent one at a time. */
    synchronized CollectResponse collect(String orderRef, long amountPaise, String upiId) {
        String body = json.writeValueAsString(new CollectRequest(merchantId, orderRef, amountPaise, upiId));
        return api.collect(sign(body), body);
    }

    /** HMAC-SHA256 of the exact bytes sent. */
    String sign(String body) {
        return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
    }
}
