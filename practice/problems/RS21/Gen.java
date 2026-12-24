import java.util.*;

// Prints one input for Earliest Arrival. Arguments: mode n m seed.
//   bands:  stations in 100 bands; three quarters of the services run from band b to band b + 1
//           inside time window b, so every later band can be caught; the rest leave at random
//           minutes; the journey goes from station 1 at minute 0 to station n
//   chain:  a route through all n stations in random order, listed from its last service to its
//           first, plus services that leave every station before anyone can be there
//   hub:    stations 2..k are reached in turn, and each improves the arrival at one hub station
//           (k - 1 times in all); the hub then has all the remaining services leaving it
public class Gen {
    public static void main(String[] args) {
        String mode = args[0];
        int n = Integer.parseInt(args[1]), m = Integer.parseInt(args[2]);
        Random rnd = new Random(Long.parseLong(args[3]));
        List<int[]> services = new ArrayList<>(m);
        int source, target, start = 0;
        switch (mode) {
            case "bands" -> {
                int bands = 100, per = n / bands, width = 10_000_000;
                source = 1;
                target = n;
                for (int i = 0; i < m; i++) {
                    if (i % 4 == 3) {                             // a quarter at random minutes
                        int u = 1 + rnd.nextInt(n), v = 1 + rnd.nextInt(n - 1);
                        if (v >= u) v++;
                        int dep = rnd.nextInt(999_000_000);
                        services.add(new int[]{u, v, dep, dep + 1 + rnd.nextInt(width)});
                        continue;
                    }
                    int b = rnd.nextInt(bands - 1);               // band b to band b + 1
                    int u = i < 8 ? 1 : 1 + b * per + rnd.nextInt(per);
                    if (i < 8) b = 0;
                    int v = 1 + (b + 1) * per + rnd.nextInt(per);
                    int dep = b * width + rnd.nextInt(width / 2);
                    int arr = b * width + width / 2 + rnd.nextInt(width / 2);
                    services.add(new int[]{u, v, dep, arr});
                }
            }
            case "chain" -> {
                int[] perm = new int[n];
                for (int i = 0; i < n; i++) perm[i] = i + 1;
                for (int i = n - 1; i > 0; i--) { int j = rnd.nextInt(i + 1); int x = perm[i]; perm[i] = perm[j]; perm[j] = x; }
                source = perm[0];
                target = perm[n - 1];
                int[] reach = new int[n + 1];                    // the minute the route reaches each station
                List<int[]> route = new ArrayList<>();
                int time = 0;
                for (int i = 0; i + 1 < n; i++) {
                    int dep = time + rnd.nextInt(6), arr = dep + 1 + rnd.nextInt(5);
                    route.add(new int[]{perm[i], perm[i + 1], dep, arr});
                    reach[perm[i + 1]] = arr;
                    time = arr;
                }
                for (int i = route.size(); i < m; i++) {         // services nobody can catch
                    int u = perm[1 + rnd.nextInt(n - 1)], v = 1 + rnd.nextInt(n - 1);
                    if (v >= u) v++;
                    int dep = rnd.nextInt(reach[u]);
                    services.add(new int[]{u, v, dep, dep + 1 + rnd.nextInt(1_000_000)});
                }
                Collections.reverse(route);                       // the worst order for repeated passes
                services.addAll(route);
            }
            case "hub" -> {
                int k = m / 4, hub = n;
                source = 1;
                for (int i = 2; i <= k + 1; i++) services.add(new int[]{1, i, 0, i});          // reach i at minute i
                for (int i = 2; i <= k + 1; i++) services.add(new int[]{i, hub, i, 1_000_000_000 - 2 - i});
                int first = k + 2, count = hub - first;
                target = first + count / 2;
                services.add(new int[]{hub, target, 999_999_998, 999_999_999});
                while (services.size() < m) {
                    int v = first + rnd.nextInt(count);
                    services.add(new int[]{hub, v, 999_999_998, 999_999_999});
                }
                Collections.shuffle(services, rnd);
            }
            default -> throw new IllegalArgumentException("unknown mode " + mode);
        }
        StringBuilder sb = new StringBuilder();
        sb.append(n).append(' ').append(services.size()).append('\n');
        sb.append(source).append(' ').append(target).append(' ').append(start).append('\n');
        for (int[] x : services) sb.append(x[0]).append(' ').append(x[1]).append(' ').append(x[2]).append(' ').append(x[3]).append('\n');
        System.out.print(sb);
    }
}
