// Wrong version w4 of P0242: Comparing boxed counts with != (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean isAnagram(String s, String t) {
        if (s.length() != t.length()) return false;
        Map<Character, Integer> countS = new HashMap<>(), countT = new HashMap<>();
        for (char c : s.toCharArray()) countS.merge(c, 1, Integer::sum);
        for (char c : t.toCharArray()) countT.merge(c, 1, Integer::sum);
        for (char c : countS.keySet()) {
            if (countS.get(c) != countT.get(c)) return false;   // compares Integer objects
        }
        return true;
    }
}
