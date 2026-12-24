// Lesson 21.3 · Try it: the range [lo, hi] of open-bracket counts, one character at a time.
public class StarRange {
    public static void main(String[] args) {
        String s = "(*))*(";
        int lo = 0, hi = 0;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '(') { lo++; hi++; }
            else if (c == ')') { lo--; hi--; }
            else { lo--; hi++; }
            if (hi < 0) { System.out.println("after " + c + " at " + i + ": hi < 0, false"); return; }
            lo = Math.max(lo, 0);
            System.out.println("after " + c + " at " + i + ": [" + lo + ", " + hi + "]");
        }
        System.out.println("valid: " + (lo == 0));
    }
}
