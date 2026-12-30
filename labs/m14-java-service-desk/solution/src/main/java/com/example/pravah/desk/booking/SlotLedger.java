package com.example.pravah.desk.booking;

import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * What the Pravah tools really returned, per adviser request: the slots find_slots offered and the bookings book_slot
 * confirmed. The approval card and the desk's reply are built from this record, not from what the model says it did.
 */
@Component
public class SlotLedger {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final Map<String, Set<String>> offered = new ConcurrentHashMap<>();
    private final Map<String, List<String>> bookings = new ConcurrentHashMap<>();

    public void offered(String requestId, Collection<String> slotIds) {
        offered.computeIfAbsent(requestId, k -> ConcurrentHashMap.newKeySet()).addAll(slotIds);
    }

    public boolean wasOffered(String requestId, String slotId) {
        return offered.getOrDefault(requestId, Set.of()).contains(slotId);
    }

    public void booked(String requestId, String bookingId) {
        List<String> list = bookings.computeIfAbsent(requestId, k -> new CopyOnWriteArrayList<>());
        if (!list.contains(bookingId)) {     // an idempotent replay returns the same booking
            list.add(bookingId);
        }
    }

    public List<String> bookings(String requestId) {
        return List.copyOf(bookings.getOrDefault(requestId, List.of()));
    }

    /** The slot ids in a find_slots result: free_slots and alternatives (lab 8's structured output). */
    public static List<String> slotIds(JsonNode findSlots) {
        List<String> ids = new ArrayList<>();
        for (String field : List.of("free_slots", "alternatives")) {
            for (JsonNode s : findSlots.path(field)) {
                if (s.hasNonNull("slot_id")) {
                    ids.add(s.get("slot_id").asString());
                }
            }
        }
        return ids;
    }

    /**
     * The JSON a Pravah MCP tool returned, whichever way it arrives: as the object itself, or as MCP content items
     * ({@code [{"type": "text", "text": "{...}"}]}), the shape Spring AI's MCP tool callbacks hand to the model.
     */
    public static JsonNode payload(String raw) {
        try {
            JsonNode node = JSON.readTree(raw);
            if (node.isArray() && !node.isEmpty() && node.get(0).hasNonNull("text")) {
                return JSON.readTree(node.get(0).get("text").asString());
            }
            if (node.isString()) {
                return JSON.readTree(node.asString());
            }
            return node;
        } catch (RuntimeException e) {
            return JSON.createObjectNode();      // an error message in prose: nothing offered, nothing booked
        }
    }
}
