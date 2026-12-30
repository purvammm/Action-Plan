package com.example.pravah.desk.booking;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What the adviser sees before a booking runs. Code builds it from the paused tool call's arguments and from what
 * find_slots really returned for this request; nothing on the card is the model's prose.
 *
 * @param callId  the tool call it decides
 * @param offered whether find_slots returned this slot for this request; the desk refuses to book a slot it never
 *                offered, whatever the adviser clicks
 */
public record BookingCard(@JsonProperty("call_id") String callId, @JsonProperty("slot_id") String slotId,
                          String centre, @JsonProperty("centre_name") String centreName, String date, String day,
                          String time, @JsonProperty("vehicle_id") String vehicleId,
                          @JsonProperty("service_type") String serviceType, boolean offered, String summary) {

    public static final Map<String, String> CENTRES = Map.of("PNQ-BNR", "Baner", "PNQ-HDP", "Hadapsar",
            "BLR-HSR", "HSR Layout", "BLR-WFD", "Whitefield", "HYD-GCB", "Gachibowli", "HYD-KDP", "Kondapur");
    private static final Pattern SLOT = Pattern.compile("^([A-Z]{3}-[A-Z]{3})-(\\d{8})-(\\d{2})(\\d{2})$");
    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("EEEE d MMMM yyyy", Locale.UK);

    /** A card for one book_slot call; slot ids look like BLR-WFD-20270118-0900. */
    public static BookingCard of(String callId, String slotId, String vehicleId, String serviceType, boolean offered) {
        Matcher m = SLOT.matcher(slotId == null ? "" : slotId);
        if (!m.matches() || !CENTRES.containsKey(m.group(1))) {
            return new BookingCard(callId, slotId, null, null, null, null, null, vehicleId, serviceType, false,
                    "Not bookable: " + slotId + " is not a slot id that find_slots returns");
        }
        LocalDate date = LocalDate.parse(m.group(2), DateTimeFormatter.BASIC_ISO_DATE);
        String time = m.group(3) + ":" + m.group(4);
        String service = serviceType == null ? "periodic_service" : serviceType;
        String summary = "Book " + vehicleId + " at " + CENTRES.get(m.group(1)) + " (" + m.group(1) + ") on "
                + DAY.format(date) + " at " + time + ", " + service.replace('_', ' ')
                + (offered ? "" : ". Warning: find_slots did not offer this slot");
        return new BookingCard(callId, slotId, m.group(1), CENTRES.get(m.group(1)), date.toString(), DAY.format(date),
                time, vehicleId, service, offered, summary);
    }
}
