import java.util.*;

class Solution {
    public int findContentChildren(int[] g, int[] s) {
        Arrays.sort(g);                                   // least greedy child first
        Arrays.sort(s);                                   // smallest cookie first
        int child = 0;                                    // children 0..child-1 are content
        // Invariant: the child least greedy children are content, each with a different scanned cookie,
        // and every scanned cookie that was not given away fits none of the children still waiting.
        for (int cookie = 0; cookie < s.length && child < g.length; cookie++) {
            Trace.row("s[cookie]", s[cookie], "g[child]", g[child], "fits", s[cookie] >= g[child], "content", s[cookie] >= g[child] ? child + 1 : child); // @trace
            if (s[cookie] >= g[child]) child++;          // the smallest cookie that fits goes to the least greedy child
        }
        return child;
    }
}
