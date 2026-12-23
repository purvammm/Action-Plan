// Wrong version w4 of P0438: Filling the first window without checking the lengths (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<Integer> findAnagrams(String s, String p) {
        List<Integer> starts = new ArrayList<>();
        int n = s.length(), m = p.length();
        int[] need = new int[26], window = new int[26];
        for (int i = 0; i < m; i++) {
            need[p.charAt(i) - 'a']++;
            window[s.charAt(i) - 'a']++;          // reads s[i] for every i < m
        }
        if (Arrays.equals(window, need)) starts.add(0);
        for (int i = m; i < n; i++) {
            window[s.charAt(i) - 'a']++;
            window[s.charAt(i - m) - 'a']--;
            if (Arrays.equals(window, need)) starts.add(i - m + 1);
        }
        return starts;
    }
}
