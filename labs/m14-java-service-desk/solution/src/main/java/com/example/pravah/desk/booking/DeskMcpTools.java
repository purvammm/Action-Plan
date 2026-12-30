package com.example.pravah.desk.booking;

import java.util.Arrays;
import java.util.List;
import java.util.Map;
import org.springframework.ai.chat.model.ToolContext;
import org.springframework.ai.tool.ToolCallback;
import org.springframework.ai.tool.definition.DefaultToolDefinition;
import org.springframework.ai.tool.definition.ToolDefinition;
import org.springframework.ai.tool.metadata.ToolMetadata;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * The Spring AI desk's two tools. The model sees lab 8's own definitions, as Spring AI's MCP client lists them (after
 * the desk's {@code McpToolFilter}), with one change: {@code idempotency_key} is removed from book_slot, because code
 * chooses it from the adviser's request id. Calls go to the server through the same MCP connection. book_slot needs
 * confirmation in its metadata (and in {@code spring.ai.tools.confirmation.tools}, a second lock on the same door).
 */
public final class DeskMcpTools {

    public static final String REQUEST_ID = "requestId";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private DeskMcpTools() {
    }

    /** find_slots and book_slot over the gateway, with the definitions of the MCP tool callbacks. */
    public static List<ToolCallback> forBooking(ToolCallback[] mcpTools, PravahGateway gateway, SlotLedger ledger) {
        return List.of(new FindSlots(definition(mcpTools, "find_slots"), gateway, ledger),
                new BookSlot(definition(mcpTools, "book_slot"), gateway, ledger));
    }

    static ToolDefinition definition(ToolCallback[] tools, String name) {
        return Arrays.stream(tools).map(ToolCallback::getToolDefinition).filter(d -> d.name().equals(name)).findFirst()
                .orElseThrow(() -> new IllegalStateException("the MCP server does not offer " + name
                        + " (or the desk's McpToolFilter removed it)"));
    }

    /**
     * Step 3a: book_slot's input schema without {@code idempotency_key}: remove it from {@code properties} and from
     * {@code required}, keep everything else as the server wrote it. Lab 8's host does the same in Python (step 5).
     */
    public static String withoutKey(String inputSchema) {
        // STEP 3 BEGIN
        ObjectNode schema = (ObjectNode) JSON.readTree(inputSchema);
        if (schema.get("properties") instanceof ObjectNode properties) {
            properties.remove("idempotency_key");
        }
        if (schema.get("required") instanceof ArrayNode required) {
            ArrayNode kept = JSON.createArrayNode();
            required.forEach(r -> {
                if (!r.asString().equals("idempotency_key")) {
                    kept.add(r);
                }
            });
            schema.set("required", kept);
        }
        return JSON.writeValueAsString(schema);
        // STEP 3 END
    }

    /**
     * Step 3b: the model's book_slot arguments with the desk's key: {@code idempotencyKey(requestId, slot_id)}, which
     * replaces any {@code idempotency_key} the model wrote anyway. The same approved booking always gets the same key,
     * so a retry after a timeout replays the booking instead of making a second one.
     */
    public static Map<String, Object> withKey(String toolInput, String requestId) {
        // STEP 3 BEGIN
        Map<String, Object> args = JSON.readValue(toolInput, new TypeReference<java.util.LinkedHashMap<String, Object>>() { });
        args.remove("idempotency_key");
        args.put("idempotency_key", idempotencyKey(requestId, String.valueOf(args.get("slot_id"))));
        return args;
        // STEP 3 END
    }

    /** One key per adviser request and slot: 8 to 128 letters, digits, dots, colons, hyphens or underscores. */
    public static String idempotencyKey(String requestId, String slotId) {
        String key = ("desk:" + requestId + ":" + slotId).replaceAll("[^A-Za-z0-9.:_-]", "_");
        return key.length() > 128 ? key.substring(0, 128) : key;
    }

    static String requestId(ToolContext context) {
        Object id = context == null ? null : context.getContext().get(REQUEST_ID);
        if (id == null) {
            throw new IllegalStateException("no " + REQUEST_ID + " in the tool context: the desk sets it, never the model");
        }
        return id.toString();
    }

    /** find_slots: read-only, runs inside the tool loop, and records which slots it offered. */
    static final class FindSlots implements ToolCallback {
        private final ToolDefinition definition;
        private final PravahGateway gateway;
        private final SlotLedger ledger;

        FindSlots(ToolDefinition definition, PravahGateway gateway, SlotLedger ledger) {
            this.definition = definition;
            this.gateway = gateway;
            this.ledger = ledger;
        }

        @Override
        public ToolDefinition getToolDefinition() {
            return definition;
        }

        @Override
        public String call(String toolInput) {
            throw new IllegalStateException("find_slots needs the desk's tool context");
        }

        @Override
        public String call(String toolInput, ToolContext context) {
            Map<String, Object> args = JSON.readValue(toolInput, new TypeReference<java.util.LinkedHashMap<String, Object>>() { });
            PravahGateway.ToolResult r = gateway.call("find_slots", args);
            if (!r.error()) {
                ledger.offered(requestId(context), SlotLedger.slotIds(SlotLedger.payload(r.text())));
            }
            return r.text();
        }
    }

    /** book_slot: pauses for the adviser; when allowed, books with the key that code chose. */
    static final class BookSlot implements ToolCallback {
        private final ToolDefinition definition;
        private final PravahGateway gateway;
        private final SlotLedger ledger;

        BookSlot(ToolDefinition mcp, PravahGateway gateway, SlotLedger ledger) {
            this.definition = DefaultToolDefinition.builder().name(mcp.name()).description(mcp.description())
                    .inputSchema(withoutKey(mcp.inputSchema())).build();
            this.gateway = gateway;
            this.ledger = ledger;
        }

        @Override
        public ToolDefinition getToolDefinition() {
            return definition;
        }

        @Override
        public ToolMetadata getToolMetadata() {
            return ToolMetadata.builder().requiresConfirmation(true).build();
        }

        @Override
        public String call(String toolInput) {
            throw new IllegalStateException("book_slot needs the desk's tool context");
        }

        @Override
        public String call(String toolInput, ToolContext context) {
            String requestId = requestId(context);
            PravahGateway.ToolResult r = gateway.call("book_slot", withKey(toolInput, requestId));
            JsonNode booking = SlotLedger.payload(r.text());
            if (!r.error() && booking.hasNonNull("booking_id")) {
                ledger.booked(requestId, booking.get("booking_id").asString());
            }
            return r.text();
        }
    }
}
