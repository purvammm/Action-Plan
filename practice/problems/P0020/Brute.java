class Brute {
    // A valid string always contains an adjacent pair "()", "[]" or "{}" (its innermost pair), and
    // removing that pair keeps it valid. So remove pairs until none is left: O(n^2) time.
    public boolean isValid(String s) {
        String prev;
        do {
            prev = s;
            s = s.replace("()", "").replace("[]", "").replace("{}", "");
        } while (!s.equals(prev));
        return s.isEmpty();
    }
}
