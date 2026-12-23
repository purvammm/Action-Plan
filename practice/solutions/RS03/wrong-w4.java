// Wrong version w4 of RS03: Scanning every block (generated from the reference by tools/run-java.mjs)
class Solution {
    public int[] countFreeSeats(int[][] seats, int[][] queries) {
        int[] answer = new int[queries.length];
        for (int k = 0; k < queries.length; k++) {
            int[] q = queries[k];
            for (int i = q[0]; i <= q[2]; i++)
                for (int j = q[1]; j <= q[3]; j++)
                    if (seats[i][j] == 0) answer[k]++;
        }
        return answer;
    }
}
