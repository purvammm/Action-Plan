package railsaathi.booking;

/** Where a booking stands. */
public enum Status {
    /** Holds a seat for the whole journey. */
    CONFIRMED,
    /** Waiting for a seat; see Waitlist. */
    WAITLISTED,
    /** Cancelled by the passenger. A cancelled booking never changes again. */
    CANCELLED
}
