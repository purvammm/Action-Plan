// Wrong version w3 of P1047: Comparing with the previous input letter (generated from the reference by tools/run-java.mjs)
class Solution {
    public String removeDuplicates(String s) {
        StringBuilder kept = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            if (i + 1 < s.length() && s.charAt(i) == s.charAt(i + 1)) {
                i++;                                  // skip both letters of the pair
            } else {
                kept.append(s.charAt(i));
            }
        }
        return kept.toString();
    }
}
