package com.example.pravah.desk.booking;

import com.example.pravah.desk.booking.BookingTypes.AdviserDecision;
import com.example.pravah.desk.booking.BookingTypes.BookingRequest;
import com.example.pravah.desk.booking.BookingTypes.BookingTurn;

/** A booking assistant that pauses before every booking until the adviser decides on the desk's screen. */
public interface BookingDesk {

    /** "spring-ai" or "langchain4j". */
    String engine();

    /** Runs the model and its read-only tools until it answers or asks to book; then it waits for {@link #decide}. */
    BookingTurn request(BookingRequest request);

    /** Applies the adviser's decision to the paused booking and lets the model finish. */
    BookingTurn decide(String approvalId, AdviserDecision decision);
}
