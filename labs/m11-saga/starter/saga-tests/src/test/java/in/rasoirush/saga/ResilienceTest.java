package in.rasoirush.saga;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;

import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

/** Resilience4j around the PaySetu call: what it retries, and the breaker that gives PaySetu a rest. */
@Order(2)
@ExtendWith(RasoiRushExtension.class)
class ResilienceTest {

    @Test
    void aDeclineIsNeverRetried(RasoiRush rr) {
        int before = rr.paySetu.declines.get();
        int requestsBefore = rr.paySetu.chargeRequests.get();
        String declined = Orders.next("BLR");
        rr.place(declined, "Rohan", "blocked.payer@upi", "BLR-HSR", "RR-SKU-0042", 1, null);
        Wait.until(Duration.ofSeconds(20), () -> "CANCELLED".equals(rr.saga(declined)));

        int requests = rr.paySetu.chargeRequests.get() - requestsBefore;
        LabReport.put("decline_requests", requests);
        System.out.printf(">> declined payment for %s: %d request(s) to PaySetu, saga %s%n", declined, requests, rr.saga(declined));
        assertThat(rr.paySetu.declines.get() - before).isGreaterThanOrEqualTo(1);
        assertThat(requests).as("PaySetu requests for one declined payment").isEqualTo(1);
    }

    @Test
    void theBreakerOpensDuringAPaySetuOutageAndClosesAfterIt(RasoiRush rr) {
        CircuitBreaker breaker = rr.payment.getBean(CircuitBreakerRegistry.class).circuitBreaker("paysetu");
        int unavailableBefore = rr.paySetu.unavailableAnswers.get();
        List<String> during = new ArrayList<>();
        List<CircuitBreaker.State> states = new ArrayList<>();
        breaker.getEventPublisher().onStateTransition(e -> states.add(e.getStateTransition().getToState()));
        rr.paySetu.outage(true);
        try {
            for (int i = 0; i < 8; i++) {
                String id = Orders.next("PNQ");
                during.add(id);
                rr.place(id, "Ananya", "ananya@upi", "PNQ-BANER", "RR-SKU-0042", 1, null);
            }
            Wait.until(Duration.ofSeconds(40), () -> during.stream().allMatch(id -> "CANCELLED".equals(rr.saga(id))));
        } finally {
            rr.paySetu.outage(false);
        }
        int answered503 = rr.paySetu.unavailableAnswers.get() - unavailableBefore;
        Wait.until(Duration.ofSeconds(5), () -> breaker.getState() != CircuitBreaker.State.OPEN);
        String after = Orders.next("PNQ"), after2 = Orders.next("PNQ");
        rr.place(after, "Ananya", "ananya@upi", "PNQ-BANER", "RR-SKU-0042", 1, null);
        rr.place(after2, "Ananya", "ananya@upi", "PNQ-BANER", "RR-SKU-0042", 1, null);
        Wait.until(Duration.ofSeconds(20), () -> "COMPLETED".equals(rr.saga(after)) && "COMPLETED".equals(rr.saga(after2)));

        LabReport.put("outage_orders", during.size());
        LabReport.put("outage_paysetu_requests", answered503);
        LabReport.put("breaker_states", states.toString().replace(",", ""));
        System.out.printf(">> PaySetu outage: %d orders, %d requests reached PaySetu (8 x 3 without a breaker), breaker %s%n",
                during.size(), answered503, states);
        SoftAssertions soft = new SoftAssertions();
        soft.assertThat(states).as("breaker transitions").contains(CircuitBreaker.State.OPEN);
        soft.assertThat(answered503).as("requests that reached PaySetu while it was down").isLessThan(during.size() * 3);
        soft.assertThat(during).as("orders during the outage").allMatch(id -> "CANCELLED".equals(rr.saga(id)));
        soft.assertThat(during).as("their stock released").allMatch(id -> SagaTest.reservation(rr, id).equals("RELEASED"));
        soft.assertThat(rr.saga(after)).as("an order after the outage").isEqualTo("COMPLETED");
        soft.assertAll();
    }
}
