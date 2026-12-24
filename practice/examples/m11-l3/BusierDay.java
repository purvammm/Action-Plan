import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.Random;

// Lesson 11.3: four questions about daily passenger counts at Bhopal (in thousands), each answered
// by one monotonic-stack scan, then checked against the O(n²) look-every-way version on random
// arrays with many equal values. The stack always holds indices, so values and positions are both
// at hand.
public class BusierDay {
    static long pushes, pops;

    // Next strictly greater VALUE to the right (-1 if none).
    // Invariant: the stack holds the indices before i that have no greater value yet, latest on top;
    // their values never increase from the bottom to the top.
    static int[] nextGreaterValue(int[] a) {
        int[] ans = new int[a.length];
        Arrays.fill(ans, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < a.length; i++) {
            while (!stack.isEmpty() && a[stack.peek()] < a[i]) {
                ans[stack.pop()] = a[i];                 // a[i] is the first greater value after it
                pops++;
            }
            stack.push(i);
            pushes++;
        }
        return ans;
    }

    // Previous strictly greater INDEX to the left (-1 if none): pop everything not greater than a[i];
    // what is left on top is the answer for i.
    static int[] previousGreaterIndex(int[] a) {
        int[] ans = new int[a.length];
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < a.length; i++) {
            while (!stack.isEmpty() && a[stack.peek()] <= a[i]) stack.pop();
            ans[i] = stack.isEmpty() ? -1 : stack.peek();
            stack.push(i);
        }
        return ans;
    }

    // Next strictly smaller VALUE to the right (-1 if none): the same scan with the comparison flipped.
    static int[] nextSmallerValue(int[] a) {
        int[] ans = new int[a.length];
        Arrays.fill(ans, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < a.length; i++) {
            while (!stack.isEmpty() && a[stack.peek()] > a[i]) ans[stack.pop()] = a[i];
            stack.push(i);
        }
        return ans;
    }

    // Circular: after the last day comes the first again (LeetCode 503). Walk twice; push only in
    // the first pass, so the second pass only answers the days still waiting.
    static int[] nextGreaterCircular(int[] a) {
        int n = a.length;
        int[] ans = new int[n];
        Arrays.fill(ans, -1);
        ArrayDeque<Integer> stack = new ArrayDeque<>();
        for (int i = 0; i < 2 * n; i++) {
            int x = a[i % n];
            while (!stack.isEmpty() && a[stack.peek()] < x) ans[stack.pop()] = x;
            if (i < n) stack.push(i);
        }
        return ans;
    }

    static int[] slowNextGreater(int[] a) {
        int[] ans = new int[a.length];
        for (int i = 0; i < a.length; i++) {
            ans[i] = -1;
            for (int j = i + 1; j < a.length; j++) if (a[j] > a[i]) { ans[i] = a[j]; break; }
        }
        return ans;
    }

    static int[] slowPreviousGreater(int[] a) {
        int[] ans = new int[a.length];
        for (int i = 0; i < a.length; i++) {
            ans[i] = -1;
            for (int j = i - 1; j >= 0; j--) if (a[j] > a[i]) { ans[i] = j; break; }
        }
        return ans;
    }

    static int[] slowNextSmaller(int[] a) {
        int[] ans = new int[a.length];
        for (int i = 0; i < a.length; i++) {
            ans[i] = -1;
            for (int j = i + 1; j < a.length; j++) if (a[j] < a[i]) { ans[i] = a[j]; break; }
        }
        return ans;
    }

    static int[] slowCircular(int[] a) {
        int n = a.length;
        int[] ans = new int[n];
        for (int i = 0; i < n; i++) {
            ans[i] = -1;
            for (int d = 1; d < n; d++) if (a[(i + d) % n] > a[i]) { ans[i] = a[(i + d) % n]; break; }
        }
        return ans;
    }

    public static void main(String[] args) {
        int[] counts = {42, 38, 45, 45, 31, 50, 36, 44};
        System.out.println("counts           " + Arrays.toString(counts));
        System.out.println("next greater     " + Arrays.toString(nextGreaterValue(counts)));
        System.out.println("previous greater " + Arrays.toString(previousGreaterIndex(counts)) + "  (indices)");
        System.out.println("next smaller     " + Arrays.toString(nextSmallerValue(counts)));
        System.out.println("circular greater " + Arrays.toString(nextGreaterCircular(counts)));

        // A year of counts that only ever fall, then one record day: one step pops 364 indices.
        int[] year = new int[365];
        for (int i = 0; i < 364; i++) year[i] = 1000 - i;
        year[364] = 5000;
        pushes = 0;
        pops = 0;
        nextGreaterValue(year);
        System.out.println("365 days, falling then a record: " + pushes + " pushes, " + pops + " pops");

        Random rnd = new Random(3);
        boolean agree = true;
        for (int t = 0; t < 2000 && agree; t++) {
            int[] a = new int[1 + rnd.nextInt(12)];
            for (int i = 0; i < a.length; i++) a[i] = rnd.nextInt(5);          // values 0..4: many ties
            agree = Arrays.equals(nextGreaterValue(a), slowNextGreater(a))
                    && Arrays.equals(previousGreaterIndex(a), slowPreviousGreater(a))
                    && Arrays.equals(nextSmallerValue(a), slowNextSmaller(a))
                    && Arrays.equals(nextGreaterCircular(a), slowCircular(a));
        }
        System.out.println("all four agree with the slow versions on 2000 random arrays: " + agree);
    }
}
