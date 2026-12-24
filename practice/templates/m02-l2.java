import java.util.*;

// Lesson 2.2 · bit operations for everyday code. Bit i of an int is (x >> i) & 1; bit 0 is the
// lowest. Use int masks for up to 31 items and long masks (with 1L << i) for up to 63.
class BitTemplates {
    static boolean has(int mask, int i)  { return (mask & (1 << i)) != 0; }   // test bit i
    static int with(int mask, int i)     { return mask | (1 << i); }          // set bit i
    static int without(int mask, int i)  { return mask & ~(1 << i); }         // clear bit i
    static int flip(int mask, int i)     { return mask ^ (1 << i); }          // toggle bit i
    static int fullMask(int n)           { return (1 << n) - 1; }             // bits 0..n-1 set (n <= 30)

    static int lowestBit(int x)          { return x & -x; }                   // only the lowest set bit
    static int dropLowest(int x)         { return x & (x - 1); }              // x without its lowest set bit

    // Kernighan's count. Invariant: count + (set bits still in x) == set bits of the original x;
    // each pass removes exactly one set bit, so the loop runs once per set bit.
    static int popcount(int x) {
        int count = 0;
        while (x != 0) {
            x &= x - 1;
            count++;
        }
        return count;                                    // same as Integer.bitCount(x)
    }

    // Every subset of items. Invariant: mask runs through 0 .. 2^n - 1, and bit i of mask is 1
    // exactly when items[i] is in the subset, so each subset appears exactly once.
    static List<List<String>> allSubsets(String[] items) {
        int n = items.length;                            // what varies: n, and what you do per subset
        List<List<String>> out = new ArrayList<>();
        for (int mask = 0; mask < (1 << n); mask++) {
            List<String> pick = new ArrayList<>();
            for (int i = 0; i < n; i++) if (has(mask, i)) pick.add(items[i]);
            out.add(pick);
        }
        return out;
    }

    // The subsets of one mask, from mask itself down to the empty set. Invariant: sub is always a
    // subset of mask, and (sub - 1) & mask is the next smaller one.
    static List<Integer> subsetsOf(int mask) {
        List<Integer> subs = new ArrayList<>();
        for (int sub = mask; sub > 0; sub = (sub - 1) & mask) subs.add(sub);
        subs.add(0);
        return subs;
    }

    // XOR of all values: equal pairs cancel (x ^ x == 0, x ^ 0 == x), in any order.
    static int xorAll(int[] values) {
        int acc = 0;
        for (int v : values) acc ^= v;
        return acc;
    }
}
