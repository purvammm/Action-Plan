// Wrong version w3 of ATDPC: Plain recursion over the schedules (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;
    static int[][] gain;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    static int bestFrom(int day, int yesterday) {             // the most happiness from this day on
        if (day == gain.length) return 0;
        int best = 0;
        for (int k = 0; k < 3; k++)
            if (k != yesterday) best = Math.max(best, gain[day][k] + bestFrom(day + 1, k));
        return best;
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        gain = new int[n][3];
        for (int i = 0; i < n; i++) for (int k = 0; k < 3; k++) gain[i][k] = nextInt();
        System.out.println(bestFrom(0, -1));
    }
}
