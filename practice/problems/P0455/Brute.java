class Brute {
    // Tries every way to hand out the cookies: each child either gets an unused cookie that fits
    // or gets nothing. Exponential, fine for the stress test's tiny inputs.
    public int findContentChildren(int[] g, int[] s) {
        return best(g, s, 0, new boolean[s.length]);
    }

    private int best(int[] g, int[] s, int child, boolean[] used) {
        if (child == g.length) return 0;
        int result = best(g, s, child + 1, used);         // this child gets nothing
        for (int c = 0; c < s.length; c++) {
            if (used[c] || s[c] < g[child]) continue;
            used[c] = true;
            result = Math.max(result, 1 + best(g, s, child + 1, used));
            used[c] = false;
        }
        return result;
    }
}
