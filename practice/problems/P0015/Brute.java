import java.util.*;

class Brute {
    // Every triple of positions, with a set of sorted value triples to drop duplicates: O(n^3) time.
    public List<List<Integer>> threeSum(int[] nums) {
        Set<List<Integer>> found = new LinkedHashSet<>();
        int n = nums.length;
        for (int i = 0; i < n; i++)
            for (int j = i + 1; j < n; j++)
                for (int k = j + 1; k < n; k++)
                    if (nums[i] + nums[j] + nums[k] == 0) {
                        int[] t = {nums[i], nums[j], nums[k]};
                        Arrays.sort(t);
                        found.add(List.of(t[0], t[1], t[2]));
                    }
        return new ArrayList<>(found);
    }
}
