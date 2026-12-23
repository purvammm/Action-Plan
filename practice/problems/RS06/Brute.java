class Brute {
    // Every start, extended to the right until a (k + 1)-th type appears: O(n^2) time.
    public int longestCalmStretch(String announcements, int k) {
        int n = announcements.length(), best = 0;
        for (int start = 0; start < n; start++) {
            boolean[] seen = new boolean[26];
            int distinct = 0;
            for (int end = start; end < n; end++) {
                int c = announcements.charAt(end) - 'A';
                if (!seen[c]) { seen[c] = true; distinct++; }
                if (distinct > k) break;
                best = Math.max(best, end - start + 1);
            }
        }
        return best;
    }
}
