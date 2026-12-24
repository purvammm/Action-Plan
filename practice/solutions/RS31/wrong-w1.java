// Wrong version w1 of RS31: An ArrayList with remove(0) as the line (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        int n = Integer.parseInt(in.readLine().trim());
        StringTokenizer st = new StringTokenizer(in.readLine());
        int[] left = new int[n], done = new int[n];
        for (int i = 0; i < n; i++) left[i] = Integer.parseInt(st.nextToken());
        List<Integer> line = new ArrayList<>();
        for (int i = 0; i < n; i++) line.add(i);
        int minute = 0;
        while (!line.isEmpty()) {
            int p = line.remove(0);                             // shifts every other passenger forward
            minute++;
            if (--left[p] == 0) done[p] = minute;
            else line.add(p);
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < n; i++) sb.append(done[i]).append(i + 1 < n ? ' ' : '\n');
        System.out.print(sb);
    }
}
