// Wrong version w1 of P0779: A 0-based parent for 1-based positions (generated from the reference by tools/run-java.mjs)
class Solution {
    // kthGrammar(n, k) returns the symbol at position k (counting from 1) of row n.
    public int kthGrammar(int n, int k) {
        if (n == 1) return 0;                            // row 1 is "0"
        int parent = kthGrammar(n - 1, k / 2);     // position k grew from position ceil(k / 2)
        return k % 2 == 1 ? parent : 1 - parent;         // 0 -> 01, 1 -> 10: the first child copies, the second flips
    }
}
