// Wrong version w3 of P0070: A loop that stops one step early (generated from the reference by tools/run-java.mjs)
class Solution {
    public int climbStairs(int n) {
        int prev = 1, cur = 1;                     // ways(0) and ways(1)
        for (int i = 2; i < n; i++) {              // stops one step early
            int next = prev + cur;
            prev = cur;
            cur = next;
        }
        return cur;
    }
}
