import java.util.*;

/** Lesson 20.4 · predict the cheapest fare from 0 to 3 with at most 2 trains, then with at most 3. */
public class RoundsPredict {
    public static void main(String[] args) {
        int n = 4;
        int[][] trains = {{0, 1, 100}, {1, 2, 100}, {2, 3, 100}, {0, 2, 500}, {0, 3, 1000}, {1, 3, 600}};
        long[] fare = new long[n];
        Arrays.fill(fare, Long.MAX_VALUE);
        fare[0] = 0;
        for (int k = 1; k <= 3; k++) {
            long[] next = fare.clone();
            for (int[] t : trains) {
                if (fare[t[0]] != Long.MAX_VALUE && fare[t[0]] + t[2] < next[t[1]]) next[t[1]] = fare[t[0]] + t[2];
            }
            fare = next;
            System.out.println("at most " + k + ": " + fare[3]);
        }
    }
}
