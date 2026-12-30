package com.example.pravah.desk.booking;

import dev.langchain4j.agent.tool.P;
import dev.langchain4j.agent.tool.Tool;
import tools.jackson.databind.JsonNode;

/**
 * The LangChain4j desk's tools: the same names, parameters and descriptions as lab 8's find_slots and book_slot (the
 * definitions the Spring AI desk receives over MCP), as annotated Java methods that call the server through the
 * gateway. book_slot is {@code requiresApproval}: the AI Service suspends before it runs. One instance per adviser
 * request, because the request id, which the idempotency key is derived from, belongs to code, not to the model.
 */
public final class LangChain4jBookingTools {

    private final PravahGateway gateway;
    private final SlotLedger ledger;
    private final String requestId;

    public LangChain4jBookingTools(PravahGateway gateway, SlotLedger ledger, String requestId) {
        this.gateway = gateway;
        this.ledger = ledger;
        this.requestId = requestId;
    }

    @Tool(name = "find_slots", value = "Search free drop-off slots at one service centre. For one day, set date_from"
            + " and date_to to the same date from the calendar. Returns slot_id values to pass unchanged to book_slot,"
            + " the estimate in rupees, closed days with the reason, and alternatives when nothing is free. Read-only:"
            + " it never books.")
    public String findSlots(
            @P(name = "centre", value = "PNQ-BNR Baner, PNQ-HDP Hadapsar, BLR-HSR HSR Layout, BLR-WFD Whitefield,"
                    + " HYD-GCB Gachibowli, HYD-KDP Kondapur.") String centre,
            @P(name = "date_from", value = "First day to search, YYYY-MM-DD.") String dateFrom,
            @P(name = "date_to", value = "Last day to search, YYYY-MM-DD, at most 14 days from today.") String dateTo,
            @P(name = "service_type", value = "periodic_service, first_service, battery_health_check, monsoon_check,"
                    + " diagnostic_scan, software_update, pre_purchase_inspection, wheel_alignment, brake_service,"
                    + " warranty_inspection, body_repair or accessory_fitting.") String serviceType,
            @P(name = "time_window", value = "any, morning, afternoon or evening: morning is before 12:00, afternoon"
                    + " 12:00 to 16:30.", required = false) String timeWindow) {
        PravahGateway.ToolResult r = gateway.findSlots(centre, dateFrom, dateTo, serviceType,
                timeWindow == null || timeWindow.isBlank() ? "any" : timeWindow);
        if (!r.error()) {
            ledger.offered(requestId, SlotLedger.slotIds(SlotLedger.payload(r.text())));
        }
        return r.text();
    }

    @Tool(name = "book_slot", value = "Book one slot_id returned by find_slots for one of the customer's scooters. The"
            + " app shows the customer an approval card before anything is booked, so call this as soon as you know the"
            + " slot that matches the request, and never ask for confirmation in chat. Book only the centre, day and"
            + " time the customer asked for; offer anything else as an option instead. If the customer declines the"
            + " card, nothing is booked and you must not call it again for that request. Returns the booking_id.",
            requiresApproval = true)
    public String bookSlot(
            @P(name = "slot_id", value = "A slot_id from find_slots, unchanged, for example PNQ-BNR-20270116-0930.") String slotId,
            @P(name = "vehicle_id", value = "The vehicle_id from lookup_vehicle, for example PRVSW25A0001234.") String vehicleId,
            @P(name = "service_type", value = "The service_type used with find_slots, for example periodic_service.") String serviceType) {
        PravahGateway.ToolResult r = gateway.bookSlot(slotId, vehicleId, serviceType,
                DeskMcpTools.idempotencyKey(requestId, slotId));
        JsonNode booking = SlotLedger.payload(r.text());
        if (!r.error() && booking.hasNonNull("booking_id")) {
            ledger.booked(requestId, booking.get("booking_id").asString());
        }
        return r.text();
    }
}
