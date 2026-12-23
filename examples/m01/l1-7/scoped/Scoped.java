import java.util.concurrent.Executors;

// Scoped values (final in JDK 25, JEP 506): a value bound for the duration of
// a call, readable anywhere below it, immutable, and gone when the call returns.
public class Scoped {
    static final ScopedValue<String> CORRELATION_ID = ScopedValue.newInstance();

    static void handle(String orderId) {
        log("reserving stock for " + orderId);
        log("charging UPI for " + orderId);
    }

    static void log(String msg) {
        String id = CORRELATION_ID.isBound() ? CORRELATION_ID.get() : "-";
        System.out.println("[" + id + "] " + msg);
    }

    public static void main(String[] args) throws Exception {
        try (var ex = Executors.newVirtualThreadPerTaskExecutor()) {
            for (String[] req : new String[][] {{"c-7f3a", "RR-PNQ-2027-000123"}, {"c-91bd", "RR-BLR-2027-000456"}}) {
                ex.submit(() -> ScopedValue.where(CORRELATION_ID, req[0]).run(() -> handle(req[1]))).get();
            }
        }
        log("outside any scope");
    }
}
