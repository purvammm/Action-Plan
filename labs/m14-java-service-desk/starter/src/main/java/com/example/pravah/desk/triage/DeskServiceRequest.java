package com.example.pravah.desk.triage;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import java.util.List;

/**
 * What the desk stores for a ticket: a subset of the course's ServiceRequest (labs/data/pravah/schemas), with the same
 * field names and value conventions (lower-case categories, codes written E-17, null for "not given"). Both engines
 * return this type, so "the same JSON" means equal records serialised by one mapper.
 */
@JsonPropertyOrder({"ticket_id", "issue_category", "urgency", "error_codes", "vehicle_id", "water_ingress",
        "needs_human", "prompt_version"})
public record DeskServiceRequest(
        @JsonProperty("ticket_id") String ticketId,
        @JsonProperty("issue_category") String issueCategory,
        @JsonProperty("urgency") String urgency,
        @JsonProperty("error_codes") List<String> errorCodes,
        @JsonProperty("vehicle_id") String vehicleId,
        @JsonProperty("water_ingress") boolean waterIngress,
        @JsonProperty("needs_human") boolean needsHuman,
        @JsonProperty("prompt_version") String promptVersion) {
}
