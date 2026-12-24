// Wrong version w4 of RS21: Relaxing every service until nothing changes (generated from the reference by tools/run-java.mjs)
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
        int n = nextInt(), m = nextInt();
        int source = nextInt(), target = nextInt(), startMinute = nextInt();
        int[] from = new int[m], to = new int[m], dep = new int[m], arr = new int[m];
        for (int i = 0; i < m; i++) { from[i] = nextInt(); to[i] = nextInt(); dep[i] = nextInt(); arr[i] = nextInt(); }
        int[] earliest = new int[n + 1];
        Arrays.fill(earliest, Integer.MAX_VALUE);
        earliest[source] = startMinute;
        boolean changed = true;
        while (changed) {                                    // another pass while anything improves
            changed = false;
            for (int i = 0; i < m; i++)
                if (earliest[from[i]] <= dep[i] && arr[i] < earliest[to[i]]) { earliest[to[i]] = arr[i]; changed = true; }
        }
        System.out.println(earliest[target] == Integer.MAX_VALUE ? -1 : earliest[target]);
    }
}
