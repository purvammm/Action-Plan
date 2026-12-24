// Wrong version w1 of P0950: Placing the cards without sorting them (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] deckRevealedIncreasing(int[] deck) {
        int n = deck.length;
        int[] sorted = deck.clone();
        int[] result = new int[n];
        ArrayDeque<Integer> positions = new ArrayDeque<>();
        for (int i = 0; i < n; i++) positions.offer(i);
        // Invariant: positions holds the unfilled positions of the deck in the order in which the reveal
        // process will reach them, so the front is where the next smallest card belongs.
        for (int card : sorted) {
            int pos = positions.poll();
            result[pos] = card;                                         // revealed from this position
            if (!positions.isEmpty()) positions.offer(positions.poll()); // the next top goes to the bottom
        }
        return result;
    }
}
