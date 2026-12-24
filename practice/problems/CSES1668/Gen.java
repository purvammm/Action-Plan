import java.util.*;

// Prints one class. Arguments: kind n m seed. The performance tests compare a hash of the output,
// so every kind has exactly one valid answer once each group's lowest-numbered pupil is in team 1.
//   bip    one connected group: a random tree plus random friendships across the tree's two
//          sides, m friendships in all
//   odd    the same, but the last friendship joins two pupils of the same side (IMPOSSIBLE)
//   path   the chain 1 - 2 - ... - n (m = n - 1)
//   pairs  pupils 2i - 1 and 2i are friends, nothing else (m = n / 2 groups of two)
// Friendships are printed in random order, each with its two pupils in random order.
public class Gen {
    public static void main(String[] args) {
        String kind = args[0];
        int n = Integer.parseInt(args[1]), m = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        List<int[]> edges = new ArrayList<>();
        switch (kind) {
            case "bip", "odd" -> {
                int[] side = new int[n + 1];
                Set<Long> used = new HashSet<>();
                side[1] = 1;
                for (int v = 2; v <= n; v++) {
                    int p = 1 + rnd.nextInt(v - 1);
                    side[v] = 3 - side[p];
                    edges.add(new int[]{p, v});
                    used.add(key(p, v, n));
                }
                int across = kind.equals("odd") ? m - 1 : m;
                while (edges.size() < across) {
                    int x = 1 + rnd.nextInt(n), y = 1 + rnd.nextInt(n);
                    if (side[x] == side[y] || !used.add(key(x, y, n))) continue;
                    edges.add(new int[]{x, y});
                }
                Collections.shuffle(edges, rnd);
                if (kind.equals("odd")) {
                    while (true) {
                        int x = 1 + rnd.nextInt(n), y = 1 + rnd.nextInt(n);
                        if (x == y || side[x] != side[y] || !used.add(key(x, y, n))) continue;
                        edges.add(new int[]{x, y});        // the friendship that makes it impossible
                        break;
                    }
                }
            }
            case "path" -> {
                for (int v = 1; v < n; v++) edges.add(new int[]{v, v + 1});
                Collections.shuffle(edges, rnd);
            }
            case "pairs" -> {
                for (int v = 1; v + 1 <= n; v += 2) edges.add(new int[]{v, v + 1});
                Collections.shuffle(edges, rnd);
            }
            default -> throw new IllegalArgumentException("unknown kind " + kind);
        }
        StringBuilder out = new StringBuilder();
        out.append(n).append(' ').append(edges.size()).append('\n');
        for (int[] e : edges) {
            if (rnd.nextBoolean()) out.append(e[0]).append(' ').append(e[1]).append('\n');
            else out.append(e[1]).append(' ').append(e[0]).append('\n');
        }
        System.out.print(out);
    }

    static long key(int x, int y, int n) { return (long) Math.min(x, y) * (n + 1) + Math.max(x, y); }
}
