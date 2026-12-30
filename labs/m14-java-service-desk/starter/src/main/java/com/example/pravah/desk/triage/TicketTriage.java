package com.example.pravah.desk.triage;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;
import java.util.List;
import java.util.Optional;

/**
 * What the model returns for a ticket under prompt desk-triage.v1: the record of lessons 14.1 and 14.4. Spring AI turns
 * it into the JSON Schema in prompts/desk-triage.v1.schema.json (every component required, {@code Optional<String>}
 * as string or null), and TriageContractTest fails if the record and the file drift apart.
 */
public record TicketTriage(
        @JsonPropertyDescription("the customer's main request; follow the precedence rule") Intent intent,
        Urgency urgency,
        @JsonPropertyDescription("dashboard codes written as E-01 to E-40; empty if none") List<String> errorCodes,
        @JsonPropertyDescription("vehicle ID such as PRVSW25A0001234; null if the ticket has none") Optional<String> vehicleId,
        @JsonPropertyDescription("true if an adviser must call or decide") boolean needsHuman) {

    public enum Intent {
        ROADSIDE_ASSISTANCE, WATER_INGRESS, COMPLAINT, BILLING_PAYMENT, WARRANTY, MANAGE_BOOKING,
        CHARGING_PROBLEM, BATTERY_RANGE, SOFTWARE_APP, VEHICLE_FAULT, BOOK_SERVICE, GENERAL_ENQUIRY
    }

    public enum Urgency { LOW, NORMAL, HIGH, CRITICAL }

    /** The framework-neutral fields the normaliser works on. */
    public TriageFields fields() {
        return new TriageFields(intent == null ? null : intent.name(), urgency == null ? null : urgency.name(),
                errorCodes, vehicleId == null ? null : vehicleId.orElse(null), needsHuman);
    }
}
