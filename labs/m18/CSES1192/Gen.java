import java.util.*;

// Prints one map. Arguments: n m kind seed, where kind is
//   open    every square is floor (one room of n * m squares)
//   snake   rows 1, 3, 5, ... are walls with one gap at alternating ends (one long thin room)
//   random  each square is a wall with probability 40 %
//   checker floor and wall alternate like a chessboard (every floor square is its own room)
public class Gen {
    public static void main(String[] args) {
        int n = Integer.parseInt(args[0]), m = Integer.parseInt(args[1]);
        String kind = args[2];
        Random rnd = new Random(Long.parseLong(args[3]));
        char[][] map = new char[n][m];
        for (char[] row : map) Arrays.fill(row, '.');
        switch (kind) {
            case "open" -> { }
            case "snake" -> {
                for (int r = 1; r < n; r += 2) { Arrays.fill(map[r], '#'); map[r][(r / 2) % 2 == 0 ? m - 1 : 0] = '.'; }
            }
            case "random" -> { for (char[] row : map) for (int c = 0; c < m; c++) if (rnd.nextInt(100) < 40) row[c] = '#'; }
            case "checker" -> { for (int r = 0; r < n; r++) for (int c = 0; c < m; c++) if ((r + c) % 2 == 1) map[r][c] = '#'; }
            default -> throw new IllegalArgumentException("unknown kind " + kind);
        }
        StringBuilder out = new StringBuilder();
        out.append(n).append(' ').append(m).append('\n');
        for (char[] row : map) out.append(row).append('\n');
        System.out.print(out);
    }
}
