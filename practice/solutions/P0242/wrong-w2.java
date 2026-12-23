// Wrong version w2 of P0242: Checking that each letter occurs, not how often (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) return false;
        for (char c : s.toCharArray()) {
            if (t.indexOf(c) < 0) return false;   // only asks whether c occurs in t at all
        }
        return true;
    }
}
