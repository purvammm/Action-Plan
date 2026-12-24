import java.util.Arrays;

// Lesson 11.2: a stack that stores extra state per slot so that a range operation stays O(1).
// Open fare quotes sit on a stack (the newest on top). A festival surcharge adds a rupee amount to
// the k oldest open quotes, the bottom k items (LeetCode 1381's operation). Instead of touching k
// slots, add[i] remembers an amount owed by every item at index 0..i; a pop pays out add[top] and
// hands it down to the item below. The eager version touches k slots and must agree.
public class SurchargeStack {
    // Invariant: the real value of the item at index j is quote[j] + add[j] + add[j + 1] + ... + add[size - 1].
    static final class LazyStack {
        final int[] quote, add;
        int size;

        LazyStack(int capacity) {
            quote = new int[capacity];
            add = new int[capacity];
        }

        void push(int x) {
            if (size < quote.length) quote[size++] = x;          // a full stack ignores the push
        }

        void surcharge(int k, int amount) {                      // O(1): one slot remembers it
            int i = Math.min(k, size) - 1;
            if (i >= 0) add[i] += amount;
        }

        int pop() {
            if (size == 0) return -1;
            int top = size - 1;
            int value = quote[top] + add[top];
            if (top > 0) add[top - 1] += add[top];               // the items below still owe it
            add[top] = 0;
            size--;
            return value;
        }

        String raw() {
            return "quote=" + Arrays.toString(Arrays.copyOf(quote, size)) + " add=" + Arrays.toString(Arrays.copyOf(add, size));
        }
    }

    static final class EagerStack {
        final int[] quote;
        int size;

        EagerStack(int capacity) {
            quote = new int[capacity];
        }

        void push(int x) {
            if (size < quote.length) quote[size++] = x;
        }

        void surcharge(int k, int amount) {                      // O(k): touches every slot
            for (int i = 0; i < Math.min(k, size); i++) quote[i] += amount;
        }

        int pop() {
            return size == 0 ? -1 : quote[--size];
        }
    }

    public static void main(String[] args) {
        LazyStack lazy = new LazyStack(5);
        EagerStack eager = new EagerStack(5);
        for (int fare : new int[]{450, 620, 380, 910}) { lazy.push(fare); eager.push(fare); }
        lazy.surcharge(2, 50);  eager.surcharge(2, 50);          // the two oldest quotes
        lazy.surcharge(9, 10);  eager.surcharge(9, 10);          // k beyond the size: all four
        System.out.println("after two surcharges: " + lazy.raw());
        StringBuilder a = new StringBuilder(), b = new StringBuilder();
        for (int i = 0; i < 5; i++) {
            a.append(lazy.pop()).append(' ');
            b.append(eager.pop()).append(' ');
        }
        System.out.println("lazy pops:  " + a.toString().trim());
        System.out.println("eager pops: " + b.toString().trim());
    }
}
