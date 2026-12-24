import java.util.*;

// Lesson 21.3 · Greedy with sorting and heaps. Sorting fixes the order once; a heap or a TreeMap
// hands over the right item when the candidates change as you go; and when every choice could go
// several ways, a greedy can track the RANGE of states the choices reach instead of one state.
class SortHeapGreedyTemplates {

    // Hand of Straights (846): split into runs of w consecutive values. The smallest value left
    // must start a run, because nothing smaller is left to come before it: a forced choice.
    // O(n log n) with a TreeMap of counts.
    static boolean canSplitIntoRuns(int[] cards, int w) {
        if (cards.length % w != 0) return false;
        TreeMap<Integer, Integer> count = new TreeMap<>();
        for (int c : cards) count.merge(c, 1, Integer::sum);
        while (!count.isEmpty()) {
            int first = count.firstKey();
            for (int v = first; v < first + w; v++) {
                Integer c = count.get(v);
                if (c == null) return false;              // the run that must start at first breaks
                if (c == 1) count.remove(v); else count.put(v, c - 1);
            }
        }
        return true;
    }

    // Most jobs {duration, deadline} finished on time on one machine (Course Schedule III, 630).
    // Take jobs by deadline; when late, drop the LONGEST job taken so far (it frees the most time).
    // Invariant: taken is a largest on-time set of the jobs seen so far, with the smallest total time.
    static int maxOnTime(int[][] jobs) {
        int[][] byDeadline = jobs.clone();
        Arrays.sort(byDeadline, Comparator.comparingInt(j -> j[1]));
        PriorityQueue<Integer> taken = new PriorityQueue<>(Comparator.reverseOrder());   // max-heap
        long time = 0;                                    // long: a sum of durations
        for (int[] j : byDeadline) {
            taken.add(j[0]);
            time += j[0];
            if (time > j[1]) time -= taken.poll();        // what varies: > means "finish by the deadline"
        }
        return taken.size();
    }

    // Patching Array (330): fewest numbers to add so that every sum 1..n is a sum of a subset.
    // Invariant: every amount in [1, miss) is reachable. A value v <= miss extends it to
    // [1, miss + v); otherwise the best patch is miss itself, which doubles the range.
    static int minPatches(int[] sortedNums, int n) {
        long miss = 1;                                    // long: miss can pass 2^31 - 1
        int i = 0, patches = 0;
        while (miss <= n) {
            if (i < sortedNums.length && sortedNums[i] <= miss) miss += sortedNums[i++];
            else {
                miss += miss;
                patches++;
            }
        }
        return patches;
    }

    // Valid Parenthesis String (678): track the range [lo, hi] of open counts that some choice of
    // the stars reaches. Invariant: the reachable counts (never below zero) are exactly lo..hi.
    static boolean openCountsCanClose(String s) {
        int lo = 0, hi = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(') { lo++; hi++; }
            else if (c == ')') { lo--; hi--; }
            else { lo--; hi++; }                          // a star: ')', nothing or '('
            if (hi < 0) return false;                     // too many ')' whatever the stars are
            lo = Math.max(lo, 0);                         // counts below zero are not valid prefixes
        }
        return lo == 0;
    }

    // Task Scheduler (621) by counting: the most frequent tasks force idle slots between copies.
    // Lower bound and construction: max(tasks, (maxCount - 1) * (n + 1) + tasksWithMaxCount).
    static int leastSlots(char[] tasks, int n) {
        int[] freq = new int[26];
        for (char t : tasks) freq[t - 'A']++;
        int max = 0, withMax = 0;
        for (int f : freq) {
            if (f > max) { max = f; withMax = 1; }
            else if (f == max) withMax++;
        }
        return Math.max(tasks.length, (max - 1) * (n + 1) + withMax);
    }
}
