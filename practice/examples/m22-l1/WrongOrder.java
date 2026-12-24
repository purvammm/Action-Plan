import java.util.*;

public class WrongOrder {
    // The suffix form of the ticket plan: fromHere[i] = the least fare from station i to station n.
    // fromHere[i] reads fromHere[i + 1], fromHere[i + 2] and fromHere[i + 3], so the cells to the right
    // must be final first: the loop has to run from n - 1 down to 0.
    static int solve(int[][] fare, boolean upwards) {
        int n = fare.length;
        int[] fromHere = new int[n + 1];             // Java fills it with zeros; fromHere[n] = 0 is the base case
        for (int step = 0; step < n; step++) {
            int i = upwards ? step : n - 1 - step;
            int best = Integer.MAX_VALUE;
            for (int k = 1; k <= 3 && i + k <= n; k++) best = Math.min(best, fare[i][k - 1] + fromHere[i + k]);
            fromHere[i] = best;
        }
        return fromHere[0];
    }

    public static void main(String[] args) {
        int[][] fare = {
            {12, 22, 40}, {11, 20, 26}, {10, 25, 31}, {14, 19, 30},
            {9, 24, 33}, {13, 21, 29}, {12, 18, 30}, {10, 20, 30}
        };
        System.out.println("i from n - 1 down to 0: Rs " + solve(fare, false));
        System.out.println("i from 0 up to n - 1:   Rs " + solve(fare, true));
    }
}
