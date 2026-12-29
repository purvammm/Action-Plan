package in.rasoirush.order;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * The IPL-night checkout bug, forced: PaySetu answers after 200 ms, so twenty collects that wait
 * for each other need four seconds, and twenty that run side by side need a little over 200 ms.
 */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.NONE)
@Import(TestcontainersConfiguration.class)
class PaySetuClientTest {

    static final Downstream paySetu = CheckoutApiTest.start();

    @Autowired
    PaySetuClient client;

    @DynamicPropertySource
    static void paySetuUrl(DynamicPropertyRegistry registry) {
        registry.add("spring.http.serviceclient.paysetu.base-url", paySetu::url);
        registry.add("paysetu.signing-key", () -> Downstream.KEY);
    }

    @AfterAll
    static void stop() {
        paySetu.close();
    }

    @Test
    void twentyCollectsRunInParallel() throws Exception {
        paySetu.latencyMillis = 200;
        paySetu.maxInFlight.set(0);
        long started = System.nanoTime();
        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<?>> calls = new ArrayList<>();
            for (int i = 0; i < 20; i++) {
                String orderRef = "RR-PNQ-2027-%06d".formatted(500 + i);
                calls.add(pool.submit(() -> client.collect(orderRef, 3000, "ananya@paysetu")));
            }
            for (Future<?> call : calls) {
                call.get();
            }
        }
        Duration took = Duration.ofNanos(System.nanoTime() - started);
        System.out.printf(">> 20 collects at 200 ms each took %d ms, at most %d at PaySetu at once%n",
                took.toMillis(), paySetu.maxInFlight.get());
        assertThat(paySetu.badSignatures).hasValue(0);
        assertThat(paySetu.maxInFlight.get()).as("collects in flight at PaySetu at the same time").isGreaterThanOrEqualTo(10);
        assertThat(took).as("20 collects of 200 ms each").isLessThan(Duration.ofMillis(1500));
    }

    /** Sixteen threads sign at once; a shared Mac without a lock corrupts its state and the result. */
    @Test
    void signaturesStayCorrectWhenManyThreadsSign() throws Exception {
        AtomicInteger wrong = new AtomicInteger();
        CountDownLatch start = new CountDownLatch(1);
        try (ExecutorService pool = Executors.newFixedThreadPool(16)) {
            for (int t = 0; t < 16; t++) {
                int thread = t;
                pool.submit(() -> {
                    start.await();
                    for (int i = 0; i < 5_000; i++) {
                        String body = "{\"orderRef\":\"RR-PNQ-2027-%06d\",\"amountPaise\":%d}".formatted(thread * 5_000 + i, i);
                        if (!client.sign(body).equals(Downstream.hmac(body.getBytes(StandardCharsets.UTF_8)))) {
                            wrong.incrementAndGet();
                        }
                    }
                    return null;
                });
            }
            start.countDown();
        }
        System.out.printf(">> 80000 signatures from 16 threads at once: %d wrong%n", wrong.get());
        assertThat(wrong).as("wrong signatures out of 80,000").hasValue(0);
    }
}
