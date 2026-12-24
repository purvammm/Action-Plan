// Wrong version w3 of P0767: Round-robin through the alphabet (generated from the reference by tools/run-java.mjs)
class Solution {
    public String reorganizeString(String s) {
        int[] count = new int[26];
        for (char c : s.toCharArray()) count[c - 'a']++;
        StringBuilder out = new StringBuilder();
        while (out.length() < s.length()) {              // one round: every letter left, once
            for (int letter = 0; letter < 26; letter++) {
                if (count[letter] > 0) { out.append((char) ('a' + letter)); count[letter]--; }
            }
        }
        for (int i = 1; i < out.length(); i++) if (out.charAt(i) == out.charAt(i - 1)) return "";
        return out.toString();
    }
}
