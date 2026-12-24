import java.util.*;

class Solution {
    public int[] deckRevealedIncreasing(int[] deck) {
        int n = deck.length;
        int[] sorted = deck.clone();
        Arrays.sort(sorted);
        int[] result = new int[n];
        ArrayDeque<Integer> positions = new ArrayDeque<>();
        for (int i = 0; i < n; i++) positions.offer(i);
        // Invariant: positions holds the unfilled positions of the deck in the order in which the reveal
        // process will reach them, so the front is where the next smallest card belongs.
        for (int card : sorted) {
            int pos = positions.poll();
            result[pos] = card;                                         // revealed from this position
            if (!positions.isEmpty()) positions.offer(positions.poll()); // the next top goes to the bottom
            Trace.row("card", card, "goes to position", pos, "open positions (front first)", new ArrayList<>(positions), "deck so far (0 = empty)", result.clone()); // @trace
        }
        return result;
    }
}
