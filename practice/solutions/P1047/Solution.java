class Solution {
    public String removeDuplicates(String s) {
        // Invariant: after reading s[0..i), kept is the fully reduced form of s[0..i): no two
        // neighbouring letters in it are equal. Its last letter is the top of the stack.
        StringBuilder kept = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            int last = kept.length() - 1;
            if (last >= 0 && kept.charAt(last) == c) {
                kept.setLength(last);                 // c cancels the top letter: pop
                Trace.row("i", i, "s[i]", c, "top before", String.valueOf(c), "action", "pop", "kept", kept.toString()); // @trace
            } else {
                kept.append(c);                       // push: amortised O(1), the buffer doubles when full
                Trace.row("i", i, "s[i]", c, "top before", last >= 0 ? String.valueOf(kept.charAt(last)) : "(empty)", "action", "push", "kept", kept.toString()); // @trace
            }
        }
        return kept.toString();
    }
}
