class Brute {
    // Tries every burst order by backtracking on the current row of balloons: n! orders, so only
    // for rows of up to about 9 balloons.
    public int maxCoins(int[] nums) {
        List<Integer> row = new ArrayList<>();
        for (int x : nums) row.add(x);
        return best(row);
    }

    private int best(List<Integer> row) {
        int most = 0;
        for (int k = 0; k < row.size(); k++) {
            int left = k > 0 ? row.get(k - 1) : 1, right = k + 1 < row.size() ? row.get(k + 1) : 1;
            int coins = left * row.get(k) * right;
            int burst = row.remove(k);                            // remove(int index) returns the value
            most = Math.max(most, coins + best(row));
            row.add(k, burst);                                    // put it back for the next choice
        }
        return most;
    }
}
