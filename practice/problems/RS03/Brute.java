class Brute {
    // Look at every seat of every block: O(q · r · c) time, O(1) extra space.
    public int[] countFreeSeats(int[][] seats, int[][] queries) {
        int[] answer = new int[queries.length];
        for (int k = 0; k < queries.length; k++)
            for (int i = queries[k][0]; i <= queries[k][2]; i++)
                for (int j = queries[k][1]; j <= queries[k][3]; j++)
                    if (seats[i][j] == 0) answer[k]++;
        return answer;
    }
}
