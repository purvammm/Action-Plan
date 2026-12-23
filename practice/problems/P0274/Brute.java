class Brute {
    // Try every h from n down to 0 and count the papers with at least h citations: O(n^2).
    public int hIndex(int[] citations) {
        for (int h = citations.length; h >= 0; h--) {
            int count = 0;
            for (int c : citations) if (c >= h) count++;
            if (count >= h) return h;
        }
        return 0;
    }
}
