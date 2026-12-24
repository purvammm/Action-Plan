// Wrong version w1 of CSES1084: Moving the wrong pointer (generated from the reference by tools/run-java.mjs)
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
        int n = nextInt(), m = nextInt(), k = nextInt();
        int[] want = new int[n], size = new int[m];
        for (int i = 0; i < n; i++) want[i] = nextInt();
        for (int j = 0; j < m; j++) size[j] = nextInt();
        Arrays.sort(want);
        Arrays.sort(size);
        int i = 0, j = 0, matched = 0;
        // Invariant: applicants before i and apartments before j are settled, and some maximum
        // matching makes exactly the same decisions about them (matched pairs and discards).
        while (i < n && j < m) {
            if (size[j] < want[i] - k) i++;           // pointers swapped
            else if (size[j] > want[i] + k) j++;
            else { matched++; i++; j++; }             // smallest fitting apartment to the smallest applicant
        }
        System.out.println(matched);
    }
}
