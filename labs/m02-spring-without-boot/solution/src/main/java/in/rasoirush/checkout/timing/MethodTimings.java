package in.rasoirush.checkout.timing;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.LongAdder;

import org.springframework.stereotype.Component;

/** What the TimingAspect saw, per method: calls, failed calls and total time. Safe to share between threads. */
@Component
public class MethodTimings {

    private record Totals(LongAdder calls, LongAdder failures, LongAdder nanos) {
        Totals() {
            this(new LongAdder(), new LongAdder(), new LongAdder());
        }
    }

    private final Map<String, Totals> byMethod = new ConcurrentHashMap<>();

    public void record(String method, long nanos, boolean failed) {
        Totals totals = byMethod.computeIfAbsent(method, unused -> new Totals());
        totals.calls().increment();
        totals.nanos().add(nanos);
        if (failed) {
            totals.failures().increment();
        }
    }

    /** How many calls the aspect saw, for example count("OrderService.place"). */
    public long count(String method) {
        Totals totals = byMethod.get(method);
        return totals == null ? 0 : totals.calls().sum();
    }

    public long failures(String method) {
        Totals totals = byMethod.get(method);
        return totals == null ? 0 : totals.failures().sum();
    }

    public long totalMillis(String method) {
        Totals totals = byMethod.get(method);
        return totals == null ? 0 : totals.nanos().sum() / 1_000_000;
    }

    public List<String> methods() {
        return byMethod.keySet().stream().sorted().toList();
    }

    public void clear() {
        byMethod.clear();
    }
}
