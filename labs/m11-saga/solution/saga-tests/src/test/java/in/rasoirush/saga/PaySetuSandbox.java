package in.rasoirush.saga;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.any;
import static com.github.tomakehurst.wiremock.client.WireMock.urlPathMatching;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.client.ResponseDefinitionBuilder;
import com.github.tomakehurst.wiremock.extension.ResponseDefinitionTransformerV2;
import com.github.tomakehurst.wiremock.http.Request;
import com.github.tomakehurst.wiremock.http.ResponseDefinition;
import com.github.tomakehurst.wiremock.stubbing.ServeEvent;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * PaySetu's sandbox: a WireMock server with one extension that behaves like the UPI provider. It
 * deduplicates by Idempotency-Key, scripts answers by payer VPA, sends late webhooks, and keeps a journal
 * of the money it moved, which the tests compare with the saga's view.
 *
 *   slow.payer@upi       debits at once but answers after 1.5 s, longer than payment-service's 1 s timeout
 *   late.payer@upi       202 PENDING (a UPI collect request); captures 1 s later and calls the webhook
 *   very.late.payer@upi  the same after 6 s, past the saga's payment deadline; the webhook comes twice
 *   blocked.payer@upi    402 declined
 *   anyone else          201 CAPTURED at once
 */
final class PaySetuSandbox implements ResponseDefinitionTransformerV2, AutoCloseable {

    record Answer(String status, String chargeId) {}

    private final JsonMapper json = JsonMapper.builder().build();
    private final WireMockServer server;
    private final HttpClient http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
    private final ScheduledExecutorService webhooks = Executors.newScheduledThreadPool(2);
    private final Map<String, Answer> byKey = new ConcurrentHashMap<>();
    private final AtomicInteger charges = new AtomicInteger();
    private volatile String webhookUrl;
    private volatile boolean outage;

    final Map<String, List<String>> debits = new ConcurrentHashMap<>();   // order ID -> charge IDs debited
    final Map<String, List<String>> refunds = new ConcurrentHashMap<>();  // order ID -> refund IDs
    final AtomicInteger chargeRequests = new AtomicInteger();
    final AtomicInteger slowAnswers = new AtomicInteger();
    final AtomicInteger pendingAnswers = new AtomicInteger();
    final AtomicInteger declines = new AtomicInteger();
    final AtomicInteger webhookCalls = new AtomicInteger();
    final AtomicInteger unavailableAnswers = new AtomicInteger();
    final AtomicInteger webhooksDue = new AtomicInteger();             // captured late, webhook not acknowledged yet

    PaySetuSandbox() {
        server = new WireMockServer(options().dynamicPort().http2PlainDisabled(true).extensions(this)
                .containerThreads(60).jettyAcceptors(2));
        server.start();
        server.stubFor(any(urlPathMatching("/paysetu/.*")).willReturn(aResponse().withTransformers(getName())));
    }

    String baseUrl() {
        return "http://localhost:" + server.port();
    }

    void webhookTo(String url) {
        this.webhookUrl = url;
    }

    /** While true, PaySetu answers 503 to everything and moves no money. */
    void outage(boolean down) {
        this.outage = down;
    }

    int debitsFor(String orderId) {
        return debits.getOrDefault(orderId, List.of()).size();
    }

    int refundsFor(String orderId) {
        return refunds.getOrDefault(orderId, List.of()).size();
    }

    @Override
    public String getName() {
        return "paysetu";
    }

    @Override
    public boolean applyGlobally() {
        return false;
    }

    @Override
    public ResponseDefinition transform(ServeEvent event) {
        Request request = event.getRequest();
        String path = URI.create(request.getUrl()).getPath();
        if (outage) {
            unavailableAnswers.incrementAndGet();
            return answer(503, "{\"status\":\"UNAVAILABLE\"}", 0);
        }
        if (request.getMethod().getName().equals("GET") && path.startsWith("/paysetu/v1/charges/")) {
            Answer known = byKey.get(path.substring("/paysetu/v1/charges/".length()));
            return known == null ? answer(404, "{\"status\":\"UNKNOWN\"}", 0) : answer(200, body(known), 0);
        }
        String key = request.getHeader("Idempotency-Key");
        JsonNode body = json.readTree(request.getBodyAsString());
        String orderId = body.get("orderId").asString();
        if (path.equals("/paysetu/v1/refunds")) {
            Answer refund = byKey.computeIfAbsent(key, k -> {
                String id = "PSU-R-" + charges.incrementAndGet();
                refunds.computeIfAbsent(orderId, o -> new CopyOnWriteArrayList<>()).add(id);
                return new Answer("REFUNDED", id);
            });
            return answer(201, body(refund), 0);
        }
        chargeRequests.incrementAndGet();
        if (key != null && byKey.containsKey(key)) {
            Answer known = byKey.get(key);                            // a retry: the stored answer, at once
            return answer(status(known), body(known), 0);
        }
        String vpa = body.get("vpa").asString();
        String chargeId = "PSU-" + charges.incrementAndGet();
        Answer answer = switch (vpa) {
            case "blocked.payer@upi" -> new Answer("DECLINED", null);
            case "late.payer@upi", "very.late.payer@upi" -> new Answer("PENDING", chargeId);
            default -> new Answer("CAPTURED", chargeId);
        };
        if (key != null) {
            byKey.put(key, answer);
        }
        switch (answer.status()) {
            case "DECLINED" -> declines.incrementAndGet();
            case "PENDING" -> {
                pendingAnswers.incrementAndGet();
                boolean veryLate = vpa.startsWith("very");
                webhooksDue.incrementAndGet();
                webhooks.schedule(() -> captureLate(key, orderId, chargeId, veryLate ? 2 : 1), veryLate ? 6000 : 1000, TimeUnit.MILLISECONDS);
            }
            default -> debit(orderId, chargeId);
        }
        int delay = vpa.equals("slow.payer@upi") ? 1500 : 0;
        if (delay > 0) {
            slowAnswers.incrementAndGet();
        }
        return answer(status(answer), body(answer), delay);
    }

    private void captureLate(String key, String orderId, String chargeId, int times) {
        if (key != null) {
            byKey.put(key, new Answer("CAPTURED", chargeId));
        }
        debit(orderId, chargeId);
        for (int i = 0; i < times; i++) {                             // a provider may call the webhook twice
            send(orderId, chargeId);
        }
        webhooksDue.decrementAndGet();
    }

    private void send(String orderId, String chargeId) {
        for (int attempt = 0; attempt < 10; attempt++) {
            try {
                webhookCalls.incrementAndGet();
                int status = http.send(HttpRequest.newBuilder(URI.create(webhookUrl)).timeout(Duration.ofSeconds(5))
                        .header("Content-Type", "application/json")
                        .POST(HttpRequest.BodyPublishers.ofString("{\"orderId\":\"" + orderId + "\",\"chargeId\":\"" + chargeId
                                + "\",\"status\":\"CAPTURED\"}")).build(), HttpResponse.BodyHandlers.discarding()).statusCode();
                if (status == 200) {
                    return;
                }
            } catch (Exception e) {
                // retry: PaySetu redelivers webhooks until they are acknowledged
            }
            sleep(500);
        }
    }

    private void debit(String orderId, String chargeId) {
        debits.computeIfAbsent(orderId, o -> new CopyOnWriteArrayList<>()).add(chargeId);
    }

    private static int status(Answer answer) {
        return switch (answer.status()) {
            case "DECLINED" -> 402;
            case "PENDING" -> 202;
            default -> 201;
        };
    }

    private String body(Answer answer) {
        return answer.chargeId() == null ? "{\"status\":\"" + answer.status() + "\"}"
                : "{\"status\":\"" + answer.status() + "\",\"chargeId\":\"" + answer.chargeId() + "\"}";
    }

    private static ResponseDefinition answer(int status, String body, int delayMillis) {
        var response = ResponseDefinitionBuilder.responseDefinition().withStatus(status)
                .withHeader("Content-Type", "application/json").withBody(body);
        if (delayMillis > 0) {
            response = response.withFixedDelay(delayMillis);
        }
        return response.build();
    }

    private static void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    @Override
    public void close() {
        webhooks.shutdownNow();
        server.stop();
    }
}
