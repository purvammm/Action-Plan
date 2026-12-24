package railsaathi.network;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * A train and its stops in running order.
 *
 * Stops are numbered 0, 1, 2, ... from the origin. Segment s is the stretch of track
 * from stop s to stop s + 1, so a train with k stops has k - 1 segments, numbered
 * 0 to k - 2. A journey from stop "from" to stop "to" travels over the segments
 * from, from + 1, ..., to - 1.
 */
public record Train(int number, String name, List<Stop> stops) {

    /** One stop: the station and its distance from the origin in kilometres. */
    public record Stop(Station station, int km) { }

    public Train {
        if (number < 10_000 || number > 99_999) {
            throw new IllegalArgumentException("a train number has five digits: " + number);
        }
        stops = List.copyOf(stops);
        if (stops.size() < 2) throw new IllegalArgumentException("a train needs at least two stops");
        if (stops.getFirst().km() != 0) throw new IllegalArgumentException("the first stop is at km 0");
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < stops.size(); i++) {
            if (!seen.add(stops.get(i).station().code())) {
                throw new IllegalArgumentException("train " + number + " calls twice at " + stops.get(i).station().code());
            }
            if (i > 0 && stops.get(i).km() <= stops.get(i - 1).km()) {
                throw new IllegalArgumentException("distances must increase along the route");
            }
        }
    }

    /** The number of the stop at this station, or -1 if the train does not call there. */
    public int indexOf(String stationCode) {
        for (int i = 0; i < stops.size(); i++) {
            if (stops.get(i).station().code().equals(stationCode)) return i;
        }
        return -1;
    }

    /** The number of segments: one fewer than the number of stops. */
    public int segments() {
        return stops.size() - 1;
    }

    /** Kilometres travelled from stop "from" to a later stop "to". */
    public int distanceKm(int from, int to) {
        return stops.get(to).km() - stops.get(from).km();
    }
}
