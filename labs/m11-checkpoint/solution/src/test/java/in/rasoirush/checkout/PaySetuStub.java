package in.rasoirush.checkout;

import static com.github.tomakehurst.wiremock.client.WireMock.aResponse;
import static com.github.tomakehurst.wiremock.client.WireMock.post;
import static com.github.tomakehurst.wiremock.core.WireMockConfiguration.options;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

import com.github.tomakehurst.wiremock.WireMockServer;
import com.github.tomakehurst.wiremock.client.ResponseDefinitionBuilder;
import com.github.tomakehurst.wiremock.extension.ResponseDefinitionTransformerV2;
import com.github.tomakehurst.wiremock.http.ResponseDefinition;
import com.github.tomakehurst.wiremock.stubbing.ServeEvent;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * PaySetu's sandbox, one per test JVM. It deduplicates by Idempotency-Key and records every debit.
 * slow.payer@upi: debited at once, answered after 1.5 s (longer than the 1 s timeout); blocked.payer@upi: 402.
 */
final class PaySetuStub implements ResponseDefinitionTransformerV2 {

    static final PaySetuStub INSTANCE = new PaySetuStub();

    private final JsonMapper json = JsonMapper.builder().build();
    private final Map<String, String> byKey = new ConcurrentHashMap<>();
    private final Map<String, List<String>> debits = new ConcurrentHashMap<>();
    private final WireMockServer server;

    private PaySetuStub() {
        server = new WireMockServer(options().dynamicPort().http2PlainDisabled(true).extensions(this));
        server.start();
        server.stubFor(post("/paysetu/v1/charges").willReturn(aResponse().withTransformers(getName())));
    }

    String baseUrl() {
        return "http://localhost:" + server.port();
    }

    int debits(String orderId) {
        return debits.getOrDefault(orderId, List.of()).size();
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
        String key = event.getRequest().getHeader("Idempotency-Key");
        JsonNode body = json.readTree(event.getRequest().getBodyAsString());
        String orderId = body.get("orderId").asString();
        String vpa = body.get("vpa").asString();
        if (key != null && byKey.containsKey(key)) {
            return answer(byKey.get(key), 0);                          // a retry: the stored answer, at once
        }
        String status = vpa.equals("blocked.payer@upi") ? "DECLINED" : "CAPTURED";
        if (status.equals("CAPTURED")) {
            debits.computeIfAbsent(orderId, o -> new CopyOnWriteArrayList<>()).add("PSU-" + System.nanoTime());
        }
        if (key != null) {
            byKey.put(key, status);
        }
        return answer(status, vpa.equals("slow.payer@upi") ? 1500 : 0);
    }

    private static ResponseDefinition answer(String status, int delay) {
        var response = ResponseDefinitionBuilder.responseDefinition().withStatus(status.equals("DECLINED") ? 402 : 201)
                .withHeader("Content-Type", "application/json").withBody("{\"status\":\"" + status + "\"}");
        return (delay > 0 ? response.withFixedDelay(delay) : response).build();
    }
}
