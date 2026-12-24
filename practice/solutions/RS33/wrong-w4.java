// Wrong version w4 of RS33: Adding every minute of every stay (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        int[] count = new int[1_000_001];
        for (int i = 0; i < n; i++) {
            StringTokenizer st = new StringTokenizer(in.readLine());
            int a = Integer.parseInt(st.nextToken()), b = Integer.parseInt(st.nextToken());
            for (int t = a; t <= b; t++) count[t]++;                // one step for every minute of every stay
        }
        int best = 0, bestMinute = 0;
        for (int t = 0; t <= 1_000_000; t++) if (count[t] > best) { best = count[t]; bestMinute = t; }
        System.out.println(bestMinute + " " + best);
    }
}
