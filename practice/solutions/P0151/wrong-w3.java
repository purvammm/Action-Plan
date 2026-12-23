// Wrong version w3 of P0151: A hand-written scan that writes an empty last word (generated from the reference by tools/run-java.mjs)
class Solution {
    public String reverseWords(String s) {
        StringBuilder out = new StringBuilder();
        int i = s.length() - 1;
        while (i >= 0) {
            while (i >= 0 && s.charAt(i) == ' ') i--;     // skip spaces
            int end = i;
            while (i >= 0 && s.charAt(i) != ' ') i--;     // find the start of the word
            if (out.length() > 0) out.append(' ');
            out.append(s, i + 1, end + 1);                 // may append an empty word
        }
        return out.toString();
    }
}
