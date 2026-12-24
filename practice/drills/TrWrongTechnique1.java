import java.util.HashMap;
import java.util.Map;

public class TrWrongTechnique1 {
    // Count the stretches (subarrays) whose sum is exactly k.
    static int windowCount(int[] a, int k) {
        int left = 0, sum = 0, count = 0;
        for (int right = 0; right < a.length; right++) {
            sum += a[right];
            while (sum > k && left <= right) sum -= a[left++];
            if (sum == k) count++;
        }
        return count;
    }

    static int prefixCount(int[] a, int k) {
        Map<Integer, Integer> seen = new HashMap<>();
        seen.put(0, 1);
        int sum = 0, count = 0;
        for (int x : a) {
            sum += x;
            count += seen.getOrDefault(sum - k, 0);
            seen.merge(sum, 1, Integer::sum);
        }
        return count;
    }

    public static void main(String[] args) {
        int[] boarding = {1, 2, 1, 3};
        int[] netChange = {3, -1, 1, 2};
        System.out.println(windowCount(boarding, 3) + " " + prefixCount(boarding, 3));
        System.out.println(windowCount(netChange, 3) + " " + prefixCount(netChange, 3));
    }
}
