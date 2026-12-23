class Brute {
    // Count every value with a map and return the one seen more than n / 2 times: O(n) time, O(n) space.
    public int majorityElement(int[] nums) {
        java.util.Map<Integer, Integer> count = new java.util.HashMap<>();
        for (int x : nums) count.merge(x, 1, Integer::sum);
        for (java.util.Map.Entry<Integer, Integer> e : count.entrySet())
            if (e.getValue() > nums.length / 2) return e.getKey();
        throw new IllegalArgumentException("no majority element");
    }
}
