// The "predict" task of lesson 6.6: a window that counts subarrays with sum exactly k, run on
// arrays with negative values, against the true count. The second array is the trace input.
public class WindowCount {
    static int window(int[] a, int k) {
        int left = 0, sum = 0, count = 0;
        for (int right = 0; right < a.length; right++) {
            sum += a[right];
            while (left <= right && sum > k) sum -= a[left++];
            if (sum == k && left <= right) count++;
        }
        return count;
    }

    static int truth(int[] a, int k) {
        int count = 0;
        for (int i = 0; i < a.length; i++) {
            int s = 0;
            for (int j = i; j < a.length; j++) if ((s += a[j]) == k) count++;
        }
        return count;
    }

    public static void main(String[] args) {
        int[][] inputs = {{2, -1, 2, 1}, {3, -2, 2, 1, -1, 2}};
        for (int[] a : inputs) System.out.println("window " + window(a, 3) + ", true count " + truth(a, 3));
    }
}
