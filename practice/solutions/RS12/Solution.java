import java.util.*;

class Solution {
    public boolean canExitInOrder(int[] entry, int[] exit) {
        ArrayDeque<Integer> siding = new ArrayDeque<>();     // head = the coach nearest the open end
        int next = 0;                                        // exit[next] is the coach that must leave next
        // Invariant: siding holds the coaches that have entered but not left, the most recent at the
        // head, and the coaches that have left are exactly exit[0..next), in that order.
        for (int coach : entry) {
            siding.push(coach);
            int leftFrom = next; // @trace
            while (!siding.isEmpty() && siding.peek() == exit[next]) {   // Integer against int: unboxed, so == is safe
                siding.pop();
                next++;
            }
            Trace.row("enters", coach, "leave now", Arrays.toString(Arrays.copyOfRange(exit, leftFrom, next)), "siding, open end first", siding.toString(), "next wanted", next < exit.length ? String.valueOf(exit[next]) : "none"); // @trace
        }
        return siding.isEmpty();                              // anything left is stuck behind a wrong coach
    }
}
