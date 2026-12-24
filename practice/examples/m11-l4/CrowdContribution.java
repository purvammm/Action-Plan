import java.util.ArrayDeque;
import java.util.Random;

// Lesson 11.4: the contribution technique on daily crowd counts. Instead of listing all
// n(n + 1)/2 stretches of days and finding the busiest day of each, count for every day the
// stretches in which it is the busiest, and add crowd × count. With equal crowds a stretch has two
// candidate busiest days, so exactly one boundary must be strict: here the left one stops only at a
// strictly bigger crowd and the right one stops at a bigger or equal crowd, so the rightmost copy of
// the maximum owns the stretch.
public class CrowdContribution {
    // prev[i]: the nearest index to the left that blocks i (bigger, or bigger-or-equal when
    // stopAtEqual), or -1. Monotonic stack: pop what does not block, the top that is left blocks.
    static int[] leftBlock(int[] a, boolean stopAtEqual) {
        int n = a.length;
        int[] prev = new int[n];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && (stopAtEqual ? a[stack.peek()] < a[i] : a[stack.peek()] <= a[i])) stack.pop();
            prev[i] = stack.isEmpty() ? -1 : stack.peek();
            stack.push(i);
        }
        return prev;
    }

    // next[i]: the nearest index to the right that blocks i, or n.
    static int[] rightBlock(int[] a, boolean stopAtEqual) {
        int n = a.length;
        int[] next = new int[n];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = n - 1; i >= 0; i--) {
            while (!stack.isEmpty() && (stopAtEqual ? a[stack.peek()] < a[i] : a[stack.peek()] <= a[i])) stack.pop();
            next[i] = stack.isEmpty() ? n : stack.peek();
            stack.push(i);
        }
        return next;
    }

    // Sum over all stretches of the biggest crowd: a[i] is the maximum of (i - prev[i]) * (next[i] - i) stretches.
    static long sumOfMaxima(int[] a, boolean leftStopsAtEqual, boolean rightStopsAtEqual) {
        int[] prev = leftBlock(a, leftStopsAtEqual), next = rightBlock(a, rightStopsAtEqual);
        long total = 0;
        for (int i = 0; i < a.length; i++) total += (long) a[i] * (i - prev[i]) * (next[i] - i);
        return total;
    }

    static long slowSumOfMaxima(int[] a) {
        long total = 0;
        for (int l = 0; l < a.length; l++) {
            int max = Integer.MIN_VALUE;
            for (int r = l; r < a.length; r++) {
                max = Math.max(max, a[r]);
                total += max;
            }
        }
        return total;
    }

    public static void main(String[] args) {
        int[] crowd = {3, 1, 3, 2};
        int[] prev = leftBlock(crowd, false), next = rightBlock(crowd, true);
        System.out.println("crowd " + java.util.Arrays.toString(crowd));
        System.out.println(" i  crowd  left  right  stretches  contribution");
        for (int i = 0; i < crowd.length; i++) {
            int left = i - prev[i], right = next[i] - i;
            System.out.printf("%2d  %5d  %4d  %5d  %9d  %12d%n", i, crowd[i], left, right, left * right, crowd[i] * left * right);
        }
        System.out.println("one strict, one not: " + sumOfMaxima(crowd, false, true) + "   all stretches by brute force: " + slowSumOfMaxima(crowd));
        System.out.println("both strict:         " + sumOfMaxima(crowd, false, false) + "   (the stretches with both 3s counted twice)");
        System.out.println("neither strict:      " + sumOfMaxima(crowd, true, true) + "   (those stretches counted by no one)");

        Random rnd = new Random(5);
        int wrongMixed = 0, wrongBothStrict = 0, wrongNeither = 0;
        for (int t = 0; t < 1000; t++) {
            int[] a = new int[1 + rnd.nextInt(10)];
            for (int i = 0; i < a.length; i++) a[i] = rnd.nextInt(4);          // values 0..3: many ties
            long truth = slowSumOfMaxima(a);
            if (sumOfMaxima(a, false, true) != truth) wrongMixed++;
            if (sumOfMaxima(a, false, false) != truth) wrongBothStrict++;
            if (sumOfMaxima(a, true, true) != truth) wrongNeither++;
        }
        System.out.println("wrong on 1000 random arrays: one strict " + wrongMixed + ", both strict " + wrongBothStrict + ", neither " + wrongNeither);
    }
}
