package railsaathi.planner.model;

/** At minute {@code at} of the booking window, {@code seats} confirmed passengers of a train cancel. */
public record Cancellation(int train, int at, int seats) {

    public Cancellation {
        if (at < 0 || seats < 1) throw new IllegalArgumentException("a cancellation frees at least one seat at a minute >= 0");
    }
}
