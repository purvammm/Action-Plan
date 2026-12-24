// Wrong version w4 of RS10: Scanning every passenger for each seat (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public int[] confirmationOrder(int[][] passengers, int[] cancellations) {
        int[] seats = cancellations.clone();
        Arrays.sort(seats);
        boolean[] done = new boolean[passengers.length];
        List<Integer> out = new ArrayList<>();
        for (int time : seats) {
            int best = -1;
            for (int i = 0; i < passengers.length; i++) {        // O(n) per seat
                int[] p = passengers[i];
                if (done[i] || p[2] > time) continue;
                if (best == -1 || p[1] > passengers[best][1]
                        || (p[1] == passengers[best][1] && (p[2] < passengers[best][2]
                        || (p[2] == passengers[best][2] && p[0] < passengers[best][0])))) best = i;
            }
            if (best >= 0) { done[best] = true; out.add(passengers[best][0]); }
        }
        int[] result = new int[out.size()];
        for (int i = 0; i < result.length; i++) result[i] = out.get(i);
        return result;
    }
}
