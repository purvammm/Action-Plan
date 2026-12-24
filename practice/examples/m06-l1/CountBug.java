// The "fix the bug" task of lesson 6.1: counting pairs i < j with a[i] + a[j] <= limit.
public class CountBug {
    static long buggy(int[] a, int limit) {
        long count = 0;
        int left = 0, right = a.length - 1;
        while (left < right) {
            if (a[left] + a[right] <= limit) {
                count += right - left + 1;
                left++;
            } else {
                right--;
            }
        }
        return count;
    }

    static long fixed(int[] a, int limit) {
        long count = 0;
        int left = 0, right = a.length - 1;
        while (left < right) {
            if (a[left] + a[right] <= limit) {
                count += right - left;
                left++;
            } else {
                right--;
            }
        }
        return count;
    }

    public static void main(String[] args) {
        int[] a = {1, 2, 3, 4};
        System.out.println("buggy: " + buggy(a, 5) + ", fixed: " + fixed(a, 5));
    }
}
