// Wrong version w2 of P0344: Swapping without a temporary (generated from the reference by tools/run-java.mjs)
class Solution {
    public void reverseString(char[] s) {
        // Invariant: s[0..left) and s(right..n - 1] already hold their final characters, and the
        // middle part s[left..right] is still in its original order.
        int left = 0, right = s.length - 1;
        while (left < right) {
            s[left] = s[right];                      // the old s[left] is lost here
            s[right] = s[left];
            left++;
            right--;
        }
    }
}
