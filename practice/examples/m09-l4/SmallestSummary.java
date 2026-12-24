// A rake's summary code lists each coach class once, in an order that appears along the rake
// (a subsequence), and Rail Saathi prints the alphabetically smallest such code so that the same
// rake always gets the same code. Classes: A AC, G general, L luggage, P pantry, S sleeper.
// A StringBuilder is the stack: append pushes, setLength(length - 1) pops, both O(1).
public class SmallestSummary {
    public static void main(String[] args) {
        System.out.println(summary("SGASGLAS", true));
        for (String rake : new String[]{"LSGASGL", "PSAPGAS", "GGGA"}) {
            System.out.println(rake + " -> " + summary(rake, false));
        }
    }

    static String summary(String rake, boolean show) {
        int[] last = new int[26];
        for (int i = 0; i < rake.length(); i++) last[rake.charAt(i) - 'A'] = i;
        boolean[] inStack = new boolean[26];
        StringBuilder stack = new StringBuilder();
        StringBuilder log = new StringBuilder();
        // Invariant: stack is the smallest code for rake[0..i) that can still be completed, and
        // every letter above a smaller one is there because it does not occur again later.
        for (int i = 0; i < rake.length(); i++) {
            char c = rake.charAt(i);
            if (!inStack[c - 'A']) {
                while (stack.length() > 0) {
                    char top = stack.charAt(stack.length() - 1);
                    if (top < c || last[top - 'A'] < i) break;   // top is smaller, or this is its last copy
                    stack.setLength(stack.length() - 1);           // pop: a later copy of top will come
                    inStack[top - 'A'] = false;
                }
                stack.append(c);
                inStack[c - 'A'] = true;
            }
            if (show) log.append(c).append(':').append(stack).append(' ');
        }
        return show ? log.toString().trim() + " -> " + stack : stack.toString();
    }
}
