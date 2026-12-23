class Solution {
    public boolean carPooling(int[][] trips, int capacity) {
        // change[km] = passengers who board at km minus passengers who leave at km.
        int[] change = new int[1001];                 // locations run from 0 to 1000
        for (int[] trip : trips) {
            change[trip[1]] += trip[0];               // they board at "from" ...
            change[trip[2]] -= trip[0];               // ... and are out of the car from "to" onwards
            Trace.row("step", "trip " + Arrays.toString(trip), "km", trip[1] + " and " + trip[2], "onBoard", "-", "over capacity?", "-", "non-zero changes", nonZero(change)); // @trace
        }
        // Invariant: after adding change[km], onBoard is the number of passengers on the stretch
        // from km to km + 1.
        int onBoard = 0;
        for (int km = 0; km <= 1000; km++) {
            onBoard += change[km];
            if (change[km] != 0) Trace.row("step", "drive", "km", km, "onBoard", onBoard, "over capacity?", onBoard > capacity, "non-zero changes", "-"); // @trace
            if (onBoard > capacity) return false;
        }
        return true;
    }
    private static Map<Integer, Integer> nonZero(int[] c) { Map<Integer, Integer> m = new TreeMap<>(); for (int k = 0; k < c.length; k++) if (c[k] != 0) m.put(k, c[k]); return m; } // @trace
}
