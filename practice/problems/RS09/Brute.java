import java.util.*;

class Brute {
    // For every train, look at the later trains in departure order until one arrives strictly earlier:
    // O(n^2) time in the worst case, O(1) extra space.
    public int[] firstOvertaker(int[] arrival) {
        int n = arrival.length;
        int[] answer = new int[n];
        Arrays.fill(answer, -1);
        for (int i = 0; i < n; i++) {
            for (int j = i + 1; j < n; j++) {
                if (arrival[j] < arrival[i]) { answer[i] = j; break; }
            }
        }
        return answer;
    }
}
