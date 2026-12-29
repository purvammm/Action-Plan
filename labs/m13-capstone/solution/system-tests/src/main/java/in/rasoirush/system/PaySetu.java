package in.rasoirush.system;

import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import tools.jackson.databind.JsonNode;

/**
 * PaySetu's side of the story, from the stub's request journal: what was actually charged. This is
 * the independent witness for "no double charge", the way a merchant reconciles against the PSP's statement.
 */
public final class PaySetu {

    /** Per order: the charge calls PaySetu received and the distinct Idempotency-Keys they carried. */
    public record Charges(Map<String, Integer> calls, Map<String, Set<String>> keys) {
        public int calls(String orderId) {
            return calls.getOrDefault(orderId, 0);
        }

        /** Distinct keys = distinct charges: PaySetu deduplicates calls that repeat a key. */
        public int charges(String orderId) {
            return keys.getOrDefault(orderId, Set.of()).size();
        }

        public long doubleCharged() {
            return keys.values().stream().filter(k -> k.size() > 1).count();
        }
    }

    private PaySetu() {
    }

    public static Charges charges() {
        var found = Http.post(Env.url("paysetu") + "/__admin/requests/find", """
                {"method": "POST", "url": "/paysetu/v1/charges"}""");
        Map<String, Integer> calls = new HashMap<>();
        Map<String, Set<String>> keys = new HashMap<>();
        for (JsonNode request : found.json().path("requests")) {
            String orderId = Http.JSON.readTree(request.path("body").asString()).path("orderId").asString();
            String key = request.path("headers").path("Idempotency-Key").asString();
            calls.merge(orderId, 1, Integer::sum);
            keys.computeIfAbsent(orderId, o -> new HashSet<>()).add(key);
        }
        return new Charges(calls, keys);
    }

    public static void resetScenarios() {
        Http.post(Env.url("paysetu") + "/__admin/scenarios/reset", "");
    }
}
