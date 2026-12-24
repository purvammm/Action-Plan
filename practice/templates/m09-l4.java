import java.util.*;

class StackStringTemplates {
    // Matching: push what each opener needs; a closer must equal the top.
    // Invariant: expected holds the closer of every still-open bracket, innermost on top.
    static boolean isBalanced(String s) {
        Deque<Character> expected = new ArrayDeque<>();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(') expected.push(')');
            else if (c == '[') expected.push(']');
            else if (c == '{') expected.push('}');
            else if (expected.isEmpty() || expected.pop() != c) return false;   // check empty before pop
        }
        return expected.isEmpty();                                            // nothing left open
    }

    // A stack of tokens: a name goes one level in, ".." comes one level out.
    // Invariant: route holds the levels of the current position, outermost first (top = last).
    static String simplify(String path) {
        Deque<String> route = new ArrayDeque<>();
        for (String part : path.split("/")) {
            if (part.isEmpty() || part.equals(".")) continue;                // equals, never ==
            if (part.equals("..")) {
                if (!route.isEmpty()) route.pollLast();
            } else {
                route.addLast(part);
            }
        }
        return "/" + String.join("/", route);                                // reads from the first element
    }

    // Nesting with saved state: at an opener, save the outer text and start a new one; at a closer,
    // combine the inner text (here: reversed) into the saved outer text.
    // Invariant: current is the text since the innermost open bracket; saved holds, innermost on
    // top, the text that came before each open bracket on its level.
    static String reverseInsideBrackets(String s) {
        Deque<StringBuilder> saved = new ArrayDeque<>();
        StringBuilder current = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(') {
                saved.push(current);                                          // what varies: also save a count, an operator
                current = new StringBuilder();
            } else if (c == ')') {
                StringBuilder outer = saved.pop();
                outer.append(current.reverse());                              // what varies: repeat, evaluate, wrap
                current = outer;
            } else {
                current.append(c);
            }
        }
        return current.toString();
    }

    // Monotonic stack: the smallest subsequence that keeps every distinct letter exactly once.
    // Invariant: stack is the smallest choice for s[0..i) that can still be completed; a letter
    // above a smaller one stays only because it does not occur again later.
    static String smallestDistinct(String s) {
        int[] last = new int[26];
        for (int i = 0; i < s.length(); i++) last[s.charAt(i) - 'a'] = i;
        boolean[] inStack = new boolean[26];
        StringBuilder stack = new StringBuilder();                            // append = push, setLength = pop
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (inStack[c - 'a']) continue;
            while (stack.length() > 0) {
                char top = stack.charAt(stack.length() - 1);
                if (top < c || last[top - 'a'] < i) break;                   // what varies: the condition that allows a pop
                stack.setLength(stack.length() - 1);
                inStack[top - 'a'] = false;
            }
            stack.append(c);
            inStack[c - 'a'] = true;
        }
        return stack.toString();
    }
}
