// Wrong version w2 of P0509: Overwriting prev before it is used (generated from the reference by tools/run-java.mjs)
class Solution {
    public int fib(int n) {
        if (n < 2) return n;                         // F(0) = 0 and F(1) = 1
        int prev = 0, curr = 1;                      // F(0) and F(1)
        // Invariant: after the loop body for i has run, prev == F(i - 1) and curr == F(i).
        for (int i = 2; i <= n; i++) {
            prev = curr;                             // the old F(i - 2) is lost here
            curr = prev + curr;
        }
        return curr;                                 // the last body ran for i = n
    }
}
