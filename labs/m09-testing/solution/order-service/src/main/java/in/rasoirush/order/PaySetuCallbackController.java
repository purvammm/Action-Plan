package in.rasoirush.order;

import java.time.Instant;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import in.rasoirush.order.domain.CheckoutService;
import tools.jackson.databind.json.JsonMapper;

/** PaySetu's callback: POST /payments/paysetu/callback, signed with the shared webhook secret. */
@RestController
class PaySetuCallbackController {

    record Callback(String orderNumber, String reference, String status, Instant capturedAt) {
    }

    private final CheckoutService checkout;
    private final PaySetuProperties properties;
    private final JsonMapper json;

    PaySetuCallbackController(CheckoutService checkout, PaySetuProperties properties, JsonMapper json) {
        this.checkout = checkout;
        this.properties = properties;
        this.json = json;
    }

    @PostMapping(path = "/payments/paysetu/callback", consumes = MediaType.APPLICATION_JSON_VALUE)
    ResponseEntity<Void> callback(@RequestHeader(name = PaySetuSignatures.HEADER, required = false) String signature,
                                  @RequestBody String body) {
        // Check the signature over the exact bytes received, before trusting anything in them.
        if (!PaySetuSignatures.matches(properties.webhookSecret(), body, signature)) {
            return ResponseEntity.status(401).build();
        }
        Callback callback = json.readValue(body, Callback.class);
        switch (callback.status()) {
            case "CAPTURED" -> checkout.paymentCaptured(callback.orderNumber(), callback.capturedAt());
            case "FAILED" -> checkout.paymentFailed(callback.orderNumber());
            default -> {
                return ResponseEntity.badRequest().build();
            }
        }
        return ResponseEntity.noContent().build();
    }
}
