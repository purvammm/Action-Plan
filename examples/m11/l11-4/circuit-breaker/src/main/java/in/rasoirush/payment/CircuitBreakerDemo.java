package in.rasoirush.payment;

import in.rasoirush.paysetu.PaySetuStub;
import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import java.math.BigDecimal;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

@Component
class CircuitBreakerDemo implements ApplicationRunner {

    private final PaySetuClient paySetu;
    private final CircuitBreaker breaker;
    private int call;

    CircuitBreakerDemo(PaySetuClient paySetu, CircuitBreakerRegistry registry) {
        this.paySetu = paySetu;
        this.breaker = registry.circuitBreaker("paysetu");
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        var c = breaker.getCircuitBreakerConfig();
        System.out.printf("paysetu breaker: %s window of %d, at least %d calls, opens at %.0f%% failures, open for %s, %d trial calls%n",
                c.getSlidingWindowType(), c.getSlidingWindowSize(), c.getMinimumNumberOfCalls(),
                c.getFailureRateThreshold(), c.getWaitIntervalFunctionInOpenState().apply(1) + " ms",
                c.getPermittedNumberOfCallsInHalfOpenState());
        breaker.getEventPublisher().onStateTransition(e -> {
            var t = e.getStateTransition();
            String why = t.getToState() == CircuitBreaker.State.OPEN
                    ? String.format(": %d failed of %d recorded calls = %.1f%%", breaker.getMetrics().getNumberOfFailedCalls(),
                            breaker.getMetrics().getNumberOfBufferedCalls(), breaker.getMetrics().getFailureRate())
                    : "";
            System.out.println("      state " + t.getFromState() + " -> " + t.getToState() + why);
        });

        charge("ananya@upi");
        charge("rohan@upi");
        charge("meera@upi");
        charge("blocked.payer@upi");          // a business decline: ignored by the breaker
        System.out.println("-- PaySetu goes down");
        PaySetuStub.up = false;
        for (int i = 0; i < 6; i++) {
            charge("ananya@upi");
        }
        System.out.println("-- PaySetu recovers; wait 2.2 s");
        PaySetuStub.up = true;
        Thread.sleep(2200);
        for (int i = 0; i < 3; i++) {
            charge("rohan@upi");
        }
    }

    private void charge(String vpa) {
        call++;
        String orderId = String.format("RR-PNQ-2027-%06d", 200 + call);
        String result;
        try {
            result = paySetu.charge(orderId, vpa, new BigDecimal("60.00"));
        } catch (PaymentDeclinedException e) {
            result = "DECLINED (" + e.getMessage() + ")";
        }
        System.out.printf("call %2d  %-9s %-46s PaySetu requests so far: %d%n",
                call, breaker.getState(), result, PaySetuStub.requests.get());
    }
}
