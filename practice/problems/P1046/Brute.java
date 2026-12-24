import java.util.*;

class Brute {
    // Re-sort the remaining stones before every smash: O(n^2 log n), obviously faithful to the rules.
    public int lastStoneWeight(int[] stones) {
        List<Integer> left = new ArrayList<>();
        for (int s : stones) left.add(s);
        while (left.size() > 1) {
            Collections.sort(left);
            int y = left.remove(left.size() - 1);
            int x = left.remove(left.size() - 1);
            if (y != x) left.add(y - x);
        }
        return left.isEmpty() ? 0 : left.get(0);
    }
}
