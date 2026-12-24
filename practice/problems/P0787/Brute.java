import java.util.*;

class Brute {
    // Try every route of at most k + 1 flights from src (cities may repeat), keeping the cheapest
    // that ends at dst. Exponential, but obviously correct for the small stress inputs.
    private int best;

    public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
        best = Integer.MAX_VALUE;
        walk(flights, src, dst, k + 1, 0);
        return best == Integer.MAX_VALUE ? -1 : best;
    }

    private void walk(int[][] flights, int city, int dst, int flightsLeft, int price) {
        if (city == dst) best = Math.min(best, price);
        if (flightsLeft == 0) return;
        for (int[] f : flights) if (f[0] == city) walk(flights, f[1], dst, flightsLeft - 1, price + f[2]);
    }
}
