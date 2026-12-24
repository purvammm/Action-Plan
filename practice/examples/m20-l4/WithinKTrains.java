import java.util.*;

/**
 * Lesson 20.4 · Bellman-Ford and its k-rounds view. The cheapest fare from Delhi to Varanasi
 * when a ticket allows at most k trains. Round k relaxes every train from a copy of round
 * k - 1's fares, so after round k, fare[v] is the cheapest fare to v with at most k trains.
 * The last lines relax in place instead, and round 1 already uses four trains.
 */
public class WithinKTrains {
    static final String[] CITY = {"Delhi", "Agra", "Lucknow", "Kanpur", "Prayagraj", "Varanasi"};
    static final int DELHI = 0, VARANASI = 5;
    static final long INF = Long.MAX_VALUE;

    public static void main(String[] args) {
        int n = CITY.length;
        int[][] trains = {                                   // one-way {from, to, fare in rupees}
            {0, 1, 300}, {1, 3, 400}, {3, 4, 200}, {4, 5, 150},
            {0, 2, 900}, {2, 5, 450}, {3, 5, 500}, {0, 5, 1500}
        };
        long[] fare = new long[n];
        Arrays.fill(fare, INF);
        fare[DELHI] = 0;
        System.out.println("cheapest fares from Delhi with at most k trains (Delhi Agra Lucknow Kanpur Prayagraj Varanasi):");
        for (int k = 1; k <= 4; k++) {
            long[] next = fare.clone();                      // read round k - 1, write round k
            for (int[] t : trains) {
                if (fare[t[0]] != INF && fare[t[0]] + t[2] < next[t[1]]) next[t[1]] = fare[t[0]] + t[2];
            }
            fare = next;
            System.out.println("k = " + k + ": " + show(fare) + "   Varanasi " + fare[VARANASI]);
        }

        long[] inPlace = new long[n];
        Arrays.fill(inPlace, INF);
        inPlace[DELHI] = 0;
        for (int[] t : trains) {                             // one round, reading what it just wrote
            if (inPlace[t[0]] != INF && inPlace[t[0]] + t[2] < inPlace[t[1]]) inPlace[t[1]] = inPlace[t[0]] + t[2];
        }
        System.out.println("in place, round 1: Varanasi " + inPlace[VARANASI] + " (a route with 4 trains)");
    }

    static String show(long[] fare) {
        StringJoiner j = new StringJoiner(" ");
        for (long f : fare) j.add(f == INF ? "-" : String.valueOf(f));
        return j.toString();
    }
}
