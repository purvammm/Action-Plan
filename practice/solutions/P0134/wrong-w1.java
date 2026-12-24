// Wrong version w1 of P0134: Starting where the gain is largest (generated from the reference by tools/run-java.mjs)
class Solution {
    public int canCompleteCircuit(int[] gas, int[] cost) {
        int total = 0, best = 0;
        for (int i = 0; i < gas.length; i++) {
            total += gas[i] - cost[i];
            if (gas[i] - cost[i] > gas[best] - cost[best]) best = i;   // the biggest gain
        }
        return total >= 0 ? best : -1;
    }
}
