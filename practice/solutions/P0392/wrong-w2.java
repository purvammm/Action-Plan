// Wrong version w2 of P0392: Checking which letters occur, not their order (generated from the reference by tools/run-java.mjs)
class Solution {
    public boolean isSubsequence(String s, String t) {
        for (char c : s.toCharArray())
            if (t.indexOf(c) < 0) return false;      // only asks whether c occurs somewhere in t
        return true;
    }
}
