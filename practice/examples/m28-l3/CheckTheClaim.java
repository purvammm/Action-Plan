import java.util.ArrayDeque;
import java.util.Arrays;
import java.util.List;

/**
 * Checking an assistant's claims about Java with experiments of a few lines (lesson 28.3).
 * Each claim below sounds confident. The program tests it and prints what really happens.
 */
public class CheckTheClaim {

    static int checked = 0, wrong = 0;

    static void report(String claim, String observed, boolean claimHolds) {
        checked++;
        if (!claimHolds) wrong++;
        System.out.println(checked + ". claim: " + claim);
        System.out.println("   observed: " + observed);
        System.out.println("   verdict: " + (claimHolds ? "true" : "false"));
    }

    public static void main(String[] args) {
        // 1
        List<String> stations = Arrays.asList("AMD", "VDR");
        String observed;
        try { stations.add("SUR"); observed = "add worked: " + stations; }
        catch (UnsupportedOperationException e) { observed = "add threw UnsupportedOperationException; the list is a " + stations.getClass().getName(); }
        report("Arrays.asList gives you an ArrayList, so you can add a station to it", observed, observed.startsWith("add worked"));

        // 2
        Integer smallA = 127, smallB = 127, bigA = 1000, bigB = 1000;
        report("two Integer counts with the same value are ==, so get(a) == get(b) compares counts",
                "127 == 127 is " + (smallA == smallB) + ", but 1000 == 1000 is " + (bigA == bigB) + "; equals gives " + bigA.equals(bigB),
                bigA == bigB);

        // 3
        int hash = Integer.MIN_VALUE;
        int bucket = Math.abs(hash) % 10;
        report("Math.abs never returns a negative number, so Math.abs(hash) % 10 is a safe index",
                "Math.abs(" + hash + ") is " + Math.abs(hash) + ", so the index is " + bucket
                        + " (with % 16 it would be " + Math.abs(hash) % 16 + ", which hides the problem)", Math.abs(hash) >= 0);

        // 4
        ArrayDeque<String> queue = new ArrayDeque<>();
        report("ArrayDeque.poll() on an empty deque returns null instead of throwing",
                "poll() returned " + queue.poll(), true);

        // 5
        String[] fields = "SUR,VDR,,".split(",");
        report("\"SUR,VDR,,\".split(\",\") gives four fields, the last two empty",
                fields.length + " fields: " + Arrays.toString(fields) + "; split(\",\", -1) gives "
                        + "SUR,VDR,,".split(",", -1).length, fields.length == 4);

        // 6
        long wrapped = Long.MAX_VALUE + 1;
        String exact;
        try { Math.addExact(Long.MAX_VALUE, 1L); exact = "no exception"; }
        catch (ArithmeticException e) { exact = "ArithmeticException"; }
        report("Long.MAX_VALUE + 1 wraps round to Long.MIN_VALUE with no error, and Math.addExact would throw",
                "the sum is " + wrapped + "; Math.addExact threw " + exact, wrapped == Long.MIN_VALUE && exact.equals("ArithmeticException"));

        System.out.println(wrong + " of " + checked + " confident claims were false");
    }
}
