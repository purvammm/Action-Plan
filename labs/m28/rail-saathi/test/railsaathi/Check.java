package railsaathi;

import java.util.Objects;

/** The assertions the tests use. Each one throws AssertionError with a readable message. */
final class Check {

    private Check() { }

    static void equal(Object expected, Object actual, String what) {
        if (!Objects.equals(expected, actual)) {
            throw new AssertionError(what + ": expected " + expected + " but was " + actual);
        }
    }

    /** For numbers: 4700 and 4700L are the same amount here, unlike Objects.equals(4700, 4700L). */
    static void equal(long expected, long actual, String what) {
        if (expected != actual) {
            throw new AssertionError(what + ": expected " + expected + " but was " + actual);
        }
    }

    static void isTrue(boolean condition, String what) {
        if (!condition) throw new AssertionError(what);
    }

    /** Runs the code and checks that it throws an exception of this type. */
    static <T extends Throwable> T throwsA(Class<T> type, Runnable code, String what) {
        try {
            code.run();
        } catch (Throwable e) {
            if (type.isInstance(e)) return type.cast(e);
            throw new AssertionError(what + ": expected " + type.getSimpleName() + " but got "
                    + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
        throw new AssertionError(what + ": expected " + type.getSimpleName() + " but nothing was thrown");
    }
}
