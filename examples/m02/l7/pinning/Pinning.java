import java.lang.foreign.Arena;
import java.lang.foreign.FunctionDescriptor;
import java.lang.foreign.Linker;
import java.lang.foreign.MemorySegment;
import java.lang.foreign.ValueLayout;
import java.lang.invoke.MethodHandle;
import java.lang.invoke.MethodHandles;
import java.lang.invoke.MethodType;
import java.time.Duration;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import jdk.jfr.consumer.RecordingStream;

/**
 * Pinning: when a virtual thread blocks but cannot leave its carrier (platform) thread.
 * 32 virtual threads each sleep 50 ms, on as many carriers as there are cores, three ways:
 *   plain; inside synchronized (pinned before JDK 24, free since JEP 491); inside a callback from native
 *   code (C's qsort calling a Java comparator through the FFM API), which still pins in JDK 25.
 * JFR's jdk.VirtualThreadPinned event names the reason. Run with:
 *   java --enable-native-access=ALL-UNNAMED Pinning.java
 */
public class Pinning {

    static final Linker C = Linker.nativeLinker();
    static final MethodHandle QSORT = C.downcallHandle(C.defaultLookup().find("qsort").orElseThrow(),
            FunctionDescriptor.ofVoid(ValueLayout.ADDRESS, ValueLayout.JAVA_LONG, ValueLayout.JAVA_LONG, ValueLayout.ADDRESS));
    static final FunctionDescriptor COMPARE = FunctionDescriptor.of(ValueLayout.JAVA_INT,
            ValueLayout.ADDRESS.withTargetLayout(ValueLayout.JAVA_INT), ValueLayout.ADDRESS.withTargetLayout(ValueLayout.JAVA_INT));

    public static void main(String[] args) throws Throwable {
        int carriers = Runtime.getRuntime().availableProcessors(), tasks = 4 * carriers;
        AtomicInteger pinnedEvents = new AtomicInteger();
        Set<String> reasons = ConcurrentHashMap.newKeySet();
        try (RecordingStream jfr = new RecordingStream()) {
            jfr.enable("jdk.VirtualThreadPinned").withThreshold(Duration.ofMillis(10));
            jfr.onEvent("jdk.VirtualThreadPinned", e -> { pinnedEvents.incrementAndGet(); reasons.add(e.getString("pinnedReason")); });
            jfr.startAsync();

            System.out.printf("%d virtual threads each sleep 50 ms, on %d carrier threads (Java %s)%n", tasks, carriers, Runtime.version().feature());
            System.out.printf("  plain sleep                       %d ms%n", time(tasks, () -> sleep(50)));
            System.out.printf("  sleep inside synchronized         %d ms   (pinned before JDK 24: about %d ms)%n",
                    time(tasks, () -> { synchronized (new Object()) { sleep(50); } }), 50 * tasks / carriers);
            MethodHandle cmp = MethodHandles.lookup().findStatic(Pinning.class, "slowCompare",
                    MethodType.methodType(int.class, MemorySegment.class, MemorySegment.class));
            System.out.printf("  sleep inside a native callback    %d ms   (pinned: %d at a time)%n", time(tasks, () -> sortTwo(cmp)), carriers);
            jfr.stop();                                           // waits until every recorded event is consumed
        }
        System.out.printf("JFR recorded %d jdk.VirtualThreadPinned events, reason: %s%n", pinnedEvents.get(), String.join(", ", reasons));
    }

    /** Runs the task on `n` virtual threads at once and returns the wall time in ms. */
    static long time(int n, Runnable task) {
        long t0 = System.nanoTime();
        try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < n; i++) executor.submit(task);
        }
        return (System.nanoTime() - t0) / 1_000_000;
    }

    /** Calls C's qsort on two ints; qsort calls back into slowCompare, so a native frame sits on the stack. */
    static void sortTwo(MethodHandle cmp) {
        try (Arena arena = Arena.ofConfined()) {
            MemorySegment callback = C.upcallStub(cmp, COMPARE, arena);
            MemorySegment array = arena.allocateFrom(ValueLayout.JAVA_INT, 2, 1);
            QSORT.invokeExact(array, 2L, 4L, callback);
        } catch (Throwable t) {
            throw new RuntimeException(t);
        }
    }

    static int slowCompare(MemorySegment a, MemorySegment b) {
        sleep(50);                                                // blocks with qsort's C frame below it
        return Integer.compare(a.get(ValueLayout.JAVA_INT, 0), b.get(ValueLayout.JAVA_INT, 0));
    }

    static void sleep(long ms) {
        try {
            Thread.sleep(Duration.ofMillis(ms));
        } catch (InterruptedException e) {
            throw new RuntimeException(e);
        }
    }
}
