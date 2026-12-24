import java.util.*;

class Brute {
    // Try every arrangement of the cards in lexicographic order and run the reveal process on each;
    // return the one that reveals the cards in increasing order. O(n! * n): only for small decks.
    public int[] deckRevealedIncreasing(int[] deck) {
        int[] order = deck.clone();
        Arrays.sort(order);                                  // the first arrangement
        do {
            if (revealsIncreasing(order)) return order;
        } while (nextArrangement(order));
        return new int[0];
    }

    private boolean revealsIncreasing(int[] order) {
        ArrayDeque<Integer> cards = new ArrayDeque<>();
        for (int c : order) cards.offer(c);
        int last = Integer.MIN_VALUE;
        while (!cards.isEmpty()) {
            int c = cards.poll();
            if (c < last) return false;
            last = c;
            if (!cards.isEmpty()) cards.offer(cards.poll());
        }
        return true;
    }

    private boolean nextArrangement(int[] a) {               // the next permutation in lexicographic order
        int i = a.length - 2;
        while (i >= 0 && a[i] >= a[i + 1]) i--;
        if (i < 0) return false;
        int j = a.length - 1;
        while (a[j] <= a[i]) j--;
        int t = a[i]; a[i] = a[j]; a[j] = t;
        for (int l = i + 1, r = a.length - 1; l < r; l++, r--) { t = a[l]; a[l] = a[r]; a[r] = t; }
        return true;
    }
}
