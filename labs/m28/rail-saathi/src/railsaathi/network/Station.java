package railsaathi.network;

/** A station on the Rail Saathi network, for example new Station("VDR", "Vadodara"). */
public record Station(String code, String name) {

    public Station {
        if (code == null || !code.matches("[A-Z]{2,4}")) {
            throw new IllegalArgumentException("a station code is 2 to 4 capital letters: " + code);
        }
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("station " + code + " has no name");
        }
    }
}
