class Solution {
    public void reverseString(char[] s) {
        // Invariant: s[0..left) and s(right..n - 1] already hold their final characters, and the
        // middle part s[left..right] is still in its original order.
        int left = 0, right = s.length - 1;
        while (left < right) {
            char tmp = s[left];                      // save before overwriting
            s[left] = s[right];
            s[right] = tmp;
            Trace.row("left", left, "right", right, "s after the swap", new String(s)); // @trace
            left++;
            right--;
        }
    }
}
