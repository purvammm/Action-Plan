// FbOffByOne2.java · find-the-bug item fb-off-by-one-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbOffByOne2.java
import java.util.concurrent.Callable;

public class FbOffByOne2 {
    static class Buggy {
        // @code-start
        // Length of the longest palindrome that grows outwards from s[i..j] (j = i or j = i + 1).
        static int expand(String s, int i, int j) {
            while (i >= 0 && j < s.length() && s.charAt(i) == s.charAt(j)) {
                i--;
                j++;
            }
            return j - i + 1; // @bug
        }

        static int longestPalindrome(String s) {
            int best = 0;
            for (int c = 0; c < s.length(); c++)
                best = Math.max(best, Math.max(expand(s, c, c), expand(s, c, c + 1)));
            return best;
        }
        // @code-end
    }

    static class Fixed {
        static int expand(String s, int i, int j) {
            while (i >= 0 && j < s.length() && s.charAt(i) == s.charAt(j)) {
                i--;
                j++;
            }
            return j - i - 1; // @fix
        }

        static int longestPalindrome(String s) {
            int best = 0;
            for (int c = 0; c < s.length(); c++)
                best = Math.max(best, Math.max(expand(s, c, c), expand(s, c, c + 1)));
            return best;
        }
    }

    static String attempt(Callable<?> task) {
        try {
            return String.valueOf(task.call());
        } catch (NullPointerException e) {
            return "NullPointerException";
        } catch (Throwable e) {
            return e.getClass().getSimpleName() + (e.getMessage() == null ? "" : ": " + e.getMessage());
        }
    }

    public static void main(String[] args) {
        System.out.println("input: longestPalindrome(\"abaxy\")");
        System.out.println("expected: " + attempt(() -> Fixed.longestPalindrome("abaxy")));
        System.out.println("observed: " + attempt(() -> Buggy.longestPalindrome("abaxy")));
    }
}
