// Wrong version w3 of P0394: Dropping the text before the bracket (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public String decodeString(String s) {
        Deque<Integer> counts = new ArrayDeque<>();          // repeat count of each open bracket
        Deque<StringBuilder> outer = new ArrayDeque<>();     // text decoded before each open bracket
        StringBuilder current = new StringBuilder();         // decoded text of the innermost open bracket
        int k = 0;                                           // the count being read
        // Invariant: after reading s[0..i), current is the decoded text since the innermost open
        // '[' (or since the start), and for every open bracket, outer holds the decoded text
        // that came before it on its level and counts holds its repeat count, innermost on top.
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c >= '0' && c <= '9') {
                k = k * 10 + (c - '0');                      // counts can have several digits
            } else if (c == '[') {
                counts.push(k);                              // save the state outside this bracket
                outer.push(current);
                current = new StringBuilder();
                k = 0;                                       // the next count starts from scratch
            } else if (c == ']') {
                outer.pop();                                 // the saved text is thrown away
                current = new StringBuilder(current.toString().repeat(counts.pop()));
            } else {
                current.append(c);
            }
        }
        return current.toString();
    }
}
