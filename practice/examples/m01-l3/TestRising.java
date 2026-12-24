import java.util.Arrays;
import java.util.Random;

// Testing the longest-rising-stretch function from lesson 1.1 the way the course tests code:
// expected outputs written by hand before running, the edge-case checklist, a brute-force
// oracle, and a seeded random stress test that prints the first input where they disagree.
public class TestRising {
    // A first attempt that many people write: best is updated only when a stretch ends.
    static int firstAttempt(int[] c) {
        if (c.length == 0) return 0;
        int best = 1, run = 1;
        for (int i = 1; i < c.length; i++) {
            if (c[i] > c[i - 1]) run++;
            else {
                best = Math.max(best, run);
                run = 1;
            }
        }
        return best;                       // a stretch still running at the end is never counted
    }

    // The repair: update best after every step, so the last stretch counts too.
    static int fixed(int[] c) {
        if (c.length == 0) return 0;
        int best = 1, run = 1;
        for (int i = 1; i < c.length; i++) {
            run = c[i] > c[i - 1] ? run + 1 : 1;
            best = Math.max(best, run);
        }
        return best;
    }

    // The oracle: slow and obviously correct. Every start, extended while the counts rise.
    static int brute(int[] c) {
        int best = 0;
        for (int s = 0; s < c.length; s++) {
            int e = s;
            while (e + 1 < c.length && c[e + 1] > c[e]) e++;
            best = Math.max(best, e - s + 1);
        }
        return best;
    }

    interface Fn { int apply(int[] c); }

    // Each test: the input, the expected answer worked out by hand, and which checklist item it covers.
    static final int[][] INPUTS = {
        {120, 135, 150, 150, 160, 180, 195, 175}, {}, {90}, {50, 60}, {60, 50},
        {7, 7, 7}, {-5, -3, 0, 2}, {1, 2, 3, 4, 5}, {5, 4, 3, 2, 1},
        {2147483647, -2147483648, 0}
    };
    static final int[] EXPECTED = {4, 0, 1, 2, 1, 1, 4, 5, 1, 2};
    static final String[] ITEM = {
        "the hand example", "empty", "one element", "two elements, rising", "two elements, falling",
        "all equal", "negatives and zero", "sorted", "reverse-sorted", "maximum and minimum int"
    };

    static void handTests(String name, Fn f) {
        int passed = 0;
        for (int t = 0; t < INPUTS.length; t++) {
            int got = f.apply(INPUTS[t]);
            boolean ok = got == EXPECTED[t];
            if (ok) passed++;
            else System.out.println("  FAIL " + ITEM[t] + ": " + Arrays.toString(INPUTS[t]) + " expected " + EXPECTED[t] + ", got " + got);
        }
        System.out.println(name + ": " + passed + "/" + INPUTS.length + " hand tests pass");
    }

    // Random small inputs: lengths 0 to 8, values 0 to 4, so ties and short stretches are common.
    static void stress(String name, Fn f, long seed, int trials) {
        Random rnd = new Random(seed);
        for (int t = 1; t <= trials; t++) {
            int[] c = new int[rnd.nextInt(9)];
            for (int i = 0; i < c.length; i++) c[i] = rnd.nextInt(5);
            int want = brute(c), got = f.apply(c);
            if (want != got) {
                System.out.println(name + ": mismatch on trial " + t + " (seed " + seed + "): " + Arrays.toString(c) + " brute " + want + ", got " + got);
                return;
            }
        }
        System.out.println(name + ": no difference in " + trials + " random inputs (seed " + seed + ")");
    }

    public static void main(String[] args) {
        handTests("firstAttempt", TestRising::firstAttempt);
        stress("firstAttempt", TestRising::firstAttempt, 7, 400);
        handTests("fixed", TestRising::fixed);
        stress("fixed", TestRising::fixed, 7, 400);
    }
}
