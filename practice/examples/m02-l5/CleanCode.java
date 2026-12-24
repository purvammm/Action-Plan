// Lesson 2.5 · the same method twice: first as it often comes out under time pressure, then
// with a helper, names that say what they hold, and early returns. Both give the same answers.
public class CleanCode {
    // Before: one long loop, a flag, and a variable named after its type.
    static int find(boolean[][] b, int k) {
        int ans = -1;
        for (int i = 0; i < b.length; i++) {
            int c = 0;
            boolean ok = false;
            for (int j = 0; j < b[i].length; j++) {
                if (!b[i][j]) {
                    c++;
                    if (c >= k) ok = true;
                } else {
                    c = 0;
                }
            }
            if (ok && ans == -1) ans = i;
        }
        return ans;
    }

    // After: a helper answers one question, and the caller returns as soon as it knows.
    static int firstCoachWithFreeRun(boolean[][] booked, int need) {
        for (int coach = 0; coach < booked.length; coach++) {
            if (longestFreeRun(booked[coach]) >= need) return coach;
        }
        return -1;                                       // no coach has `need` free berths in a row
    }

    static int longestFreeRun(boolean[] berths) {
        int best = 0, run = 0;
        for (boolean taken : berths) {
            run = taken ? 0 : run + 1;
            best = Math.max(best, run);
        }
        return best;
    }

    public static void main(String[] args) {
        boolean[][] booked = {
            {true, false, false, true, false},           // coach 0: longest free run 2
            {false, false, false, true, true},           // coach 1: longest free run 3
            {false, false, false, false, true}           // coach 2: longest free run 4
        };
        for (int need = 1; need <= 5; need++) {
            System.out.println("need " + need + ": before " + find(booked, need) + ", after " + firstCoachWithFreeRun(booked, need));
        }
    }
}
