// Wrong version w4 of RS09: Scanning the later trains for every train (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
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
