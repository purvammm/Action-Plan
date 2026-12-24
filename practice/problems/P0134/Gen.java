class Gen {
    // A circuit whose only valid start is `answer`: from there every partial sum of gas - cost
    // stays between 1 and 10^4, and the last station brings the total back to exactly 0, so
    // every other start runs dry before it gets back to `answer`.
    static Object[] lapWithAnswer(Random rnd, int n, int answer) {
        int[] gain = new int[n];
        int running = 0;
        for (int k = 0; k < n - 1; k++) {
            int lo = Math.max(-10_000, 1 - running), hi = Math.min(10_000, 10_000 - running);
            int d = lo + rnd.nextInt(hi - lo + 1);
            gain[(answer + k) % n] = d;
            running += d;
        }
        gain[(answer + n - 1) % n] = -running;
        return toGasCost(rnd, gain);
    }

    // Splits each gain into gas and cost, both between 0 and 10^4.
    static Object[] toGasCost(Random rnd, int[] gain) {
        int n = gain.length;
        int[] gas = new int[n], cost = new int[n];
        for (int i = 0; i < n; i++) {
            int d = gain[i];
            if (d >= 0) { cost[i] = rnd.nextInt(10_001 - d); gas[i] = cost[i] + d; }
            else { gas[i] = rnd.nextInt(10_001 + d); cost[i] = gas[i] - d; }
        }
        return new Object[]{gas, cost};
    }

    static int countValidStarts(int[] gas, int[] cost) {
        int n = gas.length, count = 0;
        for (int s = 0; s < n; s++) {
            long tank = 0;
            boolean ok = true;
            for (int k = 0; k < n && ok; k++) { int i = (s + k) % n; tank += gas[i] - cost[i]; if (tank < 0) ok = false; }
            if (ok) count++;
        }
        return count;
    }

    // n = 10^5, random values, the only valid start at a random station.
    static Object[] perfInput0(Random rnd) {
        return lapWithAnswer(rnd, 100_000, rnd.nextInt(100_000));
    }

    // n = 10^5, random values, the only valid start is the last station.
    static Object[] perfInput1(Random rnd) {
        return lapWithAnswer(rnd, 100_000, 99_999);
    }

    // n = 10^5: a gain of 1 at every station, then 11 stations that each cost 10^4. No start works,
    // and a run from any early station gets almost all the way round before it runs dry.
    static Object[] perfInput2(Random rnd) {
        int n = 100_000;
        int[] gas = new int[n], cost = new int[n];
        for (int i = 0; i < n; i++) {
            if (i < n - 11) gas[i] = 1;
            else cost[i] = 10_000;
        }
        return new Object[]{gas, cost};
    }

    // Small inputs for the stress test, kept only when at most one start works (the input guarantee).
    static Object[] stressInput(Random rnd, int t) {
        int n = 1 + rnd.nextInt(Math.min(7, 1 + t / 40));
        if (rnd.nextInt(3) == 0) return lapWithAnswer(rnd, n, rnd.nextInt(n));
        while (true) {
            int[] gas = new int[n], cost = new int[n];
            for (int i = 0; i < n; i++) { gas[i] = rnd.nextInt(6); cost[i] = rnd.nextInt(6); }
            if (countValidStarts(gas, cost) <= 1) return new Object[]{gas, cost};
        }
    }
}
