import java.util.*;

// Prints one labyrinth. Arguments: n m kind seed. Every kind has exactly one shortest path, or
// none, because the performance tests compare a hash of the output.
//   snake   rows 1, 3, 5, ... are walls with one gap at alternating ends; A at the top left, B at
//           the far end of the last corridor (a single winding path of about n * m / 2 squares)
//   line    no walls; A at the top left, B at the top right (the only shortest path goes straight)
//   sealed  no walls except four around B (the answer is NO after the whole map is searched)
//   maze    a random maze in which every two squares are joined by exactly one path; A and B at
//           opposite corners
public class Gen {
    public static void main(String[] args) {
        int n = Integer.parseInt(args[0]), m = Integer.parseInt(args[1]);
        String kind = args[2];
        Random rnd = new Random(Long.parseLong(args[3]));
        char[][] map = new char[n][m];
        for (char[] row : map) Arrays.fill(row, '.');
        switch (kind) {
            case "snake" -> {
                for (int r = 1; r < n; r += 2) { Arrays.fill(map[r], '#'); map[r][(r / 2) % 2 == 0 ? m - 1 : 0] = '.'; }
                int last = (n - 1) % 2 == 0 ? n - 1 : n - 2;            // the last open corridor
                map[0][0] = 'A';
                map[last][(last / 2) % 2 == 0 ? m - 1 : 0] = 'B';
            }
            case "line" -> { map[0][0] = 'A'; map[0][m - 1] = 'B'; }
            case "sealed" -> {
                int br = n / 2, bc = m / 2;
                map[br][bc] = 'B';
                map[br - 1][bc] = '#'; map[br + 1][bc] = '#'; map[br][bc - 1] = '#'; map[br][bc + 1] = '#';
                map[0][0] = 'A';
            }
            case "maze" -> {
                for (char[] row : map) Arrays.fill(row, '#');
                int rows = (n - 1) / 2, cols = (m - 1) / 2;              // maze cells at odd coordinates
                boolean[][] seen = new boolean[rows][cols];
                ArrayDeque<int[]> stack = new ArrayDeque<>();
                seen[0][0] = true;
                map[1][1] = '.';
                stack.push(new int[]{0, 0});
                int[][] steps = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
                while (!stack.isEmpty()) {
                    int[] cur = stack.peek();
                    List<int[]> options = new ArrayList<>();
                    for (int[] s : steps) {
                        int r = cur[0] + s[0], c = cur[1] + s[1];
                        if (r >= 0 && r < rows && c >= 0 && c < cols && !seen[r][c]) options.add(new int[]{r, c});
                    }
                    if (options.isEmpty()) { stack.pop(); continue; }
                    int[] next = options.get(rnd.nextInt(options.size()));
                    seen[next[0]][next[1]] = true;
                    map[2 * next[0] + 1][2 * next[1] + 1] = '.';
                    map[cur[0] + next[0] + 1][cur[1] + next[1] + 1] = '.';   // the wall between them
                    stack.push(next);
                }
                map[1][1] = 'A';
                map[2 * rows - 1][2 * cols - 1] = 'B';
            }
            default -> throw new IllegalArgumentException("unknown kind " + kind);
        }
        StringBuilder out = new StringBuilder();
        out.append(n).append(' ').append(m).append('\n');
        for (char[] row : map) out.append(row).append('\n');
        System.out.print(out);
    }
}
