class Solution {
    // kthGrammar(n, k) returns the symbol at position k (counting from 1) of row n.
    public int kthGrammar(int n, int k) {
        if (n == 1) Trace.row("call", "kthGrammar(1, " + k + ")", "asks for", "-", "parent symbol", "-", "child", "-", "returns", 0); // @trace
        if (n == 1) return 0;                            // row 1 is "0"
        int parent = kthGrammar(n - 1, (k + 1) / 2);     // position k grew from position ceil(k / 2)
        Trace.row("call", "kthGrammar(" + n + ", " + k + ")", "asks for", "kthGrammar(" + (n - 1) + ", " + (k + 1) / 2 + ")", "parent symbol", parent, "child", k % 2 == 1 ? "first: copy" : "second: flip", "returns", k % 2 == 1 ? parent : 1 - parent); // @trace
        return k % 2 == 1 ? parent : 1 - parent;         // 0 -> 01, 1 -> 10: the first child copies, the second flips
    }
}
