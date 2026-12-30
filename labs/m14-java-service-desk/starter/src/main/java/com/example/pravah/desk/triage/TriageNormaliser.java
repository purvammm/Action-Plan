package com.example.pravah.desk.triage;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.TreeSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Turns a model's triage answer into the desk's {@link DeskServiceRequest}, the same way for both engines. Code does
 * what code can check: formats, closed sets and the cross-field rules of the course's ServiceRequest
 * (labs/data/pravah/schemas/service_request.py). Rules only ever raise urgency or ask for a person; they never hide
 * what the model said.
 */
public final class TriageNormaliser {

    /** The 12 intents of labs/data/pravah/schemas/intents.json, as the desk stores them. */
    public static final Set<String> CATEGORIES = Set.of("roadside_assistance", "water_ingress", "complaint",
            "billing_payment", "warranty", "manage_booking", "charging_problem", "battery_range", "software_app",
            "vehicle_fault", "book_service", "general_enquiry");
    public static final List<String> URGENCIES = List.of("low", "normal", "high", "critical");
    /** Codes whose service_needed is urgent in error-codes.jsonl: they make a request critical. */
    public static final Set<String> CRITICAL_CODES = Set.of("E-11", "E-12", "E-33", "E-34");

    private static final Pattern VEHICLE_ID = Pattern.compile("^PRV(SW|SP)\\d{2}A\\d{7}$");
    private static final Pattern CODE = Pattern.compile("^E\\s*-?\\s*(\\d{1,2})$");

    private TriageNormaliser() {
    }

    /**
     * Step 1: the desk's record for one ticket.
     *
     * <ul>
     *   <li>{@code issue_category}: the intent in lower case if it is one of {@link #CATEGORIES}; anything else
     *       becomes {@code general_enquiry} and needs a person.</li>
     *   <li>{@code error_codes}: each code through {@link #errorCode(String)}; drop nulls, keep each code once, sorted.</li>
     *   <li>{@code vehicle_id}: {@link #vehicleId(String)}, so an empty, partial or invented ID becomes null.</li>
     *   <li>{@code water_ingress}: true for the water_ingress category or when E-17 is among the codes.</li>
     *   <li>{@code urgency}: the model's urgency in lower case ({@code normal} if missing or unknown), raised to
     *       {@code high} for water ingress and to {@code critical} for any of {@link #CRITICAL_CODES}.</li>
     *   <li>{@code needs_human}: the model's flag, or true when urgency is critical or the category is
     *       roadside_assistance or complaint (a person handles those first).</li>
     * </ul>
     */
    public static DeskServiceRequest normalise(String ticketId, TriageFields f) {
        throw new UnsupportedOperationException("Step 1: normalise the model's triage into the desk's record (TriageNormaliser.normalise)");
    }

    /** {@code E17}, {@code e-17}, {@code E 17} and {@code E-7} become E-17 and E-07; anything outside E-01 to E-40 is null. */
    public static String errorCode(String raw) {
        if (raw == null) {
            return null;
        }
        Matcher m = CODE.matcher(asciiDigits(raw).strip().toUpperCase(Locale.ROOT));
        if (!m.matches()) {
            return null;
        }
        int n = Integer.parseInt(m.group(1));
        return n >= 1 && n <= 40 ? String.format(Locale.ROOT, "E-%02d", n) : null;
    }

    /**
     * A Pravah vehicle ID without spaces, hyphens or dots, in upper case, or null when the value is not one: lesson 14.3
     * saw {@code "PRV"} and {@code ""} where the ticket had no ID.
     */
    public static String vehicleId(String raw) {
        if (raw == null) {
            return null;
        }
        String id = asciiDigits(raw).replaceAll("[\\s.\\-]", "").toUpperCase(Locale.ROOT);
        return VEHICLE_ID.matcher(id).matches() ? id : null;
    }

    /** Devanagari and other Unicode digits to ASCII, so that a code or an ID typed in Hindi still matches. */
    static String asciiDigits(String s) {
        StringBuilder out = new StringBuilder(s.length());
        s.codePoints().forEach(cp -> {
            int d = Character.digit(cp, 10);
            if (Character.isDigit(cp) && d >= 0) {
                out.append((char) ('0' + d));
            } else {
                out.appendCodePoint(cp);
            }
        });
        return out.toString();
    }
}
