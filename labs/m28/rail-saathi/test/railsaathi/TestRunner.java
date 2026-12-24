package railsaathi;

import java.util.ArrayList;
import java.util.List;

/**
 * Runs the project's tests without any library:
 *
 *   java -cp out railsaathi.TestRunner            every test
 *   java -cp out railsaathi.TestRunner Group      only the tests whose name contains "Group"
 *
 * A test is a named piece of code that throws when it fails. Each test class lists its
 * tests in a static tests() method, and main() below collects them.
 */
public final class TestRunner {

    /** One test: its name and its body. */
    public record TestCase(String name, Runnable body) { }

    static TestCase test(String name, Runnable body) {
        return new TestCase(name, body);
    }

    public static void main(String[] args) {
        List<TestCase> all = new ArrayList<>();
        all.addAll(SeatMapTest.tests());
        all.addAll(FareCalculatorTest.tests());
        all.addAll(BookingServiceTest.tests());
        all.addAll(GroupBookingTest.tests());

        String filter = args.length > 0 ? args[0] : "";
        int ran = 0, failed = 0;
        for (TestCase t : all) {
            if (!t.name().contains(filter)) continue;
            ran++;
            try {
                t.body().run();
                System.out.println("PASS  " + t.name());
            } catch (Throwable e) {          // a failed check, or any exception the code threw
                failed++;
                System.out.println("FAIL  " + t.name());
                System.out.println("      " + describe(e));
            }
        }
        System.out.println();
        System.out.println((ran - failed) + " of " + ran + " tests passed" + (failed > 0 ? ", " + failed + " failed" : ""));
        if (ran == 0) System.out.println("No test name contains \"" + filter + "\".");
        if (failed > 0 || ran == 0) System.exit(1);
    }

    /** A failed check prints its message; any other exception also says where it was thrown. */
    private static String describe(Throwable e) {
        if (e instanceof AssertionError) return e.getMessage();
        String where = "";
        for (StackTraceElement f : e.getStackTrace()) {
            if (f.getClassName().startsWith("railsaathi.") && !f.getClassName().endsWith("Test")
                    && !f.getClassName().startsWith("railsaathi.TestRunner")) {
                where = " (at " + f.getFileName() + ":" + f.getLineNumber() + ")";
                break;
            }
        }
        return e.getClass().getSimpleName() + ": " + e.getMessage() + where;
    }
}
