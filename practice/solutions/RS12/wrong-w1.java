// Wrong version w1 of RS12: Letting out at most one coach per entry (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean canExitInOrder(int[] entry, int[] exit) {
        ArrayDeque<Integer> siding = new ArrayDeque<>();     // head = the coach nearest the open end
        int next = 0;                                        // exit[next] is the coach that must leave next
        // Invariant: siding holds the coaches that have entered but not left, the most recent at the
        // head, and the coaches that have left are exactly exit[0..next), in that order.
        for (int coach : entry) {
            siding.push(coach);
            if (!siding.isEmpty() && siding.peek() == exit[next]) {      // at most one coach leaves per entry
                siding.pop();
                next++;
            }
        }
        return siding.isEmpty();                              // anything left is stuck behind a wrong coach
    }
}
