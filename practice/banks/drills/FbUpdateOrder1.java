// FbUpdateOrder1.java · find-the-bug item fb-update-order-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbUpdateOrder1.java
import java.util.Arrays;
import java.util.concurrent.Callable;

public class FbUpdateOrder1 {
    static class Buggy {
        // @code-start
        // Reverse the coach order in place.
        static void reverse(int[] coaches) {
            for (int i = 0, j = coaches.length - 1; i < j; i++, j--) {
                int tmp = coaches[i];
                coaches[i] = coaches[j];
                coaches[j] = coaches[i]; // @bug
            }
        }
        // @code-end
    }

    static class Fixed {
        static void reverse(int[] coaches) {
            for (int i = 0, j = coaches.length - 1; i < j; i++, j--) {
                int tmp = coaches[i];
                coaches[i] = coaches[j];
                coaches[j] = tmp; // @fix
            }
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
        System.out.println("input: reverse([1, 2, 3, 4])");
        System.out.println("expected: " + attempt(() -> { int[] a = {1, 2, 3, 4}; Fixed.reverse(a); return Arrays.toString(a); }));
        System.out.println("observed: " + attempt(() -> { int[] a = {1, 2, 3, 4}; Buggy.reverse(a); return Arrays.toString(a); }));
    }
}
