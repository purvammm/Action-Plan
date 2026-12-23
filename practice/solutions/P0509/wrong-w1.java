// Wrong version w1 of P0509: A recursion with the 1-based base case (generated from the reference by tools/run-java.mjs)
class Solution {
    public int fib(int n) {
        if (n <= 2) return 1;                        // right for F(1) and F(2), but F(0) is 0
        return fib(n - 1) + fib(n - 2);
    }
}
