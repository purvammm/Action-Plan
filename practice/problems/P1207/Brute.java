class Brute {
    // Count every element's value by rescanning, then compare the counts of every pair of
    // different values as plain ints: O(n^2) time, O(n) space.
    public boolean uniqueOccurrences(int[] arr) {
        int n = arr.length;
        int[] cnt = new int[n];
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++)
                if (arr[j] == arr[i]) cnt[i]++;
        for (int i = 0; i < n; i++)
            for (int j = 0; j < n; j++)
                if (arr[i] != arr[j] && cnt[i] == cnt[j]) return false;
        return true;
    }
}
