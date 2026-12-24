import java.util.Random;

// Quickselect with duplicates (lesson 7.4, Try it): equal fares occupy separate positions.
public class KthCheck {
    static int kthLargest(int[] nums, int k, Random rnd) {
        int target = nums.length - k, lo = 0, hi = nums.length - 1;
        while (true) {
            int pivot = nums[lo + rnd.nextInt(hi - lo + 1)];
            int lt = lo, i = lo, gt = hi;
            while (i <= gt) {
                if (nums[i] < pivot) swap(nums, lt++, i++);
                else if (nums[i] > pivot) swap(nums, i, gt--);
                else i++;
            }
            if (target < lt) hi = lt - 1;
            else if (target > gt) lo = gt + 1;
            else return pivot;
        }
    }

    static void swap(int[] a, int i, int j) { int t = a[i]; a[i] = a[j]; a[j] = t; }

    public static void main(String[] args) {
        int[] fares = {1200, 450, 1750, 450, 3100, 980, 1200, 2600};
        for (int k = 1; k <= fares.length; k++)
            System.out.print((k == 1 ? "" : " ") + "k=" + k + ":" + kthLargest(fares.clone(), k, new Random(k)));
        System.out.println();
    }
}
