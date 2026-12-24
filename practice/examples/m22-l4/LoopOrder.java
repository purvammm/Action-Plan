public class LoopOrder {
    // The Try it values: combinations and sequences of tokens {1, 2, 5} for a fare of 5, and the
    // separating test for the 0/1 loop: one parcel of weight 2 and value 15, capacity 7.
    public static void main(String[] args) {
        int[] tokens = {1, 2, 5};
        int fare = 5;
        long[] comb = new long[fare + 1], seq = new long[fare + 1];
        comb[0] = seq[0] = 1;
        for (int t : tokens) for (int s = t; s <= fare; s++) comb[s] += comb[s - t];
        for (int s = 1; s <= fare; s++) for (int t : tokens) if (t <= s) seq[s] += seq[s - t];
        System.out.println("tokens {1, 2, 5}, fare 5: " + comb[fare] + " combinations, " + seq[fare] + " sequences");

        int w = 2, v = 15, cap = 7;
        int[] down = new int[cap + 1], up = new int[cap + 1];
        for (int c = cap; c >= w; c--) down[c] = Math.max(down[c], v + down[c - w]);
        for (int c = w; c <= cap; c++) up[c] = Math.max(up[c], v + up[c - w]);
        System.out.println("one parcel 2/15, capacity 7: downwards " + down[cap] + ", upwards " + up[cap]);
    }
}
