// Wrong version w1 of P0242: Skipping the length check (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isAnagram(String s, String t) {
        int[] count = new int[26];                            // one slot per letter 'a'..'z'
        // Invariant: after i steps, count[c] = (copies of letter c in s[0..i)) - (copies in t[0..i)).
        for (int i = 0; i < s.length(); i++) {
            count[s.charAt(i) - 'a']++;
            count[t.charAt(i) - 'a']--;
        }
        for (int c : count) {
            if (c != 0) return false;                         // some letter appears more often in one string
        }
        return true;
    }
}
