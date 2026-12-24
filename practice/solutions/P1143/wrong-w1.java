// Wrong version w1 of P1143: Matching each letter at its first chance (generated from the reference by tools/run-java.mjs)
class Solution {
    public int longestCommonSubsequence(String text1, String text2) {
        int count = 0, from = 0;
        for (int i = 0; i < text1.length(); i++) {        // pair each letter with its next copy in text2
            int k = text2.indexOf(text1.charAt(i), from);
            if (k >= 0) {
                count++;
                from = k + 1;
            }
        }
        return count;
    }
}
