import java.util.*;

// Prints one input for Signal Grid. Arguments: mode r c seed.
//   open:  about 15% blocked cells, the six keys scattered, and T walled in: the answer is -1, found
//          only after the search has visited the reachable cells with every set of keys
//   rings: T in the middle behind six nested square rings of signals, A outside to F inside, and the
//          six keys spread along the edges of the yard, so the robot must collect all six first
//   maze:  about 30% blocked cells, with keys and signals of random letters sprinkled in
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int r = Integer.parseInt(args[1]), c = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        char[][] g = new char[r][c];
        for (char[] row : g) Arrays.fill(row, '.');
        switch (mode) {
            case "open" -> {
                for (int i = 0; i < r; i++) for (int j = 0; j < c; j++) if (rnd.nextInt(100) < 15) g[i][j] = '#';
                g[0][0] = 'S';
                g[0][1] = '.'; g[1][0] = '.';                           // S is never boxed in
                g[r - 1][c - 1] = 'T';
                g[r - 2][c - 1] = '#'; g[r - 1][c - 2] = '#'; g[r - 2][c - 2] = '#';
                for (int k = 0; k < 6; k++) place(g, (char) ('a' + k), rnd, 1, r - 3, 1, c - 3);
            }
            case "rings" -> {
                int ci = r / 2, cj = c / 2;
                for (int k = 0; k < 6; k++) {                          // ring k at distance 24 - 4k: A outside
                    int d = 24 - 4 * k;
                    for (int i = ci - d; i <= ci + d; i++)
                        for (int j = cj - d; j <= cj + d; j++)
                            if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) == d) g[i][j] = (char) ('A' + k);
                }
                g[ci][cj] = 'T';
                g[0][0] = 'S';
                int[][] spots = {{0, c - 1}, {r - 1, 0}, {r - 1, c - 1}, {0, c / 2}, {r / 2, 0}, {r - 1, c / 2}};
                for (int k = 0; k < 6; k++) g[spots[k][0]][spots[k][1]] = (char) ('a' + k);
            }
            case "maze" -> {
                for (int i = 0; i < r; i++)
                    for (int j = 0; j < c; j++) {
                        int x = rnd.nextInt(100);
                        if (x < 30) g[i][j] = '#';
                        else if (x < 31) g[i][j] = (char) ('a' + rnd.nextInt(6));
                        else if (x < 33) g[i][j] = (char) ('A' + rnd.nextInt(6));
                    }
                place(g, 'S', rnd, 0, r - 1, 0, c - 1);
                place(g, 'T', rnd, 0, r - 1, 0, c - 1);
            }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        StringBuilder sb = new StringBuilder();
        sb.append(r).append(' ').append(c).append('\n');
        for (char[] row : g) sb.append(row).append('\n');
        System.out.print(sb);
    }

    // Puts ch on a random open cell inside rows i0..i1 and columns j0..j1.
    static void place(char[][] g, char ch, Random rnd, int i0, int i1, int j0, int j1) {
        while (true) {
            int i = i0 + rnd.nextInt(i1 - i0 + 1), j = j0 + rnd.nextInt(j1 - j0 + 1);
            if (g[i][j] == '.') { g[i][j] = ch; return; }
        }
    }
}
