class Gen {
    // 1000 random trips over the whole road; the capacity is set to the true peak load, so the
    // answer is true and every location has to be checked.
    static Object[] perfInput0(Random rnd) {
        int[][] trips = randomTrips(rnd, 1000, 1000);
        return new Object[]{trips, peakLoad(trips)};
    }

    // The same kind of trips with the capacity one below the peak: the answer is false.
    static Object[] perfInput1(Random rnd) {
        int[][] trips = randomTrips(rnd, 1000, 1000);
        return new Object[]{trips, peakLoad(trips) - 1};
    }

    static int[][] randomTrips(Random rnd, int count, int maxKm) {
        int[][] trips = new int[count][];
        for (int i = 0; i < count; i++) {
            int from = rnd.nextInt(maxKm);
            int to = from + 1 + rnd.nextInt(maxKm - from);
            trips[i] = new int[]{1 + rnd.nextInt(100), from, to};
        }
        return trips;
    }

    static int peakLoad(int[][] trips) {
        int[] load = new int[1001];
        for (int[] t : trips) for (int km = t[1]; km < t[2]; km++) load[km] += t[0];
        int peak = 0;
        for (int x : load) peak = Math.max(peak, x);
        return peak;
    }

    // Stress inputs: 1 to 5 trips on locations 0 to 8 with 1 to 4 passengers, capacity 1 to 8,
    // so trips that end and start at the same location are common.
    static Object[] stressInput(Random rnd, int t) {
        int[][] trips = new int[1 + rnd.nextInt(5)][];
        for (int i = 0; i < trips.length; i++) {
            int from = rnd.nextInt(8);
            int to = from + 1 + rnd.nextInt(8 - from);
            trips[i] = new int[]{1 + rnd.nextInt(4), from, to};
        }
        return new Object[]{trips, 1 + rnd.nextInt(8)};
    }
}
