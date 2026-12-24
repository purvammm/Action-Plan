import java.util.*;

class Solution {
    public int lastStoneWeight(int[] stones) {
        // PriorityQueue is a min-heap by default; the reversed comparator puts the heaviest stone at the root.
        PriorityQueue<Integer> heap = new PriorityQueue<>(Comparator.reverseOrder());
        for (int stone : stones) heap.offer(stone);
        // Invariant: the heap holds exactly the stones still on the table, heaviest at the root.
        while (heap.size() > 1) {
            int y = heap.poll();                  // the heaviest stone
            int x = heap.poll();                  // the second heaviest, so x <= y
            if (y != x) heap.offer(y - x);        // equal stones both vanish; otherwise y - x goes back
            Trace.row("smashed", y + " and " + x, "returned to heap", y != x ? y - x : "nothing", "heap array (root first)", new ArrayList<>(heap), "stones left", heap.size()); // @trace
        }
        return heap.isEmpty() ? 0 : heap.peek();
    }
}
