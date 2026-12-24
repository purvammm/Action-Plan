import java.util.ArrayDeque;
import java.util.LinkedHashSet;
import java.util.Set;

/**
 * Finding the first wrong state in code you did not write (lesson 28.2).
 *
 * A one-coach ledger keeps a counter of free seats next to the set of confirmed PNRs and a
 * queue of waiting ones. Its documented rule is the invariant to check:
 *     free == capacity - confirmed.size()
 * The symptom (more passengers confirmed than there are seats) shows up late. Checking the
 * invariant after every step of the scenario points at the step that really broke it.
 */
public class FirstWrongState {

    static final class Ledger {
        final int capacity;
        final boolean fixed;
        int free;
        final Set<String> confirmed = new LinkedHashSet<>();
        final ArrayDeque<String> waiting = new ArrayDeque<>();

        Ledger(int capacity, boolean fixed) { this.capacity = capacity; this.free = capacity; this.fixed = fixed; }

        String book(String pnr) {
            if (free > 0) { free--; confirmed.add(pnr); return "confirmed"; }
            waiting.add(pnr);
            return "waiting";
        }

        String cancel(String pnr) {
            if (!fixed) free++;                              // the bug: also runs for a waiting PNR
            if (confirmed.remove(pnr)) {
                if (fixed) free++;                           // the fix: only a confirmed seat is freed
                promote();
                return "seat freed";
            }
            waiting.remove(pnr);
            return "left the waitlist";
        }

        void promote() {
            if (free > 0 && !waiting.isEmpty()) { free--; confirmed.add(waiting.poll()); }
        }

        String invariant() {
            int expected = capacity - confirmed.size();
            return free == expected ? "ok" : "BROKEN: free is " + free + " but " + capacity + " - " + confirmed.size() + " = " + expected;
        }
    }

    static final String[][] SCENARIO = {
        { "book", "A1" }, { "book", "B2" }, { "book", "C3" }, { "book", "W1" }, { "book", "W2" },
        { "cancel", "W2" }, { "cancel", "A1" }, { "book", "D4" }
    };

    /** Replays the scenario; returns { the first step that breaks the invariant, the first step with a visible double booking } (0 = never). */
    static int[] replay(Ledger ledger, boolean print) {
        int firstWrong = 0, firstSymptom = 0;
        for (int i = 0; i < SCENARIO.length; i++) {
            String op = SCENARIO[i][0], pnr = SCENARIO[i][1];
            String result = op.equals("book") ? ledger.book(pnr) : ledger.cancel(pnr);
            String inv = ledger.invariant();
            if (firstWrong == 0 && !inv.equals("ok")) firstWrong = i + 1;
            if (firstSymptom == 0 && ledger.confirmed.size() > ledger.capacity) firstSymptom = i + 1;
            if (print) System.out.printf("%d  %-6s %-3s %-17s free %d  confirmed %-19s waiting %-8s %s%n",
                    i + 1, op, pnr, result, ledger.free, ledger.confirmed, ledger.waiting, inv);
        }
        return new int[] { firstWrong, firstSymptom };
    }

    public static void main(String[] args) {
        Ledger buggy = new Ledger(3, false);
        int[] steps = replay(buggy, true);
        System.out.println("symptom: after step " + steps[1] + ", " + buggy.confirmed.size() + " passengers are confirmed in "
                + buggy.capacity + " seats");
        System.out.println("first wrong state: after step " + steps[0] + " (" + SCENARIO[steps[0] - 1][0] + " "
                + SCENARIO[steps[0] - 1][1] + "), " + (steps[1] - steps[0]) + " steps earlier");
        Ledger fixed = new Ledger(3, true);
        int[] again = replay(fixed, false);
        System.out.println("with the fix: " + (again[0] == 0 ? "the invariant holds after all " + SCENARIO.length + " steps" : "still broken at step " + again[0])
                + ", " + fixed.confirmed.size() + " confirmed in " + fixed.capacity + " seats");
    }
}
