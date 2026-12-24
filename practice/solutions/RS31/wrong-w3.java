// Wrong version w3 of RS31: Serving the whole line in rounds (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        StringTokenizer st = new StringTokenizer(in.readLine());
        int[] left = new int[n], done = new int[n];
        for (int i = 0; i < n; i++) left[i] = Integer.parseInt(st.nextToken());
        int minute = 0, waiting = n;
        while (waiting > 0) {
            for (int i = 0; i < n; i++) {                       // one round: everyone still short gets a ticket
                if (left[i] == 0) continue;                     // visits finished passengers again and again
                minute++;
                if (--left[i] == 0) { done[i] = minute; waiting--; }
            }
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append(done[i]).append(i + 1 < n ? ' ' : '\n');
        System.out.print(sb);
    }
}
