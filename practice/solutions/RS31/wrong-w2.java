// Wrong version w2 of RS31: Recording the minute before counting it (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    private static BufferedReader in;
    private static StringTokenizer tokens;

    private static int nextInt() throws IOException {
        while (tokens == null || !tokens.hasMoreTokens()) tokens = new StringTokenizer(in.readLine());
        return Integer.parseInt(tokens.nextToken());
    }

    public static void main(String[] args) throws IOException {
        in = new BufferedReader(new InputStreamReader(System.in), 1 << 16);
        int n = nextInt();
        int[] left = new int[n];                  // tickets each passenger still needs
        for (int i = 0; i < n; i++) left[i] = nextInt();
        int[] done = new int[n];
        ArrayDeque<Integer> queue = new ArrayDeque<>(n);
        for (int i = 0; i < n; i++) queue.add(i);
        int minute = 0;
        // Invariant: after each minute, queue holds exactly the passengers who still need tickets, in
        // the order the clerk will serve them, and left[p] is how many tickets p still needs.
        while (!queue.isEmpty()) {
            int p = queue.poll();
            if (--left[p] == 0) done[p] = minute;   // recorded before the minute is counted
            else queue.add(p);
            minute++;
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append(done[i]).append(i + 1 < n ? ' ' : '\n');
        System.out.print(sb);
    }
}
