import java.util.Arrays;
import java.util.Comparator;

// A custom order from a pairwise rule (lesson 7.2). A Rail Saathi depot has six maintenance
// jobs, done one after another. Job j takes minutes[j] and holds up waiting[j] passengers until
// it finishes. Find the order with the smallest total passenger-minutes of waiting.
public class PairRule {
    record Job(String name, int minutes, int waiting) {}

    static long cost(Job[] order) {
        long time = 0, total = 0;
        for (Job j : order) {
            time += j.minutes();
            total += (long) j.waiting() * time;      // these passengers wait until this job ends
        }
        return total;
    }

    // Brute force: try all 6! = 720 orders.
    static long best = Long.MAX_VALUE;
    static void permute(Job[] a, int k) {
        if (k == a.length) { best = Math.min(best, cost(a)); return; }
        for (int i = k; i < a.length; i++) {
            Job t = a[k]; a[k] = a[i]; a[i] = t;
            permute(a, k + 1);
            t = a[k]; a[k] = a[i]; a[i] = t;
        }
    }

    public static void main(String[] args) {
        Job[] jobs = {
            new Job("brakes", 30, 200), new Job("lights", 10, 40), new Job("doors", 20, 150),
            new Job("toilets", 25, 50), new Job("wipers", 5, 30), new Job("pantry", 15, 90)};

        // Neighbours a, b: a first costs a.minutes * b.waiting extra, b first costs
        // b.minutes * a.waiting extra. Put a first when its extra cost is smaller.
        // Cross-multiplying in long avoids both division and overflow.
        Comparator<Job> pairRule = (a, b) ->
            Long.compare((long) a.minutes() * b.waiting(), (long) b.minutes() * a.waiting());

        Job[] byRule = jobs.clone();
        Arrays.sort(byRule, pairRule);
        System.out.println("order by the rule: " + Arrays.stream(byRule).map(Job::name).toList());
        System.out.println("cost by the rule:  " + cost(byRule));

        Job[] byMinutes = jobs.clone();
        Arrays.sort(byMinutes, Comparator.comparingInt(Job::minutes));
        System.out.println("shortest first:    " + cost(byMinutes));

        permute(jobs.clone(), 0);
        System.out.println("best of all 720:   " + best);
    }
}
