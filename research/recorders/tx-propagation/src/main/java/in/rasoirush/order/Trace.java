package in.rasoirush.order;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.AppenderBase;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Collects one scenario's events in the order they happen on the calling thread: the transaction
 * manager's DEBUG decisions (through a Logback appender), each service method entry with the
 * real call stack and transaction state, what the code did, and the SQL Hibernate sent.
 */
final class Trace {
    private static final List<Map<String, Object>> EVENTS = new ArrayList<>();
    private static volatile boolean recording;
    static JdbcClient jdbc;

    private Trace() {}

    static void start() { EVENTS.clear(); recording = true; }

    static List<Map<String, Object>> stop() { recording = false; return new ArrayList<>(EVENTS); }

    static void add(String kind, String text) {
        if (!recording) return;
        Map<String, Object> e = new LinkedHashMap<>();
        e.put("k", kind);
        e.put("text", text);
        EVENTS.add(e);
    }

    /** At the top of a service method: who called it (the real stack) and which transaction it sees. */
    static void enter(String method) {
        if (!recording) return;
        Map<String, Object> e = new LinkedHashMap<>();
        e.put("k", "enter");
        e.put("text", method);
        List<String> stack = StackWalker.getInstance().walk(s -> s.skip(1)
                .map(f -> f.getClassName() + "." + f.getMethodName())
                .takeWhile(f -> !f.startsWith("in.rasoirush.order.PropagationApp"))
                .filter(Trace::shown)
                .map(f -> f.replace("in.rasoirush.order.", "").replace("org.springframework.", "o.s."))
                .toList());
        e.put("stack", stack);
        boolean active = TransactionSynchronizationManager.isActualTransactionActive();
        String name = TransactionSynchronizationManager.getCurrentTransactionName();
        e.put("tx", active && name != null ? name.replace("in.rasoirush.order.", "") : null);
        e.put("backend", active ? jdbc.sql("select pg_backend_pid()").query(Integer.class).single() : null);
        EVENTS.add(e);
    }

    /** Frames worth showing: our classes (including the CGLIB proxies) and Spring's transaction interceptor. */
    private static boolean shown(String frame) {
        return (frame.startsWith("in.rasoirush.order.") && !frame.startsWith("in.rasoirush.order.Trace"))
                || frame.equals("org.springframework.transaction.interceptor.TransactionInterceptor.invoke");
    }

    static <T extends Throwable> T thrown(T ex) {
        add("throw", ex.getClass().getSimpleName() + ": " + ex.getMessage());
        return ex;
    }

    /** Receives the DEBUG lines of the transaction managers. */
    static final class TxAppender extends AppenderBase<ILoggingEvent> {
        @Override
        protected void append(ILoggingEvent event) {
            add("tx", event.getFormattedMessage());
        }
    }
}
