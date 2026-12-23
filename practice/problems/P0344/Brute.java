class Brute {
    // Copy in reverse order into a second array, then copy back: O(n) time, O(n) extra space.
    public void reverseString(char[] s) {
        char[] copy = new char[s.length];
        for (int i = 0; i < s.length; i++) copy[i] = s[s.length - 1 - i];
        System.arraycopy(copy, 0, s, 0, s.length);
    }
}
