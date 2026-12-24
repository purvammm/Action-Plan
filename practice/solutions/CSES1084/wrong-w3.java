// Wrong version w3 of CSES1084: Rescanning every apartment for each applicant (generated from the reference by tools/run-java.mjs)
import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringTokenizer st = new StringTokenizer(in.readLine());
        int n = Integer.parseInt(st.nextToken()), m = Integer.parseInt(st.nextToken()), k = Integer.parseInt(st.nextToken());
        int[] want = new int[n], size = new int[m];
        st = new StringTokenizer(in.readLine());
        for (int i = 0; i < n; i++) want[i] = Integer.parseInt(st.nextToken());
        st = new StringTokenizer(in.readLine());
        for (int j = 0; j < m; j++) size[j] = Integer.parseInt(st.nextToken());
        Arrays.sort(want);
        Arrays.sort(size);
        boolean[] taken = new boolean[m];
        int matched = 0;
        for (int i = 0; i < n; i++) {
            for (int j = 0; j < m; j++) {                       // starts again from the smallest apartment
                if (!taken[j] && Math.abs(want[i] - size[j]) <= k) { taken[j] = true; matched++; break; }
            }
        }
        System.out.println(matched);
    }
}
