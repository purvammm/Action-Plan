public class StuckLoop {
    // The guard asks "is nums[i] at its own index?". With a duplicate, the answer stays "no"
    // after swapping two equal values, so the loop never ends. A step cap stops this demo.
    static String buggy(int[] nums) {
        int n = nums.length, steps = 0;
        for (int i = 0; i < n; i++) {
            while (nums[i] >= 1 && nums[i] <= n && nums[i] != i + 1) {
                if (++steps > 1000) return "stuck at i = " + i + " after 1000 swaps";
                int home = nums[i] - 1, t = nums[home];
                nums[home] = nums[i];
                nums[i] = t;
            }
        }
        for (int i = 0; i < n; i++) if (nums[i] != i + 1) return "answer " + (i + 1);
        return "answer " + (n + 1);
    }

    // The fixed guard asks "does the home of nums[i] already hold that value?".
    static String fixed(int[] nums) {
        int n = nums.length;
        for (int i = 0; i < n; i++) {
            while (nums[i] >= 1 && nums[i] <= n && nums[nums[i] - 1] != nums[i]) {
                int home = nums[i] - 1, t = nums[home];
                nums[home] = nums[i];
                nums[i] = t;
            }
        }
        for (int i = 0; i < n; i++) if (nums[i] != i + 1) return "answer " + (i + 1);
        return "answer " + (n + 1);
    }

    public static void main(String[] args) {
        System.out.println("buggy: " + buggy(new int[]{1, 1}));
        System.out.println("fixed: " + fixed(new int[]{1, 1}));
    }
}
