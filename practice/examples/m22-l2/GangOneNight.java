public class GangOneNight {
    // The take-or-skip table with a rest of exactly one night, on the revenues of LineDp.java.
    public static void main(String[] args) {
        int[] revenue = {5, 1, 8, 6, 2, 9, 3, 7};
        long[] best = new long[revenue.length + 1];
        for (int i = 1; i <= revenue.length; i++)
            best[i] = Math.max(best[i - 1], revenue[i - 1] + best[Math.max(0, i - 2)]);
        System.out.println("rest 1 night: best = " + best[revenue.length]);

        // Counting overflows quickly: the number of ways to climb n stairs with steps of 1 or 2.
        int prev = 1, cur = 1;                          // ways[0] and ways[1]
        for (int i = 2; i <= 46; i++) {
            int next = prev + cur;
            prev = cur;
            cur = next;
            if (i >= 45) System.out.println("ways[" + i + "] as int = " + cur);
        }
    }
}
