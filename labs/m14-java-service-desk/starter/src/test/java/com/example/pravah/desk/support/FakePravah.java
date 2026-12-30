package com.example.pravah.desk.support;

import com.example.pravah.desk.booking.PravahGateway;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

/**
 * A stand-in for lab 8's MCP server in unit tests: find_slots offers two Whitefield slots, book_slot answers like the
 * real server (same key and request: the first booking again, as an idempotent replay) and records every call.
 */
public final class FakePravah implements PravahGateway {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    /** What book_slot was called with: slot, vehicle and the idempotency key the desk chose. */
    public record Booked(String slotId, String vehicleId, String idempotencyKey) {
    }

    public final List<String> calls = new ArrayList<>();
    public final List<Booked> booked = new ArrayList<>();
    private final Map<String, String> byKey = new LinkedHashMap<>();

    @Override
    public ToolResult call(String tool, Map<String, Object> args) {
        calls.add(tool);
        return switch (tool) {
            case "find_slots" -> new ToolResult(false, JSON.writeValueAsString(Map.of(
                    "centre", "BLR-WFD Whitefield", "searched", args.get("date_from") + " to " + args.get("date_to"),
                    "free_slots", List.of(
                            Map.of("slot_id", "BLR-WFD-20270118-0900", "date", "2027-01-18", "day", "Monday 18 January", "time", "09:00"),
                            Map.of("slot_id", "BLR-WFD-20270118-0930", "date", "2027-01-18", "day", "Monday 18 January", "time", "09:30")),
                    "alternatives", List.of())));
            case "book_slot" -> {
                String key = String.valueOf(args.get("idempotency_key"));
                boolean replay = byKey.containsKey(key);
                String id = byKey.computeIfAbsent(key, k -> {
                    booked.add(new Booked(String.valueOf(args.get("slot_id")), String.valueOf(args.get("vehicle_id")), k));
                    return "PRV-BLR-2027-" + String.format("%06d", 2216 + booked.size());
                });
                yield new ToolResult(false, JSON.writeValueAsString(Map.of("booking_id", id, "status", "confirmed",
                        "slot_id", args.get("slot_id"), "idempotent_replay", replay)));
            }
            default -> new ToolResult(true, "{\"status\": 404, \"code\": \"unknown_operation\"}");
        };
    }
}
