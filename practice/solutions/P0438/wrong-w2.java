// Wrong version w2 of P0438: Recording where the window ends (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public List<Integer> findAnagrams(String s, String p) {
        List<Integer> starts = new ArrayList<>();
        int n = s.length(), m = p.length();
        int[] need = new int[26], window = new int[26];
        for (int i = 0; i < m; i++) need[p.charAt(i) - 'a']++;
        // Invariant: after the step for right, window holds the letter counts of the last m letters
        // read, s[right - m + 1..right] (all of s[0..right] while the window is still filling up).
        for (int right = 0; right < n; right++) {
            window[s.charAt(right) - 'a']++;                          // s[right] enters
            if (right >= m) window[s.charAt(right - m) - 'a']--;      // s[right - m] leaves
            if (right >= m - 1 && Arrays.equals(window, need)) starts.add(right);
        }
        return starts;
    }
}
