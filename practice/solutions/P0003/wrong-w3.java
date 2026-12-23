// Wrong version w3 of P0003: Counting only lower-case letters (generated from the reference by tools/run-java.mjs)
class Solution {
    public int lengthOfLongestSubstring(String s) {
        int[] count = new int[26];                       // assumes 'a' to 'z' only
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            int c = s.charAt(right) - 'a';
            count[c]++;
            while (count[c] > 1) count[s.charAt(left++) - 'a']--;
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}
