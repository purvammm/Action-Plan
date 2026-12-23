// Wrong version w2 of P1047: Reading an ArrayDeque stack in iteration order (generated from the reference by tools/run-java.mjs)
import java.util.*;

class Solution {
    public String removeDuplicates(String s) {
        ArrayDeque<Character> stack = new ArrayDeque<>();
        for (char c : s.toCharArray()) {
            if (!stack.isEmpty() && stack.peek() == c) stack.pop();
            else stack.push(c);
        }
        StringBuilder sb = new StringBuilder();
        for (char c : stack) sb.append(c);            // iterates from the top of the stack down
        return sb.toString();
    }
}
