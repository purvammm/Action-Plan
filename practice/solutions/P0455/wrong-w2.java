// Wrong version w2 of P0455: Pairing the sorted arrays index by index (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int findContentChildren(int[] g, int[] s) {
        Arrays.sort(g);
        Arrays.sort(s);
        int count = 0;
        for (int i = 0; i < Math.min(g.length, s.length); i++)
            if (s[i] >= g[i]) count++;                    // the i-th smallest cookie for the i-th least greedy child
        return count;
    }
}
