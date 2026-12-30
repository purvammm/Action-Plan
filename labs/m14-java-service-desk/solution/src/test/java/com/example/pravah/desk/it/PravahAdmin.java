package com.example.pravah.desk.it;

import com.example.pravah.desk.ModelClients;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.springframework.web.client.RestClient;
import tools.jackson.databind.JsonNode;

/**
 * The fake Pravah API's harness controls (admin token): reset the seeded world, and read the audit log, which records
 * every call the MCP server made for the desk. Tests count bookings from here, never from what a model said.
 */
final class PravahAdmin {

    private final RestClient api;

    PravahAdmin() {
        String url = System.getenv("PRAVAH_API_URL");
        String token = System.getenv("PRAVAH_ADMIN_TOKEN");
        if (url == null || token == null) {
            throw new IllegalStateException("PRAVAH_API_URL and PRAVAH_ADMIN_TOKEN are not set: run the tests through"
                    + " tools/desk_services.py, which starts lab 8's MCP server and the fake Pravah API (see README)");
        }
        this.api = ModelClients.restClient(Duration.ofSeconds(30)).baseUrl(url)
                .defaultHeader("Authorization", "Bearer " + token).build();
    }

    /** The seeded world again: fresh slots, and the first Bengaluru booking is PRV-BLR-2027-002217. */
    void reset() {
        api.post().uri("/v1/admin/reset").retrieve().toBodilessEntity();
    }

    List<JsonNode> audit() {
        JsonNode body = api.get().uri("/v1/admin/audit").retrieve().body(JsonNode.class);
        List<JsonNode> out = new ArrayList<>();
        (body != null && body.has("entries") ? body.get("entries") : body).forEach(out::add);
        return out;
    }

    /** Bookings the API actually wrote (not idempotent replays), in order. */
    List<String> bookingsWritten() {
        List<String> ids = new ArrayList<>();
        for (JsonNode e : audit()) {
            if (e.path("op").asString().equals("book_slot") && e.path("write").asBoolean() && e.path("ok").asBoolean()
                    && !e.path("replay").asBoolean()) {
                JsonNode effect = e.path("effect");
                ids.add(effect.isObject() ? effect.path("booking_id").asString() : effect.asString());
            }
        }
        return ids;
    }

    /** The operations in the audit log, for printing. */
    List<String> ops() {
        return audit().stream().map(e -> e.path("op").asString() + (e.path("ok").asBoolean() ? "" : "!")).toList();
    }
}
