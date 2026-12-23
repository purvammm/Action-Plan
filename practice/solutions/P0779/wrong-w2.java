// Wrong version w2 of P0779: Flipping the first child instead of the second (generated from the reference by tools/run-java.mjs)
class Solution {
    // kthGrammar(n, k) returns the symbol at position k (counting from 1) of row n.
    public int kthGrammar(int n, int k) {
        if (n == 1) return 0;                            // row 1 is "0"
        int parent = kthGrammar(n - 1, (k + 1) / 2);     // position k grew from position ceil(k / 2)
        return k % 2 == 1 ? 1 - parent : parent;         // 0 -> 01, 1 -> 10: the first child copies, the second flips
    }
}
