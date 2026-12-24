package railsaathi.planner.model;

/**
 * A track segment between two neighbouring stations, used in both directions. {@code line} is
 * the id of the line it belongs to: a line is the chain of segments between two junctions.
 * {@code km} is never less than the straight-line distance between the two stations.
 */
public record Track(String from, String to, int km, String line) {

    public Track {
        if (from.equals(to)) throw new IllegalArgumentException("a track joins two different stations: " + from);
        if (km < 1) throw new IllegalArgumentException("track " + from + "-" + to + " is shorter than 1 km");
        if (line == null || line.isBlank()) throw new IllegalArgumentException("track " + from + "-" + to + " has no line");
    }
}
