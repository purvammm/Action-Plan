class Brute {
    // Builds the rows as strings, exactly as the statement describes. Every row starts with the
    // row above it (row 2 = 01 starts with row 1 = 0, and expanding preserves that), so it may
    // stop at the first row that is long enough to contain position k. Exponential in general,
    // fine for the small k of the visible, hidden and stress tests.
    public int kthGrammar(int n, int k) {
        String row = "0";
        for (int r = 2; r <= n && row.length() < k; r++) {
            StringBuilder next = new StringBuilder(2 * row.length());
            for (int i = 0; i < row.length(); i++) next.append(row.charAt(i) == '0' ? "01" : "10");
            row = next.toString();
        }
        return row.charAt(k - 1) - '0';
    }
}
