// Wrong version w2 of CSES1084: Giving each applicant the closest apartment (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken()), k = Integer.parseInt(st.nextToken());
        int[] want = new int[n];
        st = new StringTokenizer(in.readLine());
        for (int i = 0; i < n; i++) want[i] = Integer.parseInt(st.nextToken());
        TreeMap<Integer, Integer> free = new TreeMap<>();               // size -> number of free apartments
        st = new StringTokenizer(in.readLine());
        for (int j = 0; j < m; j++) free.merge(Integer.parseInt(st.nextToken()), 1, Integer::sum);
        Arrays.sort(want);
        int matched = 0;
        for (int w : want) {
            Integer below = free.floorKey(w), above = free.ceilingKey(w);
            Integer best = null;                                        // the closest free apartment in range
            if (below != null && w - below <= k) best = below;
            if (above != null && above - w <= k && (best == null || above - w < w - best)) best = above;
            if (best == null) continue;
            matched++;
            if (free.merge(best, -1, Integer::sum) == 0) free.remove(best);
        }
        System.out.println(matched);
    }
}
