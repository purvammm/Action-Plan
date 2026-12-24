// Wrong version w2 of RS12: Comparing two boxed Integers with == (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean canExitInOrder(int[] entry, int[] exit) {
        ArrayDeque<Integer> siding = new ArrayDeque<>();
        ArrayDeque<Integer> wanted = new ArrayDeque<>();
        for (int coach : exit) wanted.add(coach);              // the requested order, front first
        for (int coach : entry) {
            siding.push(coach);
            while (!siding.isEmpty() && siding.peek() == wanted.peek()) {   // two Integer objects
                siding.pop();
                wanted.poll();
            }
        }
        return siding.isEmpty();
    }
}
