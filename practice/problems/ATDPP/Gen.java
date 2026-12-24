import java.util.*;

// Prints one tree for Independent Set. Arguments: shape n seed.
//   path:   a path with vertex 1 at one end, so the tree is n - 1 edges deep from vertex 1
//   random: every vertex hangs from a random earlier vertex (labels shuffled)
//   star:   one centre joined to every other vertex
// Edges are printed in random order, each with a random orientation.
public class Gen {
    public static void main(String[] args) {
        String shape = args[0];
        int n = Integer.parseInt(args[1]);
        Random rnd = new Random(Long.parseLong(args[2]));
        int[] label = new int[n];                                  // label[i]: the vertex number of node i
        for (int i = 0; i < n; i++) label[i] = i + 1;
        for (int i = n - 1; i > 1; i--) { int j = 1 + rnd.nextInt(i); int t = label[i]; label[i] = label[j]; label[j] = t; }
        if (!shape.equals("path")) for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int t = label[i]; label[i] = label[j]; label[j] = t; }
        int[][] edges = new int[n - 1][];
        for (int i = 1; i < n; i++) {
            int p = switch (shape) {
                case "path" -> i - 1;
                case "random" -> rnd.nextInt(i);
                case "star" -> 0;
                default -> throw new IllegalArgumentException("unknown shape " + shape);
            };
            edges[i - 1] = rnd.nextBoolean() ? new int[]{label[p], label[i]} : new int[]{label[i], label[p]};
        }
        for (int i = edges.length - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int[] t = edges[i]; edges[i] = edges[j]; edges[j] = t; }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append('\n');
        for (int[] e : edges) sb.append(e[0]).append(' ').append(e[1]).append('\n');
        System.out.print(sb);
    }
}
