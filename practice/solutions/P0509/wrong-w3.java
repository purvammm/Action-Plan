// Wrong version w3 of P0509: Stopping the loop one step early (generated from the reference by tools/run-java.mjs)
class Solution {
    public int fib(int n) {
        if (n < 2) return n;                         // F(0) = 0 and F(1) = 1
        int prev = 0, curr = 1;                      // F(0) and F(1)
        // Invariant: after the loop body for i has run, prev == F(i - 1) and curr == F(i).
        for (int i = 2; i < n; i++) {                // stops before computing F(n)
            int next = prev + curr;                  // F(i) = F(i - 1) + F(i - 2), from the old values
            prev = curr;
            curr = next;
        }
        return curr;                                 // the last body ran for i = n
    }
}
