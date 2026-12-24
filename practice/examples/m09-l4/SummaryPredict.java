// Try-it check: the smallest code with each class once, for a rake not in the worked example.
public class SummaryPredict {
    public static void main(String[] args) {
        String rake = "GSLGAS";
        int[] last = new int[26];
        for (int i = 0; i < rake.length(); i++) last[rake.charAt(i) - 'A'] = i;
        boolean[] inStack = new boolean[26];
        StringBuilder stack = new StringBuilder();
        for (int i = 0; i < rake.length(); i++) {
            char c = rake.charAt(i);
            if (inStack[c - 'A']) continue;
            while (stack.length() > 0 && stack.charAt(stack.length() - 1) > c
                    && last[stack.charAt(stack.length() - 1) - 'A'] > i) {
                inStack[stack.charAt(stack.length() - 1) - 'A'] = false;
                stack.setLength(stack.length() - 1);
            }
            stack.append(c);
            inStack[c - 'A'] = true;
        }
        System.out.println(stack);
    }
}
