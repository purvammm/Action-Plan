// Wrong version w4 of P0134: Forgetting to check the total (generated from the reference by tools/run-java.mjs)
class Solution {
    public int canCompleteCircuit(int[] gas, int[] cost) {
        int total = 0, tank = 0, start = 0;                // |total| <= 10^5 * 10^4, so an int is enough
        // Invariant: tank is the fuel left after station i when starting at `start` with an empty tank,
        // it has never been negative since `start`, and no station before `start` can begin a full lap.
        for (int i = 0; i < gas.length; i++) {
            int gain = gas[i] - cost[i];
            total += gain;
            tank += gain;
            if (tank < 0) {                                // cannot get from start to i + 1
                start = i + 1;                             // so no station in start..i can be the answer
                tank = 0;                                  // a fresh start: an empty tank
            }
        }
        return start;                    // enough fuel overall: the last start works
    }
}
