import java.util.ArrayList;
import java.util.List;
import java.util.Set;

// Lesson 18.1: three graphs that are never stored. Their neighbours are computed when needed.
//   a yard map, where a vertex is an open cell and its id is r * cols + c;
//   a word list, where two words are joined if they differ in exactly one letter;
//   a four-wheel lock, where one move turns one wheel up or down by one.
// Run:  java --source 21 ImplicitGraphs.java
public class ImplicitGraphs {
    static final String[] YARD = {
            "..#.",
            ".#..",
            "...."};
    static final int ROWS = YARD.length, COLS = YARD[0].length();
    static final int[][] DIRS = {{-1, 0}, {1, 0}, {0, -1}, {0, 1}};   // up, down, left, right

    // The open cells next to cell id, in DIRS order. Check the bounds before reading the map.
    static List<Integer> cellNeighbours(int id) {
        int r = id / COLS, c = id % COLS;
        List<Integer> out = new ArrayList<>();
        for (int[] d : DIRS) {
            int nr = r + d[0], nc = c + d[1];
            if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
            if (YARD[nr].charAt(nc) == '#') continue;
            out.add(nr * COLS + nc);
        }
        return out;
    }

    static int tried;

    // Every word one letter away that is in the dictionary: L positions x 25 other letters.
    static List<String> wordNeighbours(String word, Set<String> dictionary) {
        List<String> out = new ArrayList<>();
        char[] w = word.toCharArray();
        for (int i = 0; i < w.length; i++) {
            char keep = w[i];
            for (char ch = 'a'; ch <= 'z'; ch++) {
                if (ch == keep) continue;
                w[i] = ch;
                tried++;
                String candidate = new String(w);
                if (dictionary.contains(candidate)) out.add(candidate);
            }
            w[i] = keep;                                     // restore before the next position
        }
        return out;
    }

    // The 8 combinations one move away: each of the 4 wheels up or down, 9 and 0 wrapping round.
    static List<String> lockNeighbours(String code) {
        List<String> out = new ArrayList<>();
        char[] w = code.toCharArray();
        for (int i = 0; i < 4; i++) {
            char keep = w[i];
            w[i] = (char) ('0' + (keep - '0' + 1) % 10);
            out.add(new String(w));
            w[i] = (char) ('0' + (keep - '0' + 9) % 10);
            out.add(new String(w));
            w[i] = keep;
        }
        return out;
    }

    public static void main(String[] args) {
        int open = 0, edges = 0;
        for (int id = 0; id < ROWS * COLS; id++) {
            if (YARD[id / COLS].charAt(id % COLS) == '#') continue;
            open++;
            edges += cellNeighbours(id).size();
        }
        System.out.println("yard: " + open + " open cells, " + edges + " neighbour entries, so " + edges / 2 + " edges");
        System.out.println("cell 6 is (" + 6 / COLS + ", " + 6 % COLS + "), neighbours " + cellNeighbours(6));
        System.out.println("cell 0 is (0, 0), neighbours " + cellNeighbours(0));

        Set<String> dictionary = Set.of("fail", "mail", "main", "rain", "raid", "rail", "sail", "said", "tail", "toil");
        System.out.println("rail -> " + wordNeighbours("rail", dictionary) + " after " + tried + " candidates");
        tried = 0;
        System.out.println("said -> " + wordNeighbours("said", dictionary) + " after " + tried + " candidates");

        System.out.println("0000 -> " + lockNeighbours("0000"));
        System.out.println("lock states: 10^4 = " + (int) Math.pow(10, 4) + ", each with " + lockNeighbours("4725").size() + " neighbours");
    }
}
