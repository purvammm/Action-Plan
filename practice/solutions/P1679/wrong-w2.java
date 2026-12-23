// Wrong version w2 of P1679: A set instead of counts (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int maxOperations(int[] nums, int k) {
        Set<Integer> waiting = new HashSet<>();
        int ops = 0;
        for (int x : nums) {
            if (waiting.remove(k - x)) ops++;          // takes a partner if one is waiting
            else waiting.add(x);                       // a second waiting copy of x is lost
        }
        return ops;
    }
}
