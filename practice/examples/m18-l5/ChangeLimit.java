import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.PriorityQueue;

// Lesson 18.5: the cheapest fare from Chennai to Bengaluru using at most two trains (one change).
// A search that marks each station once, at its cheapest fare, locks in Jolarpettai after two
// trains and can then go no further; the state must be (station, trains used). Rounds keep one
// best fare per station for each number of trains, reading only the previous round.
// Run:  java --source 21 ChangeLimit.java
public class ChangeLimit {
    static final String[] NAME = {"Chennai", "Katpadi", "Jolarpettai", "Bengaluru"};
    static final int[][] TRAINS = {{0, 1, 100}, {0, 2, 500}, {1, 2, 100}, {2, 3, 100}};   // from, to, fare
    static final int INF = Integer.MAX_VALUE;

    // Cheapest first, one "done" flag per station: the visited set ignores the trains used.
    static int doneByStation(int src, int dst, int maxTrains) {
        List<List<int[]>> out = new ArrayList<>();
        for (int v = 0; v < NAME.length; v++) out.add(new ArrayList<>());
        for (int[] t : TRAINS) out.get(t[0]).add(new int[]{t[1], t[2]});
        boolean[] done = new boolean[NAME.length];
        PriorityQueue<int[]> pq = new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
        pq.add(new int[]{0, src, 0});                            // {fare, station, trains used}
        while (!pq.isEmpty()) {
            int[] s = pq.poll();
            if (s[1] == dst) return s[0];
            if (done[s[1]]) continue;
            done[s[1]] = true;
            if (s[2] == maxTrains) continue;
            for (int[] e : out.get(s[1])) pq.add(new int[]{s[0] + e[1], e[0], s[2] + 1});
        }
        return -1;
    }

    // Round r: the cheapest fare to every station with at most r trains, built from round r - 1.
    static int[] rounds(int src, int maxTrains, boolean copy) {
        int[] fare = new int[NAME.length];
        Arrays.fill(fare, INF);
        fare[src] = 0;
        for (int round = 1; round <= maxTrains; round++) {
            int[] next = copy ? fare.clone() : fare;             // read last round, write this round
            for (int[] t : TRAINS)
                if (fare[t[0]] != INF && fare[t[0]] + t[2] < next[t[1]]) next[t[1]] = fare[t[0]] + t[2];
            fare = next;
        }
        return fare;
    }

    static String show(int[] fare) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < fare.length; i++) sb.append(i == 0 ? "" : ", ").append(fare[i] == INF ? "-" : String.valueOf(fare[i]));
        return sb.append(']').toString();
    }

    public static void main(String[] args) {
        System.out.println("at most 2 trains, one done flag per station: " + doneByStation(0, 3, 2));
        System.out.println("at most 2 trains, rounds with a copy:        " + show(rounds(0, 2, true)) + " -> Bengaluru " + rounds(0, 2, true)[3]);
        System.out.println("at most 2 trains, rounds in place:           " + show(rounds(0, 2, false)) + " (round 1 alone chained three trains)");
        System.out.println("any number of trains:                        " + show(rounds(0, 3, true)) + " -> Bengaluru " + rounds(0, 3, true)[3]);
    }
}
