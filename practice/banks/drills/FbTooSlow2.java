// FbTooSlow2.java · find-the-bug item fb-too-slow-2 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbTooSlow2.java
import java.util.concurrent.Callable;

public class FbTooSlow2 {
    static class Buggy {
        // @code-start
        // Is the ticket serial number (up to 10^12) prime? Time limit 2 seconds.
        static boolean isPrime(long n) {
            if (n < 2) return false;
            for (long d = 2; d < n; d++) // @bug
                if (n % d == 0) return false;
            return true;
        }
        // @code-end
    }

    static class Fixed {
        static boolean isPrime(long n) {
            if (n < 2) return false;
            for (long d = 2; d * d <= n; d++) // @fix
                if (n % d == 0) return false;
            return true;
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

    static String attemptWithin(Callable<?> task, long millis) throws InterruptedException {
        String[] out = new String[1];
        Thread t = new Thread(() -> out[0] = attempt(task));
        t.setDaemon(true);
        t.start();
        t.join(millis);
        return t.isAlive() ? "still running after " + millis / 1000 + " s (time limit exceeded)" : out[0];
    }

    public static void main(String[] args) throws InterruptedException {
        System.out.println("input: isPrime(999999999989)");
        System.out.println("expected: " + attemptWithin(() -> Fixed.isPrime(999_999_999_989L), 2000));
        System.out.println("observed: " + attemptWithin(() -> Buggy.isPrime(999_999_999_989L), 2000));
    }
}
