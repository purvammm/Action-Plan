package railsaathi.planner.model;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * A train and its stops in running order. Every train runs every day. A journey on it from one
 * stop to a later one costs {@code baseFarePaise + paisePerKm * km} (paise: 100 paise = 1 rupee).
 */
public record Train(int number, String name, TrainType type, long baseFarePaise, long paisePerKm, List<Stop> stops) {

    public Train {
        if (number < 10_000 || number > 99_999) throw new IllegalArgumentException("a train number has five digits: " + number);
        if (name == null || name.isBlank() || name.contains(",")) throw new IllegalArgumentException("train " + number + " needs a name without commas");
        if (baseFarePaise < 0 || paisePerKm < 0) throw new IllegalArgumentException("train " + number + " has a negative fare");
        stops = List.copyOf(stops);
        if (stops.size() < 2) throw new IllegalArgumentException("train " + number + " needs at least two stops");
        if (stops.getFirst().km() != 0) throw new IllegalArgumentException("train " + number + ": the first stop is at km 0");
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < stops.size(); i++) {
            Stop s = stops.get(i);
            if (!seen.add(s.station())) throw new IllegalArgumentException("train " + number + " calls twice at " + s.station());
            if (i > 0) {
                Stop prev = stops.get(i - 1);
                if (s.km() <= prev.km()) throw new IllegalArgumentException("train " + number + ": km must increase along the route");
                if (s.arrive() <= prev.depart()) throw new IllegalArgumentException("train " + number + ": it must arrive after it leaves the previous stop");
            }
        }
    }

    /** The fare in paise for travelling {@code km} kilometres on this train. */
    public long farePaise(int km) {
        return baseFarePaise + paisePerKm * km;
    }

    /** The number of the stop at this station, or -1 if the train does not call there. O(stops). */
    public int indexOf(String station) {
        for (int i = 0; i < stops.size(); i++) {
            if (stops.get(i).station().equals(station)) return i;
        }
        return -1;
    }
}
