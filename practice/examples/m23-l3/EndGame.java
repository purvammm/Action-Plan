import java.util.*;

// Two cousins share a row of sweet boxes at a station stall. They take turns, and each turn takes one
// box from either end of what is left. Each wants to end with as much as possible, and both play
// as well as possible. lead[i][j] = the most the player to move can finish ahead on boxes i..j.
public class EndGame {
    static int[][] lead(int[] v) {
        int n = v.length;
        int[][] lead = new int[n][n];
        for (int i = 0; i < n; i++) lead[i][i] = v[i];           // one box: take it
        for (int len = 2; len <= n; len++)
            for (int i = 0; i + len - 1 < n; i++) {
                int j = i + len - 1;                             // after my move the other player moves on
                lead[i][j] = Math.max(v[i] - lead[i + 1][j],     // the rest, so their lead counts against me
                                      v[j] - lead[i][j - 1]);
            }
        return lead;
    }

    public static void main(String[] args) {
        int[] v = {2, 9, 1, 1};
        int[][] lead = lead(v);
        System.out.println("first player's best lead: " + lead[0][v.length - 1]);
        List<String> moves = new ArrayList<>();
        int i = 0, j = v.length - 1, me = 0, other = 0;
        for (int turn = 0; i <= j; turn++) {                     // replay optimal play from the table
            boolean left = i == j || v[i] - lead[i + 1][j] >= v[j] - lead[i][j - 1];
            int took = left ? v[i++] : v[j--];
            moves.add((turn % 2 == 0 ? "first " : "second ") + took);
            if (turn % 2 == 0) me += took; else other += took;
        }
        System.out.println("optimal play: " + moves + ", totals " + me + " and " + other);
        i = 0; j = v.length - 1; me = 0; other = 0;
        for (int turn = 0; i <= j; turn++) {                     // both take the bigger end
            int took = v[i] >= v[j] ? v[i++] : v[j--];
            if (turn % 2 == 0) me += took; else other += took;
        }
        System.out.println("both greedy: totals " + me + " and " + other);
    }
}
