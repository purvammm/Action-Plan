class Brute {
    // Drives one lap from every station and returns the first that never runs dry: O(n^2).
    public int canCompleteCircuit(int[] gas, int[] cost) {
        int n = gas.length;
        for (int start = 0; start < n; start++) {
            long tank = 0;
            boolean ok = true;
            for (int k = 0; k < n && ok; k++) {
                int i = (start + k) % n;
                tank += gas[i] - cost[i];
                if (tank < 0) ok = false;
            }
            if (ok) return start;
        }
        return -1;
    }
}
