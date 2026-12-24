// Wrong version w1 of P1029: Sending the cheapest A fares to A (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int twoCitySchedCost(int[][] costs) {
        int[][] people = costs.clone();                                   // sort a copy, not the caller's array
        // a - b is what flying a person to A adds compared with B (it lies within ±999, so no overflow).
        Arrays.sort(people, Comparator.comparingInt(p -> p[0]));            // the cheapest flights to A first
        int n = people.length / 2, total = 0;
        // Invariant: the first n people in this order have the n smallest values of a - b; they fly to A.
        for (int i = 0; i < people.length; i++) {
            total += i < n ? people[i][0] : people[i][1];
        }
        return total;
    }
}
