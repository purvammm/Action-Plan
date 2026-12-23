// Wrong version w1 of P0344: Swapping all the way to the end (generated from the reference by tools/run-java.mjs)
class Solution {
    public void reverseString(char[] s) {
        int n = s.length;
        for (int i = 0; i < n; i++) {           // should stop at the middle: i < n / 2
            char tmp = s[i];
            s[i] = s[n - 1 - i];
            s[n - 1 - i] = tmp;
        }
    }
}
