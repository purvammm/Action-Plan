package in.rasoirush.system;

import org.junit.jupiter.api.extension.BeforeEachCallback;
import org.junit.jupiter.api.extension.ExtensionContext;
import org.junit.jupiter.api.extension.TestWatcher;

/**
 * Every check prints its own line. If a check breaks before it can (an exception, a missing file),
 * this writes the FAIL line for it, so verify never reports PASS over a check that did not run.
 * Registered for all tests through META-INF/services and junit-platform.properties.
 */
public class ReportOnFailure implements BeforeEachCallback, TestWatcher {

    private static final ExtensionContext.Namespace NS = ExtensionContext.Namespace.create(ReportOnFailure.class);

    @Override
    public void beforeEach(ExtensionContext context) {
        context.getStore(NS).put("lines", Report.lines());
    }

    @Override
    public void testFailed(ExtensionContext context, Throwable cause) {
        Integer before = context.getStore(NS).get("lines", Integer.class);
        if (before != null && Report.lines() == before) {
            String message = String.valueOf(cause.getMessage()).lines().findFirst().orElse(cause.getClass().getSimpleName());
            Report.fail(context.getRequiredTestClass().getSimpleName() + "." + context.getRequiredTestMethod().getName()
                    + " broke before reporting: " + cause.getClass().getSimpleName() + ": " + message);
        }
    }
}
