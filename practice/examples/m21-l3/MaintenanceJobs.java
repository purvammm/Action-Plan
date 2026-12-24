import java.util.*;

// Lesson 21.3 · One crew at the Rail Saathi depot, maintenance jobs {hours, deadline hour}, work
// starts at hour 0 and a job counts only if it finishes by its deadline. Finish as many jobs as
// possible. Greedy with a heap: take the jobs in order of deadline; whenever the crew would be
// late, give up the longest job taken so far (a max-heap of durations).
public class MaintenanceJobs {
    static int greedy(int[][] jobs, boolean show) {
        int[][] byDeadline = jobs.clone();
        Arrays.sort(byDeadline, Comparator.comparingInt(j -> j[1]));
        PriorityQueue<Integer> taken = new PriorityQueue<>(Comparator.reverseOrder());   // longest on top
        int busyUntil = 0;
        // Invariant: taken is a largest set of the jobs seen so far that can all finish on time,
        // and among such sets it has the smallest total duration (busyUntil).
        for (int[] j : byDeadline) {
            taken.add(j[0]);
            busyUntil += j[0];
            String note = "";
            if (busyUntil > j[1]) {
                int longest = taken.poll();
                busyUntil -= longest;
                note = ", late: drop a " + longest + " h job";
            }
            if (show) System.out.println("  job " + j[0] + " h by hour " + j[1] + note + " -> " + taken.size() + " taken, busy until " + busyUntil);
        }
        return taken.size();
    }

    // Every subset; a subset can be done on time exactly when doing it in deadline order works.
    static int bruteForce(int[][] jobs) {
        int[][] byDeadline = jobs.clone();
        Arrays.sort(byDeadline, Comparator.comparingInt(j -> j[1]));
        int n = jobs.length, best = 0;
        for (int mask = 0; mask < (1 << n); mask++) {
            int t = 0;
            boolean ok = true;
            for (int i = 0; i < n && ok; i++)
                if ((mask >> i & 1) == 1) { t += byDeadline[i][0]; ok = t <= byDeadline[i][1]; }
            if (ok) best = Math.max(best, Integer.bitCount(mask));
        }
        return best;
    }

    public static void main(String[] args) {
        int[][] jobs = {{4, 11}, {5, 5}, {2, 7}, {1, 12}, {2, 6}, {6, 14}, {3, 12}};
        System.out.println("jobs in order of deadline:");
        int g = greedy(jobs, true);
        System.out.println("greedy finishes " + g + " jobs; best of all 128 subsets: " + bruteForce(jobs));
        Random rnd = new Random(21);
        int disagree = 0;
        for (int t = 0; t < 2000; t++) {
            int n = 1 + rnd.nextInt(8);
            int[][] r = new int[n][2];
            for (int[] j : r) { j[0] = 1 + rnd.nextInt(6); j[1] = 1 + rnd.nextInt(20); }
            if (greedy(r, false) != bruteForce(r)) disagree++;
        }
        System.out.println("2000 random job lists (seed 21): greedy differs from the brute force on " + disagree);
    }
}
