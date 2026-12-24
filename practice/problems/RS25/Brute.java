class Brute {
    // Tries every set of stops of the shorter list as the stops to keep (a bit mask), checks that they
    // appear in the same order in the other list, and keeps the largest such set. Every other stop is
    // one deletion or one insertion. 2^min(n, m) sets: short lists only.
    public int minEdits(String[] oldStops, String[] newStops) {
        boolean swap = oldStops.length > newStops.length;
        String[] a = swap ? newStops : oldStops, b = swap ? oldStops : newStops;
        int kept = 0;
        for (int mask = 0; mask < (1 << a.length); mask++) {
            if (Integer.bitCount(mask) <= kept) continue;
            int j = 0;
            boolean inOrder = true;
            for (int i = 0; i < a.length && inOrder; i++) {
                if ((mask >> i & 1) == 0) continue;
                while (j < b.length && !b[j].equals(a[i])) j++;
                if (j == b.length) inOrder = false;
                else j++;
            }
            if (inOrder) kept = Integer.bitCount(mask);
        }
        return oldStops.length + newStops.length - 2 * kept;
    }
}
