// Try-it check: after the loop, lo and hi are one step past the palindrome on each side.
public class ExpandBug {
    public static void main(String[] args) {
        System.out.println("buggy: " + expand("aba", 1, 1, true) + ", fixed: " + expand("aba", 1, 1, false));
    }

    static int expand(String s, int lo, int hi, boolean buggy) {
        while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) {
            lo--;
            hi++;
        }
        return buggy ? hi - lo + 1 : hi - lo - 1;
    }
}
