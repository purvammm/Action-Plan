package in.rasoirush.catalogue;

/** Prints one line per pipeline stage, so the run script can show the path a request took. */
final class Trace {
    private Trace() {}

    static void log(String stage, String what) {
        System.out.printf("| %-11s %s%n", stage, what);
    }
}
