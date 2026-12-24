import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;

class HashMapPatterns {
    // Complement lookup. Invariant: before index i, seen maps each value of nums[0..i) to an
    // index where it occurs. Query first, then insert, so nums[i] never pairs with itself.
    static int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();
        for (int i = 0; i < nums.length; i++) {
            Integer j = seen.get(target - nums[i]);          // what varies: the key a later element asks for
            if (j != null) return new int[]{j, i};
            seen.put(nums[i], i);
        }
        return new int[]{-1, -1};
    }

    // Counting pairs i < j. Invariant: before x is processed, count holds how often each value
    // occurs among the earlier elements, and pairs counts every pair that ends before x.
    static long countPairsWithSum(int[] nums, int target) {
        Map<Integer, Integer> count = new HashMap<>();
        long pairs = 0;                                      // up to n(n - 1)/2: needs a long
        for (int x : nums) {
            pairs += count.getOrDefault(target - x, 0);
            count.merge(x, 1, Integer::sum);                 // insert 1, or add 1 to the old count
        }
        return pairs;
    }

    // "Seen before". Invariant: before index i, seen holds exactly the values of a[0..i).
    static int firstRepeat(int[] a) {
        Set<Integer> seen = new HashSet<>();
        for (int x : a) {
            if (!seen.add(x)) return x;                      // add is the query and the insert in one call
        }
        return -1;
    }

    // Grouping by a signature. Invariant: after each item, groups maps every signature seen so far
    // to the items with that signature, in input order. The signature must be equal exactly
    // when two items belong in the same group.
    static <T, K> List<List<T>> groupBy(List<T> items, Function<T, K> signature) {
        Map<K, List<T>> groups = new HashMap<>();
        for (T item : items) {
            groups.computeIfAbsent(signature.apply(item), k -> new ArrayList<>()).add(item);
        }
        return new ArrayList<>(groups.values());
    }

    // A frequency map with the tie rule in the comparison, never in the map's iteration order.
    static int mostFrequent(int[] a) {                       // a is not empty
        Map<Integer, Integer> count = new HashMap<>();
        for (int x : a) count.merge(x, 1, Integer::sum);
        int best = a[0];
        for (Map.Entry<Integer, Integer> e : count.entrySet()) {
            int c = e.getValue(), bc = count.get(best);
            if (c > bc || (c == bc && e.getKey() < best)) best = e.getKey();   // ties: the smaller value
        }
        return best;
    }
}
