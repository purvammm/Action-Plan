// Wrong version w1 of P0455: Giving each child the largest cookie (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int findContentChildren(int[] g, int[] s) {
        Arrays.sort(g);
        Arrays.sort(s);
        int count = 0, big = s.length - 1;                // the largest cookie left
        for (int child = 0; child < g.length && big >= 0; child++) {
            if (s[big] >= g[child]) {                     // the biggest cookie surely makes the child content
                count++;
                big--;
            }
        }
        return count;
    }
}
