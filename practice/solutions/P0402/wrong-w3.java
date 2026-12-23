// Wrong version w3 of P0402: if instead of while when popping (generated from the reference by tools/run-java.mjs)
class Solution {
    public String removeKdigits(String num, int k) {
        StringBuilder stack = new StringBuilder(num.length());    // the kept digits, used as a stack
        // Invariant: stack + (the unread digits) is what is left after the removals made so far,
        // each of which removed the first digit bigger than its right neighbour; while k > 0,
        // the stack never has a bigger digit below a smaller one (it is non-decreasing).
        for (int i = 0; i < num.length(); i++) {
            char d = num.charAt(i);
            if (k > 0 && stack.length() > 0 && stack.charAt(stack.length() - 1) > d) {
                stack.setLength(stack.length() - 1);              // a bigger digit before a smaller one: drop it
                k--;
            }
            stack.append(d);
        }
        stack.setLength(stack.length() - k);                      // removals left over: drop the last (largest) digits
        int start = 0;
        while (start < stack.length() && stack.charAt(start) == '0') start++;   // no leading zeros
        return start == stack.length() ? "0" : stack.substring(start);
    }
}
