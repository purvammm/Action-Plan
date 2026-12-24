// Wrong version w4 of P0950: Returning the reveal order of the sorted deck (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] deckRevealedIncreasing(int[] deck) {
        int[] sorted = deck.clone();
        Arrays.sort(sorted);
        ArrayDeque<Integer> cards = new ArrayDeque<>();
        for (int card : sorted) cards.offer(card);          // runs the process on the sorted deck
        int[] result = new int[deck.length];
        int i = 0;
        while (!cards.isEmpty()) {
            result[i++] = cards.poll();                      // records the order of the reveals
            if (!cards.isEmpty()) cards.offer(cards.poll());
        }
        return result;
    }
}
