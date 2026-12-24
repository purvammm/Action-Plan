class Brute {
    // One boolean per seat, and an outward scan from s that tries the smaller seat first at each
    // distance. Obviously right; O(n) per query in the worst case.
    private final boolean[] booked;

    public Brute(int n) {
        booked = new boolean[n + 1];
    }

    public boolean book(int s) {
        if (booked[s]) return false;
        booked[s] = true;
        return true;
    }

    public boolean cancel(int s) {
        if (!booked[s]) return false;
        booked[s] = false;
        return true;
    }

    public int nearestFree(int s) {
        int n = booked.length - 1;
        for (int d = 0; d <= n; d++) {
            if (s - d >= 1 && !booked[s - d]) return s - d;
            if (s + d <= n && !booked[s + d]) return s + d;
        }
        return -1;
    }
}
