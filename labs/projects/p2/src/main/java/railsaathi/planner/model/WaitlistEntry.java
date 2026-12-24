package railsaathi.planner.model;

/**
 * A passenger on the waitlist of a sold-out train. {@code bookedAt} is the minute of the booking
 * window at which they booked; from that minute on they are waiting. Passengers aged 60 or over
 * are senior citizens.
 */
public record WaitlistEntry(String pnr, int train, int age, int bookedAt) {

    public WaitlistEntry {
        if (pnr == null || !pnr.matches("RS\\d{7}")) throw new IllegalArgumentException("a PNR is RS and seven digits: " + pnr);
        if (age < 0 || bookedAt < 0) throw new IllegalArgumentException("PNR " + pnr + ": negative age or minute");
    }

    /** True for a senior citizen (aged 60 or over). */
    public boolean senior() {
        return age >= 60;
    }
}
