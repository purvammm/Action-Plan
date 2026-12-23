// Wrong version w1 of P0151: Splitting without trimming first (generated from the reference by tools/run-java.mjs)
class Solution {
    public String reverseWords(String s) {
        // trim() first: a leading space would make split return an empty first word.
        // "\\s+" splits on any run of spaces, so no empty words appear between words.
        String[] words = s.split("\\s+");
        StringBuilder out = new StringBuilder(s.length());
        // Invariant: before index i is handled, out holds words[last], ..., words[i + 1], each followed by one space.
        for (int i = words.length - 1; i >= 0; i--) {
            out.append(words[i]);
            if (i > 0) out.append(' ');                       // a separator only between words
        }
        return out.toString();
    }
}
