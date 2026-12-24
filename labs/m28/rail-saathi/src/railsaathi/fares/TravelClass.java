package railsaathi.fares;

/**
 * The classes Rail Saathi sells. Money is always in paise (100 paise = 1 rupee).
 * The coach prefix starts every seat label of the class: S1-07 is berth 7 of the
 * first sleeper coach.
 */
public enum TravelClass {
    SLEEPER("SL", "S", 45, 2_000),
    AC_THREE("3A", "B", 120, 4_000),
    AC_TWO("2A", "A", 175, 5_000);

    private final String code;
    private final String coachPrefix;
    private final int paisePerKm;
    private final int reservationFeePaise;

    TravelClass(String code, String coachPrefix, int paisePerKm, int reservationFeePaise) {
        this.code = code;
        this.coachPrefix = coachPrefix;
        this.paisePerKm = paisePerKm;
        this.reservationFeePaise = reservationFeePaise;
    }

    public String code() { return code; }

    public String coachPrefix() { return coachPrefix; }

    public int paisePerKm() { return paisePerKm; }

    public int reservationFeePaise() { return reservationFeePaise; }
}
