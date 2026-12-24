package railsaathi.planner.model;

/**
 * A station: a unique code of 2 to 4 capital letters, a name, its position on the map in
 * kilometres (x to the east, y to the north), its number of platforms, and whether it is a
 * junction, where lines meet.
 */
public record Station(String code, String name, int xKm, int yKm, int platforms, boolean junction) {

    public Station {
        if (code == null || !code.matches("[A-Z]{2,4}")) {
            throw new IllegalArgumentException("a station code is 2 to 4 capital letters: " + code);
        }
        if (name == null || name.isBlank() || name.contains(",")) {
            throw new IllegalArgumentException("station " + code + " needs a name without commas");
        }
        if (platforms < 1) throw new IllegalArgumentException("station " + code + " needs a platform");
    }
}
