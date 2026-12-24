// Wrong version w2 of P0309: Adding up every rise (generated from the reference by tools/run-java.mjs)
class Solution {
    public int maxProfit(int[] prices) {
        int profit = 0;
        for (int i = 1; i < prices.length; i++)
            if (prices[i] > prices[i - 1]) profit += prices[i] - prices[i - 1];   // take every rise
        return profit;
    }
}
