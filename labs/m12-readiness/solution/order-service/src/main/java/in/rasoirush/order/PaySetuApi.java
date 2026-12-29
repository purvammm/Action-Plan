package in.rasoirush.order;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.service.annotation.PostExchange;

/** PaySetu, the UPI provider: a collect request asks the customer's UPI app to approve a payment. */
interface PaySetuApi {

    record CollectResponse(String collectRef, String status) {
    }

    /**
     * The body is sent as the exact string that was signed. PaySetu answers a repeated
     * Idempotency-Key with the first collect, so a retry never asks the customer twice.
     */
    @PostExchange(url = "/v1/collect", contentType = MediaType.APPLICATION_JSON_VALUE)
    CollectResponse collect(@RequestHeader("Idempotency-Key") String idempotencyKey,
            @RequestHeader("X-PaySetu-Signature") String signature, @RequestBody String body);
}
