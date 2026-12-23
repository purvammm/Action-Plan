// Wrong version w4 of P0049: Checking each word against every group (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<List<String>> groupAnagrams(String[] strs) {
        List<List<String>> groups = new ArrayList<>();
        for (String word : strs) {
            List<String> home = null;
            for (List<String> g : groups) {
                if (isAnagram(g.get(0), word)) { home = g; break; }   // one check per existing group
            }
            if (home == null) { home = new ArrayList<>(); groups.add(home); }
            home.add(word);
        }
        return groups;
    }

    private boolean isAnagram(String a, String b) {
        if (a.length() != b.length()) return false;
        int[] count = new int[26];
        for (int i = 0; i < a.length(); i++) { count[a.charAt(i) - 'a']++; count[b.charAt(i) - 'a']--; }
        for (int x : count) if (x != 0) return false;
        return true;
    }
}
