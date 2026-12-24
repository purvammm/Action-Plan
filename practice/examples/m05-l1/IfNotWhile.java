public class IfNotWhile {
    // Cyclic placement with one swap per index (if) or with as many as needed (while).
    static int firstMissingPositive(int[] nums, boolean loop) {
        int n = nums.length;
        for (int i = 0; i < n; i++) {
            do {
                if (!(nums[i] >= 1 && nums[i] <= n && nums[nums[i] - 1] != nums[i])) break;
                int home = nums[i] - 1, t = nums[home];
                nums[home] = nums[i];
                nums[i] = t;
            } while (loop);
        }
        for (int i = 0; i < n; i++) if (nums[i] != i + 1) return i + 1;
        return n + 1;
    }

    public static void main(String[] args) {
        System.out.println("if:    " + firstMissingPositive(new int[]{3, 4, -1, 1}, false));
        System.out.println("while: " + firstMissingPositive(new int[]{3, 4, -1, 1}, true));
    }
}
