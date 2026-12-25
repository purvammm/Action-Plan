package in.rasoirush.checkout.payment;

import in.rasoirush.checkout.timing.Timed;

import java.math.BigDecimal;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** For development: every collect request is paid at once, with a predictable reference. */
@Component
@Profile("dev")   // STEP 3: only when the dev profile is active
class FakePaySetuClient implements PaySetuClient {

    @Timed
    @Override
    public String collect(String orderId, BigDecimal amount) {
        return "FAKE-" + orderId.substring(orderId.lastIndexOf('-') + 1);
    }
}
