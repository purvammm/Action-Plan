package railsaathi.planner.query;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import railsaathi.planner.model.Network;
import railsaathi.planner.model.Stop;
import railsaathi.planner.model.Train;

/**
 * The finished query of the starter: the trains that run from one station to another without
 * a change, the zero-changes case of "routes with at most k changes".
 *
 * <p><b>Index.</b> The constructor builds, for every station, the list of its calls: the
 * (train, stop number) pairs of the trains that stop there. Invariant: a call (t, i) is in the
 * list of station s exactly when stop i of train t is at s. Building it reads every stop once:
 * O(S) time and space for S stops in the network.
 *
 * <p><b>Query.</b> A train goes directly from A to B when it calls at both and its stop at A
 * comes first. Put the trains calling at B into a hash map from train number to stop number,
 * then keep each call at A whose train is in the map with a later stop: O(a + b) expected for
 * a calls at A and b at B, plus O(k log k) to sort the k answers. A scan of all T trains would
 * cost O(S) per query instead.
 *
 * <p>Every train runs every day, so the answers are sorted by the clock time of departure from
 * A, then by journey time, then by train number.
 */
public final class DirectTrains {

    /** One direct journey: board {@code train} at stop {@code board} and leave it at the later stop {@code alight}. */
    public record Option(Train train, int board, int alight) {

        public Stop from() { return train.stops().get(board); }
        public Stop to() { return train.stops().get(alight); }

        /** The departure as a time of day, 0 to 1439 minutes after midnight. */
        public int departsAt() { return Math.floorMod(from().depart(), 1440); }

        /** The arrival in minutes after midnight of the travel day: 1,515 is 01:15 on the next day. */
        public int arrivesAt() { return departsAt() + minutes(); }

        /** The journey time in minutes. */
        public int minutes() { return to().arrive() - from().depart(); }

        /** The distance travelled in kilometres. */
        public int km() { return to().km() - from().km(); }

        /** The fare in paise. */
        public long farePaise() { return train.farePaise(km()); }
    }

    private record Call(Train train, int stop) { }

    private static final Comparator<Option> ORDER = Comparator.comparingInt(Option::departsAt)
            .thenComparingInt(Option::minutes)
            .thenComparingInt(o -> o.train().number());

    private final Network network;
    private final Map<String, List<Call>> callsAt = new HashMap<>();

    public DirectTrains(Network network) {
        this.network = network;
        for (Train t : network.trains()) {
            for (int i = 0; i < t.stops().size(); i++) {
                callsAt.computeIfAbsent(t.stops().get(i).station(), k -> new ArrayList<>()).add(new Call(t, i));
            }
        }
    }

    /**
     * The direct trains from station {@code from} to station {@code to}, in the order above. The
     * list is empty when no train runs directly between them.
     *
     * @throws IllegalArgumentException if a station code is unknown, or the two are the same
     */
    public List<Option> between(String from, String to) {
        for (String code : List.of(from, to)) {
            if (network.station(code).isEmpty()) throw new IllegalArgumentException("unknown station " + code);
        }
        if (from.equals(to)) throw new IllegalArgumentException("the journey starts and ends at " + from);
        Map<Integer, Integer> stopAtTo = new HashMap<>();
        for (Call c : callsAt.getOrDefault(to, List.of())) stopAtTo.put(c.train().number(), c.stop());
        List<Option> out = new ArrayList<>();
        for (Call c : callsAt.getOrDefault(from, List.of())) {
            Integer alight = stopAtTo.get(c.train().number());
            if (alight != null && alight > c.stop()) out.add(new Option(c.train(), c.stop(), alight));
        }
        out.sort(ORDER);
        return out;
    }
}
