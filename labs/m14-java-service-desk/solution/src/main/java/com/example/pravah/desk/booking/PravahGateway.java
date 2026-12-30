package com.example.pravah.desk.booking;

import io.modelcontextprotocol.client.McpSyncClient;
import io.modelcontextprotocol.spec.McpSchema;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Lab 8's Pravah tools, called on its MCP server through the connection that Spring AI's MCP client starter opened.
 * Both desks book through it, so both get the same JSON back, errors included: {@code {"status": 409, "code":
 * "slot_full", "hint": ...}} is a result the model can act on, not an exception.
 */
@FunctionalInterface
public interface PravahGateway {

    /** A tool's answer: the JSON text the server returned, and whether it is an error result. */
    record ToolResult(boolean error, String text) {
    }

    ToolResult call(String tool, Map<String, Object> arguments);

    default ToolResult findSlots(String centre, String dateFrom, String dateTo, String serviceType, String timeWindow) {
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("centre", centre);
        args.put("date_from", dateFrom);
        args.put("date_to", dateTo);
        args.put("service_type", serviceType);
        args.put("time_window", timeWindow);
        return call("find_slots", args);
    }

    /** Books one slot; the desk chooses the key and reuses it on every retry of the same approved booking. */
    default ToolResult bookSlot(String slotId, String vehicleId, String serviceType, String idempotencyKey) {
        Map<String, Object> args = new LinkedHashMap<>();
        args.put("slot_id", slotId);
        args.put("vehicle_id", vehicleId);
        args.put("service_type", serviceType);
        args.put("idempotency_key", idempotencyKey);
        return call("book_slot", args);
    }

    /** The gateway over an MCP client connection to lab 8's server. */
    static PravahGateway over(McpSyncClient client) {
        return (tool, arguments) -> {
            McpSchema.CallToolResult r = client.callTool(new McpSchema.CallToolRequest(tool, arguments));
            String text = r.content().stream()
                    .filter(c -> c instanceof McpSchema.TextContent)
                    .map(c -> ((McpSchema.TextContent) c).text())
                    .collect(Collectors.joining("\n"));
            return new ToolResult(Boolean.TRUE.equals(r.isError()), text);
        };
    }
}
