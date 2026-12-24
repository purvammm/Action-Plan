// Wrong version w3 of P0072: Comparing the words letter by letter in place (generated from the reference by tools/run-java.mjs)
class Solution {
    public int minDistance(String word1, String word2) {
        int common = Math.min(word1.length(), word2.length());
        int ops = Math.abs(word1.length() - word2.length());    // insert or delete the extra letters at the end
        for (int i = 0; i < common; i++)
            if (word1.charAt(i) != word2.charAt(i)) ops++;        // replace every letter that differs in place
        return ops;
    }
}
