class Brute {
    // Starts everyone at 1 and keeps raising any child who breaks a rule to one more than the
    // neighbour, until no rule is broken. Every raise is forced in any valid assignment, so the
    // result is the smallest valid one. Up to n sweeps of n children: O(n^2).
    public int candy(int[] ratings) {
        int n = ratings.length;
        int[] c = new int[n];
        java.util.Arrays.fill(c, 1);
        boolean changed = true;
        while (changed) {
            changed = false;
            for (int i = 0; i < n; i++) {
                if (i > 0 && ratings[i] > ratings[i - 1] && c[i] <= c[i - 1]) { c[i] = c[i - 1] + 1; changed = true; }
                if (i + 1 < n && ratings[i] > ratings[i + 1] && c[i] <= c[i + 1]) { c[i] = c[i + 1] + 1; changed = true; }
            }
        }
        int total = 0;
        for (int x : c) total += x;
        return total;
    }
}
