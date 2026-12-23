class Brute {
    // Tries every order of the numbers (n! orders) and keeps the largest concatenation.
    public String largestNumber(int[] nums) {
        String[] parts = new String[nums.length];
        for (int i = 0; i < nums.length; i++) parts[i] = String.valueOf(nums[i]);
        String best = best(parts, 0);
        return best.charAt(0) == '0' ? "0" : best;     // a leading 0 means every number is 0
    }

    private String best(String[] parts, int at) {
        if (at == parts.length) return String.join("", parts);
        String best = null;
        for (int i = at; i < parts.length; i++) {
            swap(parts, at, i);
            String s = best(parts, at + 1);
            if (best == null || s.compareTo(best) > 0) best = s;   // same length, so string order is numeric order
            swap(parts, at, i);
        }
        return best;
    }

    private void swap(String[] a, int i, int j) {
        String t = a[i];
        a[i] = a[j];
        a[j] = t;
    }
}
