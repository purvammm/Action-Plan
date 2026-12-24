class Brute {
    // For every day, walk forward to the first strictly warmer day: O(n^2) time, O(1) extra space.
    public int[] dailyTemperatures(int[] temperatures) {
        int n = temperatures.length;
        int[] answer = new int[n];
        for (int i = 0; i < n; i++) {
            for (int j = i + 1; j < n; j++) {
                if (temperatures[j] > temperatures[i]) { answer[i] = j - i; break; }
            }
        }
        return answer;
    }
}
