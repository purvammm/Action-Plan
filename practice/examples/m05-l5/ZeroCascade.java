import java.util.Arrays;

public class ZeroCascade {
    public static void main(String[] args) {
        // Blocking each row and column as soon as a 0 is found: the new zeros look like faults too.
        int[][] g = {{1, 1, 1}, {1, 0, 1}, {1, 1, 1}};
        int m = g.length, n = g[0].length;
        for (int r = 0; r < m; r++)
            for (int c = 0; c < n; c++)
                if (g[r][c] == 0) {
                    for (int k = 0; k < n; k++) g[r][k] = 0;
                    for (int k = 0; k < m; k++) g[k][c] = 0;
                }
        System.out.println("zeroing at once: " + Arrays.deepToString(g));
        System.out.println("expected:        [[1, 0, 1], [0, 0, 0], [1, 0, 1]]");
    }
}
