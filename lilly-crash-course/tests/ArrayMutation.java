import java.util.Arrays;
import java.util.Random;

/** Special Exercise 1 in Java: buggy, brute-force (copy) and O(n) versions. */
public class ArrayMutation {

    static int bestSumBuggy(int[] arr, int k) {
        int best = 0;
        for (int i = 0; i < arr.length; i++) {
            arr[i] += k;                          // BUG: never undone
            int total = 0;
            for (int j = 0; j < arr.length - 1; j++) {
                total += Math.max(arr[j], arr[j + 1]);
            }
            best = Math.max(best, total);
        }
        return best;
    }

    static int bestSumBruteForce(int[] arr, int k) {
        int best = Integer.MIN_VALUE;
        for (int i = 0; i < arr.length; i++) {
            int[] trial = Arrays.copyOf(arr, arr.length);   // fresh copy per trial
            trial[i] += k;
            int total = 0;
            for (int j = 0; j < trial.length - 1; j++) {
                total += Math.max(trial[j], trial[j + 1]);
            }
            best = Math.max(best, total);
        }
        return best;
    }

    static int bestSumFast(int[] arr, int k) {
        int n = arr.length;
        if (n < 2) return 0;
        int base = 0;
        for (int j = 0; j < n - 1; j++) base += Math.max(arr[j], arr[j + 1]);
        int best = Integer.MIN_VALUE;
        for (int i = 0; i < n; i++) {
            int oldPart = 0, newPart = 0;
            if (i > 0) {
                oldPart += Math.max(arr[i - 1], arr[i]);
                newPart += Math.max(arr[i - 1], arr[i] + k);
            }
            if (i < n - 1) {
                oldPart += Math.max(arr[i], arr[i + 1]);
                newPart += Math.max(arr[i] + k, arr[i + 1]);
            }
            best = Math.max(best, base - oldPart + newPart);
        }
        return best;
    }

    public static void main(String[] args) {
        int[] data = {5, 5, 5, 5};
        int buggy = bestSumBuggy(Arrays.copyOf(data, 4), 10);
        int brute = bestSumBruteForce(data, 10);
        int fast = bestSumFast(data, 10);
        if (buggy != 45 || brute != 35 || fast != 35) throw new AssertionError(buggy + " " + brute + " " + fast);
        Random rnd = new Random(7);
        for (int t = 0; t < 3000; t++) {
            int n = 1 + rnd.nextInt(9);
            int[] a = new int[n];
            for (int i = 0; i < n; i++) a[i] = rnd.nextInt(41) - 20;
            int k = rnd.nextInt(16);
            if (bestSumBruteForce(a, k) != bestSumFast(a, k)) throw new AssertionError(Arrays.toString(a) + " k=" + k);
        }
        System.out.println("ArrayMutation.java: buggy=" + buggy + ", brute=" + brute + ", fast=" + fast + "; 3000 random cases agree");
    }
}
