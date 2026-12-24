// Wrong version w4 of P0787: Trying every route with a DFS (generated from the reference by tools/run-java.mjs)
class Solution {
    private int best;

    public int findCheapestPrice(int n, int[][] flights, int src, int dst, int k) {
        java.util.List<java.util.List<int[]>> out = new java.util.ArrayList<>();
        for (int i = 0; i < n; i++) out.add(new java.util.ArrayList<>());
        for (int[] f : flights) out.get(f[0]).add(new int[]{f[1], f[2]});
        best = Integer.MAX_VALUE;
        walk(out, src, dst, k + 1, 0);
        return best == Integer.MAX_VALUE ? -1 : best;
    }

    private void walk(java.util.List<java.util.List<int[]>> out, int city, int dst, int flightsLeft, int price) {
        if (city == dst) { best = Math.min(best, price); return; }
        if (flightsLeft == 0) return;
        for (int[] e : out.get(city)) walk(out, e[0], dst, flightsLeft - 1, price + e[1]);
    }
}
