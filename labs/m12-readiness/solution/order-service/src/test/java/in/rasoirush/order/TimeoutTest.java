package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowable;

import java.time.Duration;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.client.ResourceAccessException;

/** Timeouts: a dependency that stops answering must cost seconds, not a request thread for ever. */
class TimeoutTest extends OrderServiceTest {

    @Autowired
    PaySetuClient paySetu;

    @Autowired
    Pricing pricing;

    @Test
    void aHangingPaySetuFailsTheCheckoutWithinSixSeconds() {
        downstream.hangMillis = 10_000;
        long started = System.nanoTime();
        Throwable thrown = catchThrowable(() -> paySetu.collect("RR-PNQ-2027-000900", 3000, "ananya@paysetu"));
        Duration took = Duration.ofNanos(System.nanoTime() - started);
        System.out.printf(">> PaySetu hanging for 10 s: the collect failed after %d ms, %d attempts%n",
                took.toMillis(), downstream.collectRequests.get());
        assertThat(took).as("time until a hanging PaySetu fails the call (2 s read timeout, one retry)").isLessThan(Duration.ofSeconds(6));
        assertThat(thrown).as("the error a hanging PaySetu causes").isInstanceOf(ResourceAccessException.class);
    }

    @Test
    void aHangingCatalogueFailsThePricingWithinFourSeconds() {
        downstream.hangMillis = 10_000;
        long started = System.nanoTime();
        Throwable thrown = catchThrowable(() -> pricing.prices(List.of("RR-SKU-0042")));
        Duration took = Duration.ofNanos(System.nanoTime() - started);
        System.out.printf(">> catalogue-service hanging for 10 s: pricing failed after %d ms, %d attempts%n",
                took.toMillis(), downstream.catalogueRequests.get());
        assertThat(took).as("time until a hanging catalogue-service fails the call (1 s read timeout, two retries)").isLessThan(Duration.ofSeconds(4));
        assertThat(thrown).as("the error a hanging catalogue-service causes").isInstanceOf(ResourceAccessException.class);
    }
}
