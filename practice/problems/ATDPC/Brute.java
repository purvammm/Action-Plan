import java.io.*;
import java.util.*;

// Tries every schedule in which no activity is repeated on two days in a row: 3 * 2^(n - 1)
// schedules, fine for the small hidden tests.
public class Brute {
    static int[][] gain;

    static long bestFrom(int day, int yesterday) {    // the most happiness from this day on
        if (day == gain.length) return 0;
        long best = 0;
        for (int k = 0; k < 3; k++)
            if (k != yesterday) best = Math.max(best, gain[day][k] + bestFrom(day + 1, k));
        return best;
    }

    public static void main(String[] args) throws IOException {
        StreamTokenizer st = new StreamTokenizer(new BufferedReader(new InputStreamReader(System.in)));
        st.nextToken();
        int n = (int) st.nval;
        gain = new int[n][3];
        for (int i = 0; i < n; i++) for (int k = 0; k < 3; k++) { st.nextToken(); gain[i][k] = (int) st.nval; }
        System.out.println(bestFrom(0, -1));
    }
}
