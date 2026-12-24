import java.util.*;

class Solution {
    public int twoCitySchedCost(int[][] costs) {
        int[][] people = costs.clone();                                   // sort a copy, not the caller's array
        // a - b is what flying a person to A adds compared with B (it lies within ±999, so no overflow).
        Arrays.sort(people, Comparator.comparingInt(p -> p[0] - p[1]));
        int n = people.length / 2, total = 0;
        // Invariant: the first n people in this order have the n smallest values of a - b; they fly to A.
        for (int i = 0; i < people.length; i++) {
            total += i < n ? people[i][0] : people[i][1];
            Trace.row("i", i, "a", people[i][0], "b", people[i][1], "a - b", people[i][0] - people[i][1], "city", i < n ? "A" : "B", "total", total); // @trace
        }
        return total;
    }
}
