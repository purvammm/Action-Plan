// FbConstraint1.java · find-the-bug item fb-constraint-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbConstraint1.java
import java.util.Arrays;
import java.util.concurrent.Callable;

public class FbConstraint1 {
    static class Buggy {
        // @code-start
        // Names may mix upper- and lower-case letters; case does not matter.
        static int[] letterCounts(String name) {
            int[] count = new int[26];
            for (char c : name.toCharArray()) count[c - 'a']++; // @bug
            return count;
        }

        static boolean sameLetters(String a, String b) {
            return Arrays.equals(letterCounts(a), letterCounts(b));
        }
        // @code-end
    }

    static class Fixed {
        static int[] letterCounts(String name) {
            int[] count = new int[26];
            for (char c : name.toCharArray()) count[Character.toLowerCase(c) - 'a']++; // @fix
            return count;
        }

        static boolean sameLetters(String a, String b) {
            return Arrays.equals(letterCounts(a), letterCounts(b));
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
        System.out.println("input: sameLetters(\"Rewa\", \"Ware\")");
        System.out.println("expected: " + attempt(() -> Fixed.sameLetters("Rewa", "Ware")));
        System.out.println("observed: " + attempt(() -> Buggy.sameLetters("Rewa", "Ware")));
    }
}
