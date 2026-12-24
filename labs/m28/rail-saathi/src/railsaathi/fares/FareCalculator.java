package railsaathi.fares;

/**
 * Rail Saathi fares, in paise.
 *
 * fare = distance part - concession + reservation fee, where the distance part is
 * max(km, 50) times the class's rate per km. The concession is a share of the distance
 * part only, rounded down to a whole paisa: 40% for passengers aged 60 or more and 50%
 * for children aged 5 to 11. Children under 5 travel on an adult's ticket and cannot
 * be booked on their own.
 */
public final class FareCalculator {

    /** Shorter journeys are charged as 50 km. */
    public static final int MINIMUM_KM = 50;

    public long fare(TravelClass travelClass, int km, int age) {
        if (km <= 0) throw new IllegalArgumentException("a journey must be at least 1 km: " + km);
        if (age < 5) throw new IllegalArgumentException("children under 5 travel on an adult's ticket (age " + age + ")");
        if (age > 125) throw new IllegalArgumentException("age out of range: " + age);
        long distancePart = (long) Math.max(km, MINIMUM_KM) * travelClass.paisePerKm();
        long concession = distancePart * concessionPercent(age) / 100;
        return distancePart - concession + travelClass.reservationFeePaise();
    }

    /** The concession for this age, as a percentage of the distance part. */
    public static int concessionPercent(int age) {
        if (age >= 60) return 40;
        if (age >= 5 && age <= 11) return 50;
        return 0;
    }
}
