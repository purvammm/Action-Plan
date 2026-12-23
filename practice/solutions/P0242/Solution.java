class Solution {
    public boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) return false;          // different lengths can never match
        int[] count = new int[26];                            // one slot per letter 'a'..'z'
        // Invariant: after i steps, count[c] = (copies of letter c in s[0..i)) - (copies in t[0..i)).
        for (int i = 0; i < s.length(); i++) {
            count[s.charAt(i) - 'a']++;
            count[t.charAt(i) - 'a']--;
            Trace.row("i", i, "s[i]", s.charAt(i), "t[i]", t.charAt(i), "non-zero slots", java.util.stream.IntStream.range(0, 26).filter(c -> count[c] != 0).boxed().collect(java.util.stream.Collectors.toMap(c -> (char) ('a' + c), c -> count[c], (x, y) -> x, java.util.TreeMap::new))); // @trace
        }
        for (int c : count) {
            if (c != 0) return false;                         // some letter appears more often in one string
        }
        return true;
    }
}
