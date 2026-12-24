// Wrong version w2 of P1046: Sorting once and appending the remainder (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int lastStoneWeight(int[] stones) {
        List<Integer> left = new ArrayList<>();
        for (int stone : stones) left.add(stone);
        Collections.sort(left);                          // sorted once, before the loop
        while (left.size() > 1) {
            int y = left.remove(left.size() - 1);
            int x = left.remove(left.size() - 1);
            if (y != x) left.add(y - x);                 // appended at the end: no longer sorted
        }
        return left.isEmpty() ? 0 : left.get(0);
    }
}
