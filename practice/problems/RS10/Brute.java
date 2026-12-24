import java.util.*;

class Brute {
    // For each freed seat, in time order, scan every passenger for the best one who has booked by
    // then and is not confirmed yet. O(n * m).
    public int[] confirmationOrder(int[][] passengers, int[] cancellations) {
        int[] seats = cancellations.clone();
        Arrays.sort(seats);
        boolean[] done = new boolean[passengers.length];
        List<Integer> out = new ArrayList<>();
        for (int time : seats) {
            int best = -1;
            for (int i = 0; i < passengers.length; i++) {
                if (done[i] || passengers[i][2] > time) continue;
                if (best == -1 || better(passengers[i], passengers[best])) best = i;
            }
            if (best >= 0) { done[best] = true; out.add(passengers[best][0]); }
        }
        int[] result = new int[out.size()];
        for (int i = 0; i < result.length; i++) result[i] = out.get(i);
        return result;
    }

    private static boolean better(int[] a, int[] b) {
        if (a[1] != b[1]) return a[1] > b[1];      // a senior beats a non-senior
        if (a[2] != b[2]) return a[2] < b[2];      // then the earlier booking
        return a[0] < b[0];                        // then the smaller id
    }
}
