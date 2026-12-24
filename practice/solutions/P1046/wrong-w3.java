// Wrong version w3 of P1046: Returning peek() when no stone is left (generated from the reference by tools/run-java.mjs)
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
        }
        return heap.peek();                       // null when every stone was destroyed
    }
}
