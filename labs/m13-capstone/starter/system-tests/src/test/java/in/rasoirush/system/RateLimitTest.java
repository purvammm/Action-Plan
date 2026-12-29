package in.rasoirush.system;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;

/** Ten orders a minute per customer, counted in Valkey so that every gateway instance agrees (step 3). */
@Order(3)
class RateLimitTest {

    @Test
    void theEleventhOrderInAMinuteIsRefused() {
        Checks.assumeRoutes("rate limit");
        String run = UUID.randomUUID().toString().substring(0, 6);
        String ananya = "ananya-rl-" + run;
        List<Integer> statuses = new ArrayList<>();
        String remaining = null;
        for (int i = 1; i <= 11; i++) {
            var response = Http.placeOrder("rl-" + run + "-" + i, ananya, "PNQ-KOTHRUD", "RR-SKU-0042", 1, "ananya@upi");
            statuses.add(response.status());
            remaining = response.header("X-RateLimit-Remaining");
        }
        int other = Http.placeOrder("rl-" + run + "-rohan", "rohan-rl-" + run, "PNQ-KOTHRUD", "RR-SKU-0042", 1, "rohan@upi").status();
        int anonymous = Http.post(Env.url("gateway") + "/api/orders", "{}", "Idempotency-Key", "rl-" + run + "-anonymous").status();
        long accepted = statuses.subList(0, 10).stream().filter(s -> s == 201).count();
        boolean ok = accepted == 10 && statuses.get(10) == 429 && "0".equals(remaining) && other == 201 && anonymous == 403;
        if (ok) {
            Report.pass("rate limit: 10 orders a minute per customer, buckets in Valkey: Ananya's 11th order got 429 "
                    + "(X-RateLimit-Remaining: 0), another customer got 201, an order without X-Customer-Id got 403");
        } else {
            Report.fail("rate limit (step 3): Ananya's 11 orders got %s (X-RateLimit-Remaining: %s), another customer %d, no customer %d"
                    .formatted(statuses, remaining, other, anonymous));
        }
        assertThat(ok).isTrue();
    }
}
