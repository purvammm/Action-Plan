import java.util.Random;

// Go deeper, lesson 6.4: for "longest run with at most k zeros", shrinking with if instead of
// while never changes the answer, because the window then slides at its best length so far.
public class NonShrinking {
    static int withWhile(int[] a, int k) {
        int left = 0, zeros = 0, best = 0;
        for (int right = 0; right < a.length; right++) {
            if (a[right] == 0) zeros++;
            while (zeros > k) {
                if (a[left] == 0) zeros--;
                left++;
            }
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    static int withIf(int[] a, int k) {
        int left = 0, zeros = 0, best = 0;
        for (int right = 0; right < a.length; right++) {
            if (a[right] == 0) zeros++;
            if (zeros > k) {
                if (a[left] == 0) zeros--;
                left++;
            }
            best = Math.max(best, right - left + 1);
        }
        return best;
    }

    public static void main(String[] args) {
        Random rnd = new Random(5);
        int trials = 200_000, mismatches = 0;
        for (int t = 0; t < trials; t++) {
            int[] a = new int[rnd.nextInt(12)];
            for (int i = 0; i < a.length; i++) a[i] = rnd.nextInt(2);
            int k = rnd.nextInt(4);
            if (withWhile(a, k) != withIf(a, k)) mismatches++;
        }
        System.out.println(trials + " random 0/1 arrays, mismatches: " + mismatches);
    }
}
