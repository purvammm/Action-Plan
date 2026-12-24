// Wrong version w3 of P0134: Driving a lap from every station (generated from the reference by tools/run-java.mjs)
class Solution {
    public int canCompleteCircuit(int[] gas, int[] cost) {
        int n = gas.length;
        for (int start = 0; start < n; start++) {
            int tank = 0, k = 0;
            while (k < n) {
                int i = (start + k) % n;
                tank += gas[i] - cost[i];
                if (tank < 0) break;                       // ran dry: try the next start
                k++;
            }
            if (k == n) return start;
        }
        return -1;
    }
}
