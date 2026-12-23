// Wrong version w3 of P0167: A HashMap that inserts before it looks up (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] twoSum(int[] numbers, int target) {
        Map<Integer, Integer> indexOf = new HashMap<>();
        for (int i = 0; i < numbers.length; i++) {
            indexOf.put(numbers[i], i);
            Integer j = indexOf.get(target - numbers[i]);
            if (j != null) return new int[]{Math.min(i, j) + 1, Math.max(i, j) + 1};
        }
        return new int[0];
    }
}
