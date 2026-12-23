class Brute {
    // Try every length from n down to 1 and every start; the first palindrome found is a longest
    // one. O(n^3) time in the worst case, O(1) extra space.
    public String longestPalindrome(String s) {
        for (int len = s.length(); len >= 1; len--) {
            for (int start = 0; start + len <= s.length(); start++) {
                if (isPalindrome(s, start, start + len - 1)) return s.substring(start, start + len);
            }
        }
        return "";
    }

    private boolean isPalindrome(String s, int i, int j) {
        while (i < j) if (s.charAt(i++) != s.charAt(j--)) return false;
        return true;
    }
}
