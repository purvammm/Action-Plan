import java.util.*;

/**
 * Lesson 20.6 · currency conversions, for a Rail Saathi booking paid by an overseas card. Rates
 * multiply along a chain of conversions, and logarithms turn products into sums: the best rate
 * from INR to EUR is the shortest path with weights -log(rate). A rate above 1 gives a negative
 * weight, so Dijkstra is out and Bellman-Ford is in; a loop whose rates multiply to more than 1
 * is a negative cycle, which round n of Bellman-Ford detects.
 */
public class BestRate {
    static final String[] CUR = {"INR", "USD", "EUR", "GBP", "AED"};

    public static void main(String[] args) {
        double[][] rates = {                                           // {from, to, rate}
            {0, 1, 0.0120}, {0, 4, 0.0441}, {4, 1, 0.2723}, {1, 2, 0.9210},
            {4, 2, 0.2500}, {1, 3, 0.7900}, {3, 2, 1.1700}, {2, 0, 90.00}
        };
        report(rates);
        rates[6][2] = 1.1800;                                          // GBP -> EUR becomes slightly better
        System.out.println("after GBP -> EUR becomes 1.18:");
        report(rates);
    }

    static void report(double[][] rates) {
        int n = CUR.length;
        double[] dist = new double[n];
        int[] parent = new int[n];
        Arrays.fill(dist, Double.POSITIVE_INFINITY);
        Arrays.fill(parent, -1);
        dist[0] = 0;
        int changedIn = 0;
        for (int round = 1; round <= n; round++) {
            boolean changed = false;
            for (double[] r : rates) {
                int u = (int) r[0], v = (int) r[1];
                double w = -Math.log(r[2]);
                if (dist[u] + w < dist[v] - 1e-12) { dist[v] = dist[u] + w; parent[v] = u; changed = true; }
            }
            if (!changed) break;
            changedIn = round;
        }
        if (changedIn == n) {
            System.out.println("round " + n + " still improves: some loop of conversions multiplies money (arbitrage)");
            return;
        }
        List<String> chain = new ArrayList<>();
        for (int v = 2; v != -1; v = parent[v]) chain.add(CUR[v]);
        Collections.reverse(chain);
        System.out.printf("best INR -> EUR: %.6f per rupee via %s%n", Math.exp(-dist[2]), String.join(" -> ", chain));
        System.out.printf("direct chain INR -> USD -> EUR: %.6f%n", 0.0120 * 0.9210);
    }
}
