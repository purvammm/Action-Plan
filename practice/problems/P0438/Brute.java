import java.util.*;

class Brute {
    // Sort every window and compare it with the sorted pattern: O(n * m log m) time.
    public List<Integer> findAnagrams(String s, String p) {
        char[] want = p.toCharArray();
        Arrays.sort(want);
        List<Integer> starts = new ArrayList<>();
        for (int i = 0; i + p.length() <= s.length(); i++) {
            char[] w = s.substring(i, i + p.length()).toCharArray();
            Arrays.sort(w);
            if (Arrays.equals(w, want)) starts.add(i);
        }
        return starts;
    }
}
