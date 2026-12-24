import java.util.*;

// Prints one input for Planets and Kingdoms. Arguments: mode n m seed.
// The performance tests compare a hash of the output, so every mode builds a single kingdom: then
// "1" followed by n ones is the only correct output, whatever labelling a solution prefers.
//   ring: one teleporter cycle through all planets in random order, plus random extra teleporters
//   line: teleporters 1 -> 2 -> ... -> n and n -> 1, plus random teleporters from a planet in the
//         upper half back to a planet at most half its number; a depth-first search from planet 1
//         goes n levels deep, and each extra teleporter jumps back about n / 2 levels
// Teleporters are printed in random order.
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), m = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        List<int[]> edges = new ArrayList<>();
        switch (mode) {
            case "ring" -> {
                List<Integer> perm = new ArrayList<>();
                for (int i = 1; i <= n; i++) perm.add(i);
                Collections.shuffle(perm, rnd);
                for (int i = 0; i < n; i++) edges.add(new int[]{perm.get(i), perm.get((i + 1) % n)});
                while (edges.size() < m) edges.add(new int[]{1 + rnd.nextInt(n), 1 + rnd.nextInt(n)});
            }
            case "line" -> {
                for (int i = 1; i < n; i++) edges.add(new int[]{i, i + 1});
                edges.add(new int[]{n, 1});
                while (edges.size() < m) {
                    int a = n / 2 + 1 + rnd.nextInt(n - n / 2), b = 1 + rnd.nextInt(Math.max(1, a / 2));
                    edges.add(new int[]{a, b});
                }
            }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        Collections.shuffle(edges, rnd);
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(edges.size()).append('\n');
        for (int[] e : edges) sb.append(e[0]).append(' ').append(e[1]).append('\n');
        System.out.print(sb);
    }
}
