// Wrong version w1 of P0394: Reading only the last digit of a count (generated from the reference by tools/run-java.mjs)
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
                k = c - '0';                                 // keeps only the last digit
            } else if (c == '[') {
                counts.push(k);                              // save the state outside this bracket
                outer.push(current);
                current = new StringBuilder();
                k = 0;                                       // the next count starts from scratch
            } else if (c == ']') {
                StringBuilder before = outer.pop();          // close the bracket: repeat, then attach
                before.append(current.toString().repeat(counts.pop()));
                current = before;
            } else {
                current.append(c);
            }
        }
        return current.toString();
    }
}
