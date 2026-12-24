// Wrong version w4 of RS12: Asking the siding whether a coach is inside (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public boolean canExitInOrder(int[] entry, int[] exit) {
        ArrayDeque<Integer> siding = new ArrayDeque<>();
        int i = 0;
        for (int want : exit) {
            if (siding.contains(want)) {                     // a linear scan of the siding
                if (siding.peek() != want) return false;
                siding.pop();
            } else {
                while (i < entry.length && entry[i] != want) siding.push(entry[i++]);
                if (i == entry.length) return false;
                i++;                                         // the wanted coach enters and leaves at once
            }
        }
        return true;
    }
}
