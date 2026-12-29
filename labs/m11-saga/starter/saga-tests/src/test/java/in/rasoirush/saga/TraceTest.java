package in.rasoirush.saga;

import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import io.opentelemetry.sdk.trace.data.SpanData;
import org.assertj.core.api.SoftAssertions;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

/** One connected trace per order across HTTP, Kafka, the outbox relays, PaySetu's webhook and the sweeper. */
@Order(3)
@ExtendWith(RasoiRushExtension.class)
class TraceTest {

    @Test
    void eachOrderIsOneConnectedTraceAcrossTheThreeServices(RasoiRush rr) throws Exception {
        rr.quiet();
        Spans.FINISHED.clear();
        Map<String, Traces.Injected> orders = new LinkedHashMap<>();
        String[][] mix = { { "PNQ", "Ananya", "ananya@upi", "PNQ-BANER" }, { "BLR", "Rohan", "rohan@upi", "BLR-HSR" },
                { "HYD", "Meera", "late.payer@upi", "HYD-GACHI" }, { "BLR", "Rohan", "blocked.payer@upi", "BLR-HSR" },
                { "PNQ", "Ananya", "very.late.payer@upi", "PNQ-KOTHRUD" } };
        for (String[] m : mix) {
            String id = Orders.next(m[0]);
            Traces.Injected trace = Traces.newTrace();
            orders.put(id, trace);
            rr.place(id, m[1], m[2], m[3], "RR-SKU-0042", 1, trace.traceparent());
        }
        Wait.until(Duration.ofSeconds(40), () -> orders.keySet().stream().allMatch(id -> List.of("COMPLETED", "CANCELLED", "REFUNDED").contains(rr.saga(id)))
                && rr.paySetu.webhooksDue.get() == 0);
        Thread.sleep(1500);                                        // the batch span processors export every 200 ms

        Map<String, List<SpanData>> traces = Traces.byTrace(List.copyOf(Spans.FINISHED));
        SoftAssertions soft = new SoftAssertions();
        int connected = 0;
        for (var order : orders.entrySet()) {
            Traces.Verdict v = Traces.verdict(order.getValue(), traces.get(order.getValue().traceId()));
            System.out.printf(">> %s (%s): trace %s, %d spans from %s, %s%n", order.getKey(), rr.saga(order.getKey()),
                    order.getValue().traceId(), v.spans(), v.services().stream().sorted().toList(), v.connected() ? "connected" : v.orphans() + " orphan spans");
            soft.assertThat(v.connected()).as(order.getKey() + " is one connected trace").isTrue();
            soft.assertThat(v.services()).as(order.getKey() + " services").contains("order-service", "inventory-service", "payment-service");
            connected += v.connected() && v.services().size() == 3 ? 1 : 0;
        }
        Set<String> ids = orders.values().stream().map(Traces.Injected::traceId).collect(Collectors.toSet());
        long stray = Traces.stray(List.copyOf(Spans.FINISHED), ids);
        Traces.strays(List.copyOf(Spans.FINISHED), ids).forEach(s -> System.out.println(">>   outside: " + s));
        LabReport.put("trace_orders", orders.size());
        LabReport.put("trace_connected", connected);
        LabReport.put("trace_stray_spans", stray);
        System.out.printf(">> %d of %d orders are one connected trace over 3 services; %d Kafka or HTTP spans outside them%n",
                connected, orders.size(), stray);
        soft.assertThat(stray).as("Kafka and HTTP client spans that started a trace of their own").isZero();
        soft.assertAll();
    }
}
