// Lesson 3.3 · A memo that never remembers. Tickets cover 2 or 4 stops, so a journey with an
// odd number of stops has 0 ways. With 0 as the "not computed yet" mark, every odd state looks
// unknown and is computed again, so the memo is useless; -1 as the mark fixes it.
// The last lines check the "Try it" prediction for the subsets recursion.
// Run: java --source 21 MemoSentinel.java
import java.util.Arrays;

public class MemoSentinel {
    static long[] memo;
    static long calls;

    static long waysZeroMark(int n) {
        calls++;
        if (n == 0) return 1;
        if (n < 0) return 0;
        if (memo[n] != 0) return memo[n];                 // 0 also means "0 ways"
        return memo[n] = waysZeroMark(n - 2) + waysZeroMark(n - 4);
    }

    static long waysMinusOneMark(int n) {
        calls++;
        if (n == 0) return 1;
        if (n < 0) return 0;
        if (memo[n] != -1) return memo[n];                // -1 is never a number of ways
        return memo[n] = waysMinusOneMark(n - 2) + waysMinusOneMark(n - 4);
    }

    static long subsetCalls(int i, int n) {
        if (i == n) return 1;
        return 1 + subsetCalls(i + 1, n) + subsetCalls(i + 1, n);
    }

    public static void main(String[] args) {
        for (int n : new int[]{60, 61}) {
            memo = new long[n + 1];
            calls = 0;
            long a = waysZeroMark(n);
            long zeroMarkCalls = calls;
            memo = new long[n + 1];
            Arrays.fill(memo, -1);
            calls = 0;
            long b = waysMinusOneMark(n);
            System.out.println("n = " + n + ": " + a + " ways; 0 as the mark: " + zeroMarkCalls
                    + " calls; -1 as the mark: " + calls + " calls" + (a == b ? "" : " (they disagree!)"));
        }
        System.out.println("subsets of 4 stations: " + subsetCalls(0, 4) + " calls");
    }
}
