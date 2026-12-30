package com.example.pravah.desk.triage;

import java.util.List;

/**
 * A model's triage answer as plain values, whichever framework parsed it: Spring AI maps the reply onto
 * {@link TicketTriage}, LangChain4j onto {@link LangChain4jTriager.Reply}, and both end up here before the
 * normaliser.
 */
public record TriageFields(String intent, String urgency, List<String> errorCodes, String vehicleId,
                           boolean needsHuman) {
}
