// FbTooSlow1.java · find-the-bug item fb-too-slow-1 (src/content/drills.js).
// Buggy holds the code the learner sees (between @code-start and @code-end; the line marked @bug is
// wrong), Fixed the corrected code (lines marked @fix). main prints the input, the expected output
// (from Fixed) and the observed output (from Buggy). Run: java --source 21 FbTooSlow1.java
import java.util.*;
import java.util.concurrent.Callable;

public class FbTooSlow1 {
    static class Buggy {
        // @code-start
        // Number of different PNRs in the day's log (up to 200 000 entries, time limit 2 seconds).
        static int distinct(String[] pnrs) {
            List<String> seen = new ArrayList<>(); // @bug
            for (String p : pnrs) if (!seen.contains(p)) seen.add(p);
            return seen.size();
        }
        // @code-end
    }

    static class Fixed {
        static int distinct(String[] pnrs) {
            Set<String> seen = new HashSet<>(); // @fix
            for (String p : pnrs) if (!seen.contains(p)) seen.add(p);
            return seen.size();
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
        String[] pnrs = new String[200_000];
        for (int i = 0; i < pnrs.length; i++) pnrs[i] = String.format("P%07d", i);
        System.out.println("input: distinct(pnrs) with 200 000 different PNRs, P0000000 to P0199999");
        System.out.println("expected: " + attemptWithin(() -> Fixed.distinct(pnrs), 2000));
        System.out.println("observed: " + attemptWithin(() -> Buggy.distinct(pnrs), 2000));
    }
}
