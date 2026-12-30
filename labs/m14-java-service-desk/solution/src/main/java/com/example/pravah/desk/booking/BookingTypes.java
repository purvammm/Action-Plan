package com.example.pravah.desk.booking;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

/** The booking conversation's messages between the adviser's screen and the desk. */
public final class BookingTypes {

    private BookingTypes() {
    }

    /**
     * An adviser's request. The request id comes from the desk's front end (one per request, reused on every retry):
     * the idempotency keys of the bookings are derived from it, so a retried request can never book twice.
     */
    public record BookingRequest(@JsonProperty("adviser_id") String adviserId,
                                 @JsonProperty("request_id") String requestId, String message) {
    }

    /** The adviser's click on the approval card. This, and nothing the model writes, decides a booking. */
    public record AdviserDecision(@JsonProperty("adviser_id") String adviserId, boolean allow, String reason) {

        public static AdviserDecision allow(String adviserId) {
            return new AdviserDecision(adviserId, true, null);
        }

        public static AdviserDecision deny(String adviserId, String reason) {
            return new AdviserDecision(adviserId, false, reason);
        }
    }

    /**
     * Where the conversation stands: {@code awaiting_approval} with the cards to show, or {@code answered} with the
     * model's last words and the bookings the Pravah API confirmed for this request (from the tool results, not the
     * model's text).
     */
    public record BookingTurn(String engine, String status, @JsonProperty("approval_id") String approvalId,
                              List<BookingCard> cards, String answer, List<String> bookings) {

        public static BookingTurn awaiting(String engine, String approvalId, List<BookingCard> cards, List<String> bookings) {
            return new BookingTurn(engine, "awaiting_approval", approvalId, cards, null, bookings);
        }

        public static BookingTurn answered(String engine, String answer, List<String> bookings) {
            return new BookingTurn(engine, "answered", null, List.of(), answer, bookings);
        }
    }
}
