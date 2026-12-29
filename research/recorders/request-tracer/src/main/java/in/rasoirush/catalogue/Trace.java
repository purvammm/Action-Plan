package in.rasoirush.catalogue;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Collects the stages one request passes, in order. Requests are sent one at a time, so a single
 * list is enough; the servlet request listener marks the end of each request.
 */
final class Trace {
    private static final List<Map<String, String>> EVENTS = new ArrayList<>();
    private static boolean done;

    private Trace() {}

    static synchronized void log(String stage, String text) {
        Map<String, String> e = new LinkedHashMap<>();
        e.put("stage", stage);
        e.put("text", text);
        EVENTS.add(e);
    }

    static synchronized void reset() {
        EVENTS.clear();
        done = false;
    }

    static synchronized void finished() {
        done = true;
        Trace.class.notifyAll();
    }

    /** Waits until Tomcat has finished the request (including any ERROR dispatch), then copies the events. */
    static synchronized List<Map<String, String>> await() throws InterruptedException {
        long until = System.currentTimeMillis() + 5_000;
        while (!done && System.currentTimeMillis() < until) Trace.class.wait(100);
        if (!done) throw new IllegalStateException("request did not finish: " + EVENTS);
        return new ArrayList<>(EVENTS);
    }
}
