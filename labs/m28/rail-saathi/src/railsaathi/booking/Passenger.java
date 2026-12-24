package railsaathi.booking;

/** A passenger as written on the booking form. Fares and age rules are in FareCalculator. */
public record Passenger(String name, int age) {

    public Passenger {
        if (name == null || name.isBlank()) throw new IllegalArgumentException("a passenger needs a name");
        if (age < 0) throw new IllegalArgumentException(name + " has a negative age");
    }
}
