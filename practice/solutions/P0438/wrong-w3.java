// Wrong version w3 of P0438: Recounting every window with a HashMap (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<Integer> findAnagrams(String s, String p) {
        Map<Character, Integer> need = new HashMap<>();
        for (char c : p.toCharArray()) need.merge(c, 1, Integer::sum);
        List<Integer> starts = new ArrayList<>();
        int m = p.length();
        for (int i = 0; i + m <= s.length(); i++) {
            Map<Character, Integer> window = new HashMap<>();
            for (int j = i; j < i + m; j++) window.merge(s.charAt(j), 1, Integer::sum);
            if (window.equals(need)) starts.add(i);
        }
        return starts;
    }
}
