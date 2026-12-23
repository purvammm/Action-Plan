class Brute {
    // Replays the statement: delete the first pair of equal neighbours, then rescan from the
    // start. Up to n/2 deletions, each with an O(n) scan and shift: O(n^2), fine for small inputs.
    public String removeDuplicates(String s) {
        StringBuilder sb = new StringBuilder(s);
        int i = 0;
        while (i + 1 < sb.length()) {
            if (sb.charAt(i) == sb.charAt(i + 1)) {
                sb.delete(i, i + 2);
                i = 0;
            } else {
                i++;
            }
        }
        return sb.toString();
    }
}
