package in.rasoirush.catalogue;

/** Where the last read on this thread was answered from, for printing only. */
final class Source {

    private static final ThreadLocal<String> LAST = new ThreadLocal<>();

    private Source() {}

    static void set(String source) {
        LAST.set(source);
    }

    static String last() {
        return LAST.get();
    }
}
