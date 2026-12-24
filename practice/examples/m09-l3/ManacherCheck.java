import java.util.Random;

// Go deeper check: Manacher's algorithm against expand-around-centre on random strings, and the
// number of successful character comparisons each needs on the worst case for expansion.
public class ManacherCheck {
    static long expandSteps, manacherSteps;

    public static void main(String[] args) {
        Random rnd = new Random(5);
        int mismatches = 0;
        for (int t = 0; t < 2000; t++) {
            int n = 1 + rnd.nextInt(30);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < n; i++) sb.append((char) ('a' + rnd.nextInt(2)));
            String s = sb.toString();
            int[] p = manacher(s);
            int longest = 0, count = 0;
            for (int r : p) { longest = Math.max(longest, r - 1); count += r / 2; }
            if (longest != longestByExpansion(s) || count != countByExpansion(s)) mismatches++;
        }
        System.out.println("2000 random strings over {a, b}: mismatches " + mismatches);

        String same = "S".repeat(2000);
        expandSteps = 0;
        manacherSteps = 0;
        longestByExpansion(same);
        manacher(same);
        System.out.println("n = 2000, every coach S: expand-centre " + expandSteps + " steps, Manacher " + manacherSteps + " steps");
    }

    // Odd palindromes of t = #s0#s1#...#: p[i] is the radius (centre included) of the longest
    // palindrome of t centred at i; it is a palindrome of s of length p[i] - 1.
    static int[] manacher(String s) {
        int n = s.length(), m = 2 * n + 1;
        char[] t = new char[m];
        for (int i = 0; i < m; i++) t[i] = (i % 2 == 0) ? '#' : s.charAt(i / 2);
        int[] p = new int[m];
        int l = 0, r = -1;                       // t[l..r] is the palindrome found so far that reaches furthest right
        for (int i = 0; i < m; i++) {
            int k = (i > r) ? 1 : Math.min(p[l + r - i], r - i + 1);   // the mirror's radius, cut at r
            while (i - k >= 0 && i + k < m && t[i - k] == t[i + k]) {
                k++;
                manacherSteps++;
            }
            p[i] = k;
            if (i + k - 1 > r) { l = i - k + 1; r = i + k - 1; }
        }
        return p;
    }

    static int expand(String s, int lo, int hi) {
        while (lo >= 0 && hi < s.length() && s.charAt(lo) == s.charAt(hi)) { lo--; hi++; expandSteps++; }
        return hi - lo - 1;
    }

    static int longestByExpansion(String s) {
        int best = 0;
        for (int c = 0; c < s.length(); c++) best = Math.max(best, Math.max(expand(s, c, c), expand(s, c, c + 1)));
        return best;
    }

    static int countByExpansion(String s) {
        int count = 0;
        for (int c = 0; c < s.length(); c++) count += (expand(s, c, c) + 1) / 2 + expand(s, c, c + 1) / 2;
        return count;
    }
}
