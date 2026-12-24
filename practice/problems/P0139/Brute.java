import java.util.*;

class Brute {
    // Tries every way to cut s into pieces (a bit mask over the n - 1 gaps between letters) and checks
    // that every piece is a dictionary word. 2^(n-1) cuttings: fine for strings of up to 20 letters.
    public boolean wordBreak(String s, List<String> wordDict) {
        Set<String> words = new HashSet<>(wordDict);
        int n = s.length();
        for (int mask = 0; mask < (1 << (n - 1)); mask++) {
            int start = 0;
            boolean ok = true;
            for (int gap = 0; gap < n && ok; gap++) {
                boolean cutHere = gap == n - 1 || (mask >> gap & 1) == 1;   // a piece ends after letter gap
                if (!cutHere) continue;
                ok = words.contains(s.substring(start, gap + 1));
                start = gap + 1;
            }
            if (ok) return true;
        }
        return false;
    }
}
