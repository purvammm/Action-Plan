// Module 17 lab · What pruning buys. Three searches for the N-Queens solutions, from no pruning
// to a check at every placement. Each reports the solutions it finds and the calls it makes:
// every call is one node of its search tree, so the calls are the search's work.
// Run: java --source 21 QueenNodes.java
public class QueenNodes {
    static long calls;

    // 1. Generate and test: any column in every row, and a board is checked only when it is full.
    static int everyBoard(int n, int row, int[] q) {
        calls++;
        if (row == n) return safe(q) ? 1 : 0;
        int found = 0;
        for (int c = 0; c < n; c++) {
            q[row] = c;
            found += everyBoard(n, row + 1, q);
        }
        return found;
    }

    // 2. One queen per column (a permutation of the columns); diagonals checked on full boards.
    static int everyPermutation(int n, int row, int[] q, boolean[] used) {
        calls++;
        if (row == n) return safe(q) ? 1 : 0;
        int found = 0;
        for (int c = 0; c < n; c++) {
            if (used[c]) continue;
            used[c] = true;
            q[row] = c;
            found += everyPermutation(n, row + 1, q, used);
            used[c] = false;
        }
        return found;
    }

    // 3. Check each queen when it is placed: its column and both diagonals must be free.
    static int checkedWhenPlaced(int n, int row, boolean[] cols, boolean[] diag, boolean[] anti) {
        calls++;
        if (row == n) return 1;
        int found = 0;
        for (int c = 0; c < n; c++) {
            if (cols[c] || diag[row + c] || anti[row - c + n - 1]) continue;   // attacked: prune
            cols[c] = diag[row + c] = anti[row - c + n - 1] = true;           // choose
            found += checkedWhenPlaced(n, row + 1, cols, diag, anti);         // explore
            cols[c] = diag[row + c] = anti[row - c + n - 1] = false;          // un-choose
        }
        return found;
    }

    // True when no two queens share a column or a diagonal (rows differ by construction).
    static boolean safe(int[] q) {
        for (int i = 0; i < q.length; i++)
            for (int j = i + 1; j < q.length; j++)
                if (q[i] == q[j] || Math.abs(q[i] - q[j]) == j - i) return false;
        return true;
    }

    public static void main(String[] args) {
        System.out.println(" n  solutions   every board   one per column   checked when placed");
        for (int n = 4; n <= 9; n++) {
            calls = 0;
            everyBoard(n, 0, new int[n]);                                 // n = 9 takes a few seconds
            String a = String.format("%,13d", calls);
            calls = 0;
            everyPermutation(n, 0, new int[n], new boolean[n]);
            String b = String.format("%,16d", calls);
            calls = 0;
            int solutions = checkedWhenPlaced(n, 0, new boolean[n], new boolean[2 * n - 1], new boolean[2 * n - 1]);
            System.out.printf("%2d %10d %s %s %,21d%n", n, solutions, a, b, calls);
        }
    }
}
