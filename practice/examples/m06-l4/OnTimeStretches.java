import java.util.Random;

// Two Rail Saathi questions answered with variable windows.
// 1. days.charAt(i) is 'O' when the morning Intercity was on time on day i and 'L' when it was
//    late: the longest stretch of consecutive days with at most k late arrivals (longest valid).
// 2. coaches.charAt(i) is the class of coach i ('A' AC, 'S' sleeper, 'G' general): the shortest
//    run of consecutive coaches with at least k AC coaches (shortest valid).
public class OnTimeStretches {
    static long rightMoves, leftMoves;

    // Invariant: after the shrink loop, days[left..right] has at most k 'L', and left is the
    // smallest start for which that is true.
    static int longestWithFewLate(String days, int k) {
        int left = 0, late = 0, best = 0;
        for (int right = 0; right < days.length(); right++) {
            rightMoves++;
            if (days.charAt(right) == 'L') late++;               // expand
            while (late > k) {                                    // shrink until valid
                if (days.charAt(left) == 'L') late--;
                left++;
                leftMoves++;
            }
            best = Math.max(best, right - left + 1);              // record a valid window
        }
        return best;
    }

    // Invariant: every start before left has already had its shortest valid window recorded.
    static int shortestWithAc(String coaches, int k) {
        int left = 0, ac = 0, best = Integer.MAX_VALUE;
        for (int right = 0; right < coaches.length(); right++) {
            if (coaches.charAt(right) == 'A') ac++;               // expand
            while (ac >= k) {                                     // valid: record, then shrink
                best = Math.min(best, right - left + 1);
                if (coaches.charAt(left) == 'A') ac--;
                left++;
            }
        }
        return best == Integer.MAX_VALUE ? 0 : best;              // no run has k AC coaches
    }

    static int longestBrute(String days, int k) {
        int best = 0;
        for (int i = 0; i < days.length(); i++) {
            int late = 0;
            for (int j = i; j < days.length(); j++) {
                if (days.charAt(j) == 'L') late++;
                if (late <= k) best = Math.max(best, j - i + 1);
            }
        }
        return best;
    }

    static int shortestBrute(String coaches, int k) {
        int best = 0;
        for (int i = 0; i < coaches.length(); i++) {
            int ac = 0;
            for (int j = i; j < coaches.length(); j++) {
                if (coaches.charAt(j) == 'A') ac++;
                if (ac >= k) { if (best == 0 || j - i + 1 < best) best = j - i + 1; break; }
            }
        }
        return best;
    }

    public static void main(String[] args) {
        String days = "OOLOLLOOOLOOLO";
        System.out.println("days " + days + ": longest stretch with at most 2 late = "
                + longestWithFewLate(days, 2) + " (brute force " + longestBrute(days, 2) + ")");
        System.out.println("  right moved " + rightMoves + " times, left moved " + leftMoves + " times");

        String coaches = "GSAGSAAGSSAGAS";
        System.out.println("coaches " + coaches + ": shortest run with 3 AC = "
                + shortestWithAc(coaches, 3) + " (brute force " + shortestBrute(coaches, 3) + ")");

        StringBuilder year = new StringBuilder();
        Random rnd = new Random(7);
        for (int i = 0; i < 100_000; i++) year.append(rnd.nextInt(10) < 3 ? 'L' : 'O');
        rightMoves = 0;
        leftMoves = 0;
        int best = longestWithFewLate(year.toString(), 50);
        System.out.println("n = 100000, k = 50: best " + best + ", right moves " + rightMoves
                + ", left moves " + leftMoves + " (never more than n each)");
    }
}
